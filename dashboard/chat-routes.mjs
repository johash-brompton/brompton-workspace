// HTTP routes for the chat service (DASH-2 Phase 2, transport E4).
//
// Server-sent events carry chat events out; plain JSON POSTs carry commands in. Both sit behind
// checkRequest() in server.mjs, so every POST already needs a loopback Host and Origin, a JSON
// content type and the dashboard token. GET routes need the loopback Host, and a page on another
// site cannot read their responses because this server sends no CORS headers.
//
// The API takes a profile by id only. A caller cannot hand the service a profile object, so the
// profile rules in chat-service.mjs are the only way a chat's options are set.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { isPanelId } from './office-panels.mjs';
import { CHAT_PROFILES, listTicketFolders, profileSummary } from './chat-service.mjs';

const CHAT_ID = '(chat-[a-f0-9]{6,32})';
const KEEPALIVE_MS = 25_000;

/**
 * The workspace skills for the panel's slash menu: name and description from each
 * `.claude/skills/<name>/SKILL.md` frontmatter. Read-only; a skill without frontmatter is skipped.
 */
export function readWorkspaceSkills(workspaceRoot) {
  const dir = path.join(workspaceRoot, '.claude', 'skills');
  let names = [];
  try {
    names = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  } catch {
    return [];
  }
  const skills = [];
  for (const folder of names) {
    let text = '';
    try {
      text = fs.readFileSync(path.join(dir, folder, 'SKILL.md'), 'utf8');
    } catch {
      continue;
    }
    const front = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!front) continue;
    const field = (key) => (front[1].match(new RegExp(`^${key}:[ \\t]*(.*)$`, 'm'))?.[1] || '').trim().replace(/^["']|["']$/g, '');
    const name = field('name') || folder;
    if (!/^[a-z0-9][a-z0-9:_-]{0,63}$/i.test(name)) continue;
    skills.push({ name, description: field('description').slice(0, 200) });
  }
  return skills.sort((a, b) => a.name.localeCompare(b.name));
}

const FILE_CACHE_MS = 60_000;
const FILE_LIMIT = 60_000;
let fileCache = { root: null, at: 0, files: [] };

/**
 * Files an `@` mention can name: what git tracks in the workspace and in each product repository
 * checked out inside it. Read-only (`git ls-files`), cached for a minute, and every path is
 * relative to the workspace, so the page never sends or receives an absolute path.
 */
export function listMentionFiles(workspaceRoot, { now = Date.now(), run = gitLsFiles } = {}) {
  if (fileCache.root === workspaceRoot && now - fileCache.at < FILE_CACHE_MS) return fileCache.files;
  const files = [];
  const add = (prefix, list) => {
    for (const f of list) if (files.length < FILE_LIMIT && f) files.push(prefix ? `${prefix}/${f}` : f);
  };
  add('', run(workspaceRoot));
  let entries = [];
  try {
    entries = fs.readdirSync(workspaceRoot, { withFileTypes: true });
  } catch {
    entries = [];
  }
  for (const d of entries) {
    if (d.isDirectory() && /^brompton-/.test(d.name) && fs.existsSync(path.join(workspaceRoot, d.name, '.git'))) {
      add(d.name, run(path.join(workspaceRoot, d.name)));
    }
  }
  fileCache = { root: workspaceRoot, at: now, files };
  return files;
}

function gitLsFiles(cwd) {
  try {
    return execFileSync('git', ['ls-files'], { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, windowsHide: true }).split(/\r?\n/);
  } catch {
    return [];
  }
}

function reply(sendJson, res, result) {
  const { status = 200, error, ...rest } = result || {};
  return sendJson(res, status, error ? { error } : rest);
}

/** Returns true when the request was a chat route and has been answered. */
export async function handleChatApi(req, res, { service, url, sendJson, readJsonBody, workspaceRoot = null, panels = null }) {
  const pathname = url.pathname;
  if (!pathname.startsWith('/api/chats')) return false;
  const method = req.method;

  if (method === 'GET' && pathname === '/api/chats') {
    sendJson(res, 200, {
      status: service.status(),
      chats: service.list(),
      profiles: Object.values(CHAT_PROFILES).map(profileSummary),
      // DASH-3: suggestions for the picker's ticket box.
      tickets: workspaceRoot ? listTicketFolders(workspaceRoot) : [],
    });
    return true;
  }

  if (method === 'GET' && pathname === '/api/chats/commands') {
    sendJson(res, 200, { skills: workspaceRoot ? readWorkspaceSkills(workspaceRoot) : [], workspaceRoot: workspaceRoot || '' });
    return true;
  }

  // DASH-5 D8: the knowledge panels `show_panel` saved, for History and for a reload.
  if (method === 'GET' && pathname === '/api/chats/panels') {
    sendJson(res, 200, { panels: panels ? panels.list({ limit: 50 }) : [] });
    return true;
  }
  const panelMatch = pathname.match(/^\/api\/chats\/panels\/([^/]+)$/);
  if (method === 'GET' && panelMatch) {
    const rec = panels && isPanelId(panelMatch[1]) ? panels.get(panelMatch[1]) : null;
    if (!rec) sendJson(res, 404, { error: 'That panel was not found.' });
    else sendJson(res, 200, { panel: rec });
    return true;
  }

  if (method === 'GET' && pathname === '/api/chats/files') {
    sendJson(res, 200, { files: workspaceRoot ? listMentionFiles(workspaceRoot) : [] });
    return true;
  }

  if (method === 'POST' && pathname === '/api/chats') {
    const body = await readJsonBody(req);
    const profile = CHAT_PROFILES[String(body.profileId || 'default')];
    if (!profile) {
      sendJson(res, 400, { error: 'Unknown chat profile.' });
      return true;
    }
    // The service checks model, effort, mode and images (checkChatSettings, checkImages).
    const result = service.start({
      resume: body.resume || null,
      profile,
      // DASH-3: the ticket a task profile works on; the service checks its shape and the profile.
      ticket: body.ticket ? String(body.ticket) : null,
      prompt: String(body.prompt || ''),
      model: body.model ?? null,
      effort: body.effort ?? null,
      permissionMode: body.permissionMode ?? null,
      images: body.images ?? null,
      title: String(body.title || '').slice(0, 120),
    });
    reply(sendJson, res, result);
    return true;
  }

  if (method === 'GET' && pathname === '/api/chats/stream') {
    const only = url.searchParams.get('chat');
    const after = Number(url.searchParams.get('after') || 0);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    const write = (event) => {
      if (!only || event.chatId === only) res.write(`id: ${event.chatId}:${event.seq}\ndata: ${JSON.stringify(event)}\n\n`);
    };
    res.write(`data: ${JSON.stringify({ type: 'connected', status: service.status() })}\n\n`);
    if (only) for (const event of service.replay(only, after) || []) write(event);
    const unsubscribe = service.subscribe(write);
    const keepalive = setInterval(() => res.write(': keepalive\n\n'), KEEPALIVE_MS);
    keepalive.unref?.();
    req.on('close', () => {
      clearInterval(keepalive);
      unsubscribe();
    });
    return true;
  }

  if (method === 'GET' && pathname === '/api/chats/history') {
    try {
      const sessions = await service.history({ query: url.searchParams.get('q') || '', limit: url.searchParams.get('limit') || 50 });
      sendJson(res, 200, { sessions, promptsToday: service.status().promptsToday });
    } catch (err) {
      sendJson(res, 503, { error: err.message });
    }
    return true;
  }

  const historyMatch = pathname.match(/^\/api\/chats\/history\/([0-9a-fA-F-]{8,64})$/);
  if (method === 'GET' && historyMatch) {
    try {
      reply(sendJson, res, await service.readHistory(historyMatch[1], { until: url.searchParams.get('until') }));
    } catch (err) {
      sendJson(res, 503, { error: err.message });
    }
    return true;
  }

  const eventsMatch = pathname.match(new RegExp(`^/api/chats/${CHAT_ID}/events$`));
  if (method === 'GET' && eventsMatch) {
    const events = service.replay(eventsMatch[1], Number(url.searchParams.get('after') || 0));
    if (!events) sendJson(res, 404, { error: 'That chat does not exist.' });
    else sendJson(res, 200, { events });
    return true;
  }

  const approvalMatch = pathname.match(new RegExp(`^/api/chats/${CHAT_ID}/approvals/([A-Za-z0-9_-]{1,128})$`));
  if (method === 'POST' && approvalMatch) {
    const body = await readJsonBody(req);
    reply(sendJson, res, service.answer(approvalMatch[1], approvalMatch[2], { decision: body.decision, message: body.message, answers: body.answers }));
    return true;
  }

  // Rewind (Phase 8): /rewind/preview only reads; /rewind changes files only when `files` is exactly true.
  const rewindMatch = pathname.match(new RegExp(`^/api/chats/${CHAT_ID}/rewind(/preview)?$`));
  if (method === 'POST' && rewindMatch) {
    const body = await readJsonBody(req);
    const uuid = String(body.uuid || '');
    if (!/^[0-9a-f-]{36}$/i.test(uuid)) {
      sendJson(res, 400, { error: 'That message id is not valid.' });
      return true;
    }
    const result = rewindMatch[2]
      ? await service.rewindPreview(rewindMatch[1], uuid)
      : await service.rewind(rewindMatch[1], { uuid, files: body.files === true });
    reply(sendJson, res, result);
    return true;
  }

  const actionMatch = pathname.match(new RegExp(`^/api/chats/${CHAT_ID}/(message|settings|interrupt|stop|hide|show)$`));
  if (method === 'POST' && actionMatch) {
    const [, chatId, action] = actionMatch;
    const body = await readJsonBody(req);
    let result;
    if (action === 'message') result = service.send(chatId, body.text, body.images ?? null);
    else if (action === 'settings') {
      const input = {};
      for (const key of ['model', 'effort', 'permissionMode']) if (key in body) input[key] = body[key];
      result = await service.configure(chatId, input);
    }
    else if (action === 'interrupt') result = await service.interrupt(chatId);
    else if (action === 'stop') result = service.stop(chatId);
    else result = service.setHidden(chatId, action === 'hide');
    reply(sendJson, res, result);
    return true;
  }

  const getMatch = pathname.match(new RegExp(`^/api/chats/${CHAT_ID}$`));
  if (method === 'GET' && getMatch) {
    const chat = service.get(getMatch[1]);
    if (!chat) sendJson(res, 404, { error: 'That chat does not exist.' });
    else sendJson(res, 200, { chat });
    return true;
  }

  sendJson(res, 404, { error: 'Unknown chat route.' });
  return true;
}
