// The production engine for chat-service.mjs: the Claude Agent SDK (DASH-2, E1).
//
// The SDK lives in the opt-in sub-package `dashboard/chat-engine/` (E10), because it brings a
// 351 MB Claude Code binary that the workspace install and CI should not download. Until
// `npm run chat:install` has run, `unavailable()` says so and the service refuses to start chats.
//
// One chat is one SDK query in streaming-input mode: messages are pushed into an async queue,
// and the query's output is forwarded message by message.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PANEL_KINDS, PANEL_LIMIT, SHOW_PANEL_HELP, TITLE_LIMIT } from './office-panels.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ENGINE_DIR = path.join(HERE, 'chat-engine');
const SDK_ENTRY = path.join(ENGINE_DIR, 'node_modules', '@anthropic-ai', 'claude-agent-sdk', 'sdk.mjs');

export const NOT_INSTALLED =
  'The chat engine is not installed. Run `npm run chat:install` in the workspace (it downloads the Claude Agent SDK, about 350 MB, into dashboard/chat-engine/), then restart the dashboard.';

/** A minimal async queue the SDK reads user messages from. */
export function createInputQueue() {
  const items = [];
  let wake = null;
  let ended = false;
  return {
    push(item) {
      if (ended) return false;
      items.push(item);
      wake?.();
      wake = null;
      return true;
    },
    end() {
      ended = true;
      wake?.();
      wake = null;
    },
    async *[Symbol.asyncIterator]() {
      while (true) {
        while (items.length) yield items.shift();
        if (ended) return;
        await new Promise((resolve) => {
          wake = resolve;
        });
      }
    },
  };
}

/** One user turn: plain text, or image blocks followed by the text when images were pasted. */
export function userMessage(text, images = [], uuid = null) {
  const body = String(text || '');
  // The uuid names the message for a later rewind (rewindFiles, resumeSessionAt).
  const id = uuid ? { uuid: String(uuid) } : {};
  if (!images || !images.length) return { type: 'user', message: { role: 'user', content: body }, parent_tool_use_id: null, ...id };
  const content = images.map((img) => ({ type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.data } }));
  if (body) content.push({ type: 'text', text: body });
  return { type: 'user', message: { role: 'user', content }, parent_tool_use_id: null, ...id };
}

/**
 * Wraps a loaded SDK module as a chat-service engine. Split from the loader so a test can pass a
 * stub with the same `query`, `listSessions` and `getSessionMessages` shape.
 */
export function engineFromSdk(sdk, { z = null } = {}) {
  return {
    unavailable: () => null,
    // DASH-5 D8: the in-process `show_panel` tool (SDK `createSdkMcpServer`). `handle(args)` returns { ok, text }.
    showPanelServer: (handle) => {
      if (!z || typeof sdk.tool !== 'function' || typeof sdk.createSdkMcpServer !== 'function') return null;
      const show = sdk.tool(
        'show_panel',
        SHOW_PANEL_HELP,
        {
          title: z.string().max(TITLE_LIMIT).describe('A short title for the panel'),
          kind: z.enum(PANEL_KINDS).describe('markdown, mermaid or code'),
          content: z.string().max(PANEL_LIMIT).describe('The Markdown, the Mermaid diagram source, or the code'),
          language: z.string().max(30).optional().describe('The code language, for kind code'),
        },
        async (args) => {
          const out = await handle(args);
          return { content: [{ type: 'text', text: out.text }], isError: !out.ok };
        },
      );
      return sdk.createSdkMcpServer({ name: 'office', version: '1.0.0', tools: [show] });
    },
    open({ options, canUseTool, onMessage, onEnd }) {
      const input = createInputQueue();
      const q = sdk.query({ prompt: input, options: { ...options, canUseTool } });
      (async () => {
        try {
          for await (const msg of q) onMessage(msg);
          onEnd(null);
        } catch (err) {
          onEnd(err);
        }
      })();
      return {
        send: (text, images, uuid) => input.push(userMessage(text, images, uuid)),
        // 'summary' answers from the last response and local estimates, with no extra API call.
        contextUsage: () => q.getContextUsage({ detail: 'summary' }),
        // Needs enableFileCheckpointing; dryRun reports without touching a file.
        rewindFiles: (uuid, opts) => q.rewindFiles(uuid, opts),
        interrupt: () => q.interrupt(),
        setModel: (model) => q.setModel(model),
        setPermissionMode: (mode) => q.setPermissionMode(mode),
        // D13 (a): the model list, to see whether the chat's model supports auto mode.
        supportedModels: () => q.supportedModels(),
        // null returns the model to its default effort (applyFlagSettings clears the key).
        setEffort: (effort) => q.applyFlagSettings({ effortLevel: effort || null }),
        close: () => {
          input.end();
          q.close();
        },
      };
    },
    listSessions: ({ dir }) => sdk.listSessions({ dir }),
    readSession: (sessionId, { dir }) => sdk.getSessionMessages(sessionId, { dir }),
    // DASH-5 Phase 3: each subagent is saved apart from its session (agent-<id>.jsonl).
    listSubagents: (sessionId, { dir }) => sdk.listSubagents(sessionId, { dir }),
    readSubagent: (sessionId, agentId, { dir }) => sdk.getSubagentMessages(sessionId, agentId, { dir }),
  };
}

/** Loads the SDK from the opt-in sub-package, or returns an engine that explains why it cannot. */
export async function loadSdkEngine({ entry = SDK_ENTRY } = {}) {
  const missing = {
    unavailable: () => NOT_INSTALLED,
    open() {
      throw new Error(NOT_INSTALLED);
    },
    listSessions: async () => {
      throw new Error(NOT_INSTALLED);
    },
    readSession: async () => {
      throw new Error(NOT_INSTALLED);
    },
    listSubagents: async () => {
      throw new Error(NOT_INSTALLED);
    },
    readSubagent: async () => {
      throw new Error(NOT_INSTALLED);
    },
  };
  if (!fs.existsSync(entry)) return missing;
  try {
    // zod comes from the SDK's own install, so the tool's schema and the SDK agree on its version.
    let z = null;
    try {
      const mod = await import(pathToFileURL(createRequire(entry).resolve('zod')).href);
      z = mod.z || mod.default?.z || mod.default || null;
    } catch {
      z = null; // no show_panel without zod; every other tool still loads
    }
    return engineFromSdk(await import(pathToFileURL(entry).href), { z });
  } catch (err) {
    return { ...missing, unavailable: () => `The chat engine failed to load: ${err.message}` };
  }
}
