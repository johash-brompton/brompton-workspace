// HTTP routes for the chat service (DASH-2 Phase 2, transport E4).
//
// Server-sent events carry chat events out; plain JSON POSTs carry commands in. Both sit behind
// checkRequest() in server.mjs, so every POST already needs a loopback Host and Origin, a JSON
// content type and the dashboard token. GET routes need the loopback Host, and a page on another
// site cannot read their responses because this server sends no CORS headers.
//
// The API takes a profile by id only. A caller cannot hand the service a profile object, so the
// profile rules in chat-service.mjs are the only way a chat's options are set.

import fs from 'node:fs';
import path from 'node:path';
import { CHAT_PROFILES } from './chat-service.mjs';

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

function reply(sendJson, res, result) {
  const { status = 200, error, ...rest } = result || {};
  return sendJson(res, status, error ? { error } : rest);
}

/** Returns true when the request was a chat route and has been answered. */
export async function handleChatApi(req, res, { service, url, sendJson, readJsonBody, workspaceRoot = null }) {
  const pathname = url.pathname;
  if (!pathname.startsWith('/api/chats')) return false;
  const method = req.method;

  if (method === 'GET' && pathname === '/api/chats') {
    sendJson(res, 200, { status: service.status(), chats: service.list(), profiles: Object.values(CHAT_PROFILES) });
    return true;
  }

  if (method === 'GET' && pathname === '/api/chats/commands') {
    sendJson(res, 200, { skills: workspaceRoot ? readWorkspaceSkills(workspaceRoot) : [], workspaceRoot: workspaceRoot || '' });
    return true;
  }

  if (method === 'POST' && pathname === '/api/chats') {
    const body = await readJsonBody(req);
    const profile = CHAT_PROFILES[String(body.profileId || 'default')];
    if (!profile) {
      sendJson(res, 400, { error: 'Unknown chat profile.' });
      return true;
    }
    const model = body.model == null || body.model === '' ? null : String(body.model);
    if (model && !/^[a-z0-9][a-z0-9.\-[\]]{0,80}$/i.test(model)) {
      sendJson(res, 400, { error: 'That model name is not valid.' });
      return true;
    }
    const result = service.start({ resume: body.resume || null, profile, prompt: String(body.prompt || ''), model, title: String(body.title || '').slice(0, 120) });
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
      sendJson(res, 200, { sessions });
    } catch (err) {
      sendJson(res, 503, { error: err.message });
    }
    return true;
  }

  const historyMatch = pathname.match(/^\/api\/chats\/history\/([0-9a-fA-F-]{8,64})$/);
  if (method === 'GET' && historyMatch) {
    try {
      reply(sendJson, res, await service.readHistory(historyMatch[1]));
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

  const actionMatch = pathname.match(new RegExp(`^/api/chats/${CHAT_ID}/(message|interrupt|stop|hide|show)$`));
  if (method === 'POST' && actionMatch) {
    const [, chatId, action] = actionMatch;
    const body = await readJsonBody(req);
    let result;
    if (action === 'message') result = service.send(chatId, body.text);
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
