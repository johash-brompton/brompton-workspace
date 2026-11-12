#!/usr/bin/env node
// Opt-in SessionStart hook: prints .scratch/hot.md (the "where we left off" page that
// scripts/hot-cache.mjs writes) as context for a new chat.
//
// It is off unless the developer sets BROMPTON_SESSION_CONTEXT=1, because whatever a
// hook prints becomes model context in every new chat. It never writes a file, and it
// fails silent: a missing cache, an unreadable payload, or any error prints nothing
// (Claude Code) or {} (Cursor), and the hook always exits 0.
//
// Claude Code sends hook_event_name "SessionStart" and reads
// hookSpecificOutput.additionalContext. Cursor sends "sessionStart" and reads
// additional_context.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeHookStdin } from './hook-stdin.mjs';

const WORKSPACE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MAX_CHARS = 6000;
const STALE_MS = 2 * 86_400_000;

export function hotCacheContext(file, now = Date.now()) {
  let text;
  let mtime;
  try {
    text = fs.readFileSync(file, 'utf8').replace(/^﻿/, '').trim();
    mtime = fs.statSync(file).mtimeMs;
  } catch {
    return '';
  }
  if (!text) return '';
  if (text.length > MAX_CHARS) text = `${text.slice(0, MAX_CHARS)}\n…(cut)`;
  const stale = now - mtime > STALE_MS
    ? `This page was last rebuilt on ${new Date(mtime).toISOString().slice(0, 10)}, so run /bearings before trusting it.\n\n`
    : '';
  return `Workspace hot cache (.scratch/hot.md), shown because BROMPTON_SESSION_CONTEXT=1. It locates work; open the files before citing anything.\n\n${stale}${text}`;
}

export function hookOutput(eventName, context) {
  if (eventName === 'SessionStart') {
    return context ? JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: context } }) : '';
  }
  if (eventName === 'sessionStart') return JSON.stringify(context ? { additional_context: context } : {});
  return '';
}

function readPayload() {
  try {
    return JSON.parse(decodeHookStdin(fs.readFileSync(0)) || '{}');
  } catch {
    return {};
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let out = '';
  try {
    const eventName = String(readPayload().hook_event_name || '');
    const enabled = process.env.BROMPTON_SESSION_CONTEXT === '1';
    const file = process.env.BROMPTON_HOT_CACHE_FILE || path.join(WORKSPACE_ROOT, '.scratch', 'hot.md');
    out = hookOutput(eventName, enabled ? hotCacheContext(file) : '');
  } catch {
    out = '';
  }
  if (out) process.stdout.write(`${out}\n`);
  process.exitCode = 0;
}
