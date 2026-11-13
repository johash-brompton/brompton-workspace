import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, safeHref, escapeHtml } from './public/office/chat-markdown.js';
import {
  createPanels, openPanel, closePanel, removePanel, focusPanel, movePanel, reorderPanel, renamePanel, clampRect, PANEL_MIN,
  createTranscript, applyEvent, viewItems, dotState, toolSummary, lineDiff, toolDiff, diffCounts,
  filterCommands, mergeCommands, groupHistory,
  requestRisk, workspaceRelative, bubbleQuestion, bubbleRequest, countdown, approvalKey,
  withSessionId, chatForAgent,
} from './public/office/chat-model.js';

const VP = { w: 1400, h: 900 };

// ---------- Markdown safety ----------

test('raw HTML from the model is shown as text, never as markup', () => {
  const evil = [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<a href="javascript:alert(1)">x</a>',
    '<iframe src="https://example.com"></iframe>',
    '<svg onload=alert(1)>',
    '**<b onclick=alert(1)>bold</b>**',
    '`<script>`',
    '```\n<script>alert(1)</script>\n```',
    '| <img src=x> | b |\n| --- | --- |\n| <script> | c |',
    '> <style>body{display:none}</style>',
  ];
  for (const md of evil) {
    const html = renderMarkdown(md);
    assert.doesNotMatch(html, /<(script|img|iframe|svg|style|b )/i, md);
    assert.doesNotMatch(html, /<[^>]*\son\w+=/i, md);
  }
});

test('links keep only safe schemes and cannot break out of the href', () => {
  assert.equal(safeHref('javascript:alert(1)'), null);
  assert.equal(safeHref('JaVaScRiPt:alert(1)'), null);
  assert.equal(safeHref('data:text/html,hi'), null);
  assert.equal(safeHref('vbscript:x'), null);
  assert.equal(safeHref('//evil.example'), null);
  assert.equal(safeHref('java\tscript:x'), null);
  assert.equal(safeHref('https://example.com/a?b=1&amp;c=2'), 'https://example.com/a?b=1&c=2');
  assert.equal(safeHref('.wiki/INDEX.md'), '.wiki/INDEX.md');
  const bad = renderMarkdown('[click](javascript:alert(1))');
  assert.doesNotMatch(bad, /<a /);
  assert.match(bad, /click/);
  const quote = renderMarkdown('[x](https://a.example/"onmouseover="alert(1))');
  assert.doesNotMatch(quote, /"onmouseover/);
  const ok = renderMarkdown('[docs](https://example.com/x?a=1&b=2)');
  assert.match(ok, /<a href="https:\/\/example\.com\/x\?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">docs<\/a>/);
});

test('markdown covers what chat replies use', () => {
  const html = renderMarkdown('# Title\n\nSome **bold**, *em* and `code`.\n\n- one\n- two\n\n1. first\n2. second\n\n```js\nconst a = 1 < 2;\n```\n\n| A | B |\n| --- | --- |\n| 1 | 2 |');
  assert.match(html, /<h3>Title<\/h3>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<em>em<\/em>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /<ul><li>one<\/li><li>two<\/li><\/ul>/);
  assert.match(html, /<ol><li>first<\/li><li>second<\/li><\/ol>/);
  assert.match(html, /<pre data-lang="js"><code>const a = 1 &lt; 2;<\/code><\/pre>/);
  assert.match(html, /<th>A<\/th>/);
  assert.match(html, /<td>2<\/td>/);
});

test('code spans are not formatted inside, and snake_case is not italic', () => {
  assert.match(renderMarkdown('`**not bold**`'), /<code>\*\*not bold\*\*<\/code>/);
  assert.doesNotMatch(renderMarkdown('use get_filtered_stores here'), /<em>/);
});

test('an unclosed fence renders as open code while streaming', () => {
  assert.match(renderMarkdown('```\nconst x', { streaming: true }), /<pre><code>const x<\/code><\/pre>/);
  assert.equal(escapeHtml(`<"'&>`), '&lt;&quot;&#39;&amp;&gt;');
});

// ---------- Panel set ----------

test('panels open in front, close without being removed, and reopen where they were', () => {
  let s = createPanels();
  s = openPanel(s, 'a', { title: 'A', viewport: VP });
  s = openPanel(s, 'b', { title: 'B', viewport: VP });
  assert.equal(s.front, 'b');
  assert.notDeepEqual(s.panels.a.rect, s.panels.b.rect, 'new panels cascade');
  const rectA = s.panels.a.rect;
  s = closePanel(s, 'b');
  assert.equal(s.panels.b.open, false);
  assert.deepEqual(s.order, ['a', 'b'], 'a closed chat keeps its tray chip');
  assert.equal(s.front, 'a', 'the next open panel comes to the front');
  s = openPanel(s, 'b', { viewport: VP });
  assert.equal(s.panels.b.open, true);
  assert.equal(s.front, 'b');
  assert.deepEqual(s.panels.a.rect, rectA);
});

test('focus raises the panel; a closed panel cannot be focused', () => {
  let s = openPanel(openPanel(createPanels(), 'a', { viewport: VP }), 'b', { viewport: VP });
  s = focusPanel(s, 'a');
  assert.equal(s.front, 'a');
  assert.ok(s.panels.a.z > s.panels.b.z);
  s = closePanel(s, 'b');
  assert.equal(focusPanel(s, 'b'), s);
});

test('remove, reorder and rename keep the tray consistent', () => {
  let s = ['a', 'b', 'c'].reduce((acc, id) => openPanel(acc, id, { viewport: VP }), createPanels());
  s = focusPanel(s, 'b');
  s = reorderPanel(s, 'c', 0);
  assert.deepEqual(s.order, ['c', 'a', 'b']);
  s = renamePanel(s, 'b', 'chat-123456');
  assert.deepEqual(s.order, ['c', 'a', 'chat-123456']);
  assert.equal(s.front, 'chat-123456');
  assert.equal(s.panels['chat-123456'].id, 'chat-123456');
  s = removePanel(s, 'chat-123456');
  assert.deepEqual(s.order, ['c', 'a']);
  assert.equal(s.front, 'c', 'the highest remaining panel comes to the front');
});

test('a panel cannot be dragged or sized off screen', () => {
  const r = clampRect({ x: -5000, y: -40, w: 10, h: 99999 }, VP);
  assert.equal(r.w, PANEL_MIN.w);
  assert.ok(r.x + r.w >= 80, 'some of the panel stays visible');
  assert.equal(r.y, 0);
  assert.ok(r.h <= VP.h);
  let s = openPanel(createPanels(), 'a', { viewport: VP });
  s = movePanel(s, 'a', { x: 99999, y: 99999 }, VP);
  assert.ok(s.panels.a.rect.x <= VP.w - 80);
  assert.ok(s.panels.a.rect.y <= VP.h - 44);
});

// ---------- Transcript ----------

const run = (events) => events.reduce((t, ev, n) => applyEvent(t, { seq: n + 1, ...ev }), createTranscript());

test('streamed text accumulates, then the final assistant text replaces it', () => {
  const t = run([
    { type: 'user', text: 'hi' },
    { type: 'text-delta', text: 'Hel' },
    { type: 'text-delta', text: 'lo' },
  ]);
  assert.deepEqual(t.items.map((i) => [i.kind, i.text, i.live]), [['user', 'hi', undefined], ['assistant', 'Hello', true]]);
  const done = applyEvent(t, { seq: 4, type: 'assistant-text', text: 'Hello!' });
  assert.equal(done.items.length, 2);
  assert.equal(done.items[1].text, 'Hello!');
  assert.equal(done.items[1].live, false);
  assert.equal(done.streaming, null);
});

test('replayed events are ignored, so a reconnect never doubles a message', () => {
  let t = run([{ type: 'user', text: 'hi' }, { type: 'assistant-text', text: 'yo' }]);
  t = applyEvent(t, { seq: 2, type: 'assistant-text', text: 'yo' });
  t = applyEvent(t, { seq: 1, type: 'user', text: 'hi' });
  assert.equal(t.items.length, 2);
});

test('tool results attach to their call; guard denials are marked', () => {
  const t = run([
    { type: 'tool-use', toolUseId: 't1', name: 'Edit', input: { file_path: 'a.md', old_string: 'x', new_string: 'y' } },
    { type: 'tool-use', toolUseId: 't2', name: 'Write', input: { file_path: '../brompton-vsf/x.ts', content: 'z' } },
    { type: 'tool-result', toolUseId: 't1', isError: false, text: 'ok' },
    { type: 'tool-result', toolUseId: 't2', isError: true, text: 'guard-scope: write denied in scout mode' },
  ]);
  assert.equal(t.items[0].status, 'done');
  assert.equal(t.items[1].status, 'denied');
});

test('consecutive reads fold into one group; subagent calls stay out of the lead list', () => {
  const t = run([
    { type: 'tool-use', toolUseId: 'r1', name: 'Read', input: { file_path: 'a' } },
    { type: 'tool-use', toolUseId: 'r2', name: 'Grep', input: { pattern: 'x' } },
    { type: 'tool-use', toolUseId: 's1', name: 'Read', input: { file_path: 'b' }, parentToolUseId: 'agent-1' },
    { type: 'tool-use', toolUseId: 'r3', name: 'Glob', input: { pattern: '*.md' } },
    { type: 'tool-use', toolUseId: 'e1', name: 'Edit', input: {} },
    { type: 'tool-use', toolUseId: 'r4', name: 'Read', input: { file_path: 'c' } },
  ]);
  const view = viewItems(t);
  assert.deepEqual(view.map((v) => v.kind), ['group', 'tool', 'tool']);
  assert.deepEqual(view[0].tools.map((x) => x.id), ['r1', 'r2', 'r3']);
});

test('pending approvals and the tab dot follow the chat state', () => {
  let t = run([{ type: 'state', state: 'running' }]);
  assert.equal(dotState(t), 'run');
  t = applyEvent(t, { seq: 2, type: 'approval', requestId: 'q1', toolName: 'Edit', input: {} });
  assert.equal(dotState(t), 'wait');
  t = applyEvent(t, { seq: 3, type: 'approval-settled', requestId: 'q1', behavior: 'allow' });
  t = applyEvent(t, { seq: 4, type: 'result', isError: false });
  t = applyEvent(t, { seq: 5, type: 'state', state: 'idle' });
  assert.equal(dotState(t), 'idle');
  t = applyEvent(t, { seq: 6, type: 'state', state: 'stopped' });
  assert.equal(dotState(t), 'off');
});

test('init records the session and the commands the chat reported', () => {
  const t = run([{ type: 'init', sessionId: 'abc', model: 'opus', slashCommands: ['compact', 'bearings'], skills: ['bearings'] }]);
  assert.equal(t.sessionId, 'abc');
  assert.deepEqual(t.commands, ['compact', 'bearings']);
});

// ---------- Tool cards ----------

test('tool summaries show the main argument relative to the workspace', () => {
  const root = 'C:\\Users\\dev\\Brompton Workspace';
  assert.equal(toolSummary('Read', { file_path: 'C:\\Users\\dev\\Brompton Workspace\\.wiki\\INDEX.md' }, { root }), '.wiki/INDEX.md');
  assert.equal(toolSummary('Bash', { command: 'git status\ngit log' }), 'git status');
  assert.equal(toolSummary('Grep', { pattern: 'foo', glob: '*.ts' }), 'foo · *.ts');
  assert.equal(toolSummary('Skill', { skill: 'bearings' }), '/bearings');
});

test('line diff marks only the changed lines with a little context', () => {
  const before = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].join('\n');
  const after = ['a', 'b', 'c', 'D', 'd2', 'e', 'f', 'g'].join('\n');
  const rows = lineDiff(before, after);
  assert.deepEqual(rows.filter((r) => r.op !== ' ' && r.op !== '…').map((r) => r.op + r.text), ['-d', '+D', '+d2']);
  assert.deepEqual(diffCounts(rows), { add: 2, del: 1 });
  assert.equal(rows[0].op, '…', 'lines before the context are elided');
  assert.equal(toolDiff('Read', {}), null);
  assert.deepEqual(diffCounts(toolDiff('Write', { content: 'x\ny' })), { add: 2, del: 0 });
});

// ---------- Slash menu and history ----------

test('slash menu ranks prefix matches first and skills before commands', () => {
  const list = mergeCommands([{ name: 'technical-analysis', description: 'Tech spec' }, { name: 'teach-me', description: 'Explain code' }], ['compact', 'technical-analysis']);
  assert.equal(list.filter((c) => c.name === 'technical-analysis').length, 1, 'no duplicates');
  assert.deepEqual(filterCommands(list, 'te').map((c) => c.name).slice(0, 2), ['teach-me', 'technical-analysis']);
  assert.deepEqual(filterCommands(list, '/comp').map((c) => c.name), ['compact']);
  assert.ok(filterCommands(list, 'explain').some((c) => c.name === 'teach-me'), 'descriptions match too');
  assert.ok(!filterCommands(list, 'ex').some((c) => c.name === 'teach-me'), 'but not on one or two letters');
  const kinds = filterCommands(list, '').map((c) => c.kind);
  assert.deepEqual(kinds, [...kinds].sort((a, b) => (a === 'skill' ? 0 : 1) - (b === 'skill' ? 0 : 1)), 'skills come first, as one section');
  assert.ok(!mergeCommands([], ['__remote-workflow']).some((c) => c.name.startsWith('_')), 'internal commands stay out');
});

test('history groups live chats first, then by day', () => {
  const now = new Date(2026, 10, 14, 15, 0).getTime();
  const groups = groupHistory([
    { sessionId: '1', lastModified: now - 3600e3 },
    { sessionId: '2', lastModified: now - 30 * 3600e3 },
    { sessionId: '3', lastModified: now - 3 * 864e5 },
    { sessionId: '4', lastModified: now - 30 * 864e5 },
    { sessionId: '5', lastModified: now - 60e3, openChatId: 'chat-aaaaaa' },
  ], now);
  assert.deepEqual(groups.map((g) => [g.label, g.rows.map((r) => r.sessionId)]), [
    ['Live now', ['5']], ['Today', ['1']], ['Yesterday', ['2']], ['This week', ['3']], ['Earlier', ['4']],
  ]);
});

// ---------- Slash menu source (server) ----------

test('the slash menu lists workspace skills from their frontmatter, skipping bad names', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { readWorkspaceSkills } = await import('./chat-routes.mjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-skills-'));
  const add = (folder, text) => {
    fs.mkdirSync(path.join(root, '.claude', 'skills', folder), { recursive: true });
    fs.writeFileSync(path.join(root, '.claude', 'skills', folder, 'SKILL.md'), text);
  };
  add('bearings', '---\r\nname: bearings\r\ndescription: "Status digest"\r\n---\r\n# body');
  add('no-front', '# just a heading');
  add('evil', '---\nname: <img src=x>\ndescription: x\n---\n');
  assert.deepEqual(readWorkspaceSkills(root), [{ name: 'bearings', description: 'Status digest' }]);
  assert.deepEqual(readWorkspaceSkills(path.join(root, 'missing')), []);
  fs.rmSync(root, { recursive: true, force: true });
});

// ---------- Approvals: risk tiers and the bubble (Phase 4) ----------

const ROOT = 'C:\\Users\\dev\\Brompton Workspace';

test('workspaceRelative keeps paths inside the root and rejects ones that escape it', () => {
  assert.equal(workspaceRelative('C:\\Users\\dev\\Brompton Workspace\\dashboard\\a.js', ROOT), 'dashboard/a.js');
  assert.equal(workspaceRelative('c:/users/DEV/brompton workspace/.wiki/x.md', ROOT), '.wiki/x.md');
  assert.equal(workspaceRelative('dashboard/a.js', ROOT), 'dashboard/a.js');
  assert.equal(workspaceRelative('C:\\Users\\dev\\brompton-vsf\\a.ts', ROOT), null);
  assert.equal(workspaceRelative('C:\\Users\\dev\\Brompton Workspace\\..\\brompton-vsf\\a.ts', ROOT), null);
  assert.equal(workspaceRelative('C:\\Users\\dev\\Brompton Workspace2\\a.ts', ROOT), null);
  assert.equal(workspaceRelative('../brompton-vsf/a.ts', ROOT), null);
  assert.equal(workspaceRelative('/etc/passwd', ROOT), null);
});

test('requestRisk tiers: plain edit, shell, outside, guard path, guard reason, other tool', () => {
  const edit = requestRisk('Edit', { file_path: `${ROOT}\\dashboard\\chat-service.mjs`, old_string: 'a\nb', new_string: 'a\nc' }, { root: ROOT, canAllowForSession: true });
  assert.equal(edit.tier, 'plain');
  assert.equal(edit.tag, null);
  assert.equal(edit.act, 'Edit a file');
  assert.equal(edit.target, 'dashboard/chat-service.mjs');
  assert.equal(edit.delta.text, '+1 −1');
  assert.equal(edit.canSession, true);

  const cmd = 'node --test dashboard/chat-service.test.mjs && git status --short';
  const shell = requestRisk('Bash', { command: cmd }, { root: ROOT, canAllowForSession: true });
  assert.equal(shell.tier, 'shell');
  assert.equal(shell.tag, 'Shell');
  assert.equal(shell.target, cmd, 'the whole command, not the first line or a summary');
  assert.equal(shell.canSession, true);
  assert.equal(requestRisk('Bash', { command: 'echo a\necho b' }, { root: ROOT }).target, 'echo a\necho b');

  const out = requestRisk('Edit', { file_path: 'C:\\Users\\dev\\brompton-vsf\\a.ts' }, { root: ROOT, canAllowForSession: true });
  assert.equal(out.tier, 'outside');
  assert.equal(out.tag, 'Outside workspace');
  assert.equal(out.target, 'C:\\Users\\dev\\brompton-vsf\\a.ts');
  assert.equal(out.canSession, false);
  assert.equal(requestRisk('Read', { file_path: 'a.md' }, { root: ROOT, blockedPath: 'D:\\x' }).tier, 'outside');
  const engineSaid = requestRisk('Write', { file_path: 'C:\\Users\\dev\\x.txt', content: 'a' }, { root: ROOT, decisionReason: 'Path is outside allowed working directories' });
  assert.equal(engineSaid.tier, 'outside', 'outside wins over a reason');
  assert.equal(engineSaid.why, 'Path is outside allowed working directories', 'the engine reason, word for word');

  const hook = requestRisk('Write', { file_path: `${ROOT}\\scripts\\hooks\\guard-shell.mjs`, content: 'x' }, { root: ROOT, canAllowForSession: true });
  assert.equal(hook.tier, 'guard');
  assert.equal(hook.canSession, false);
  assert.equal(requestRisk('Edit', { file_path: '.claude/settings.json' }, { root: ROOT }).tier, 'guard');
  assert.equal(requestRisk('Edit', { file_path: 'scripts/devops-ownership.json' }, { root: ROOT }).tier, 'guard');

  const asked = requestRisk('Bash', { command: 'ls' }, { root: ROOT, decisionReason: 'guard-shell: asks first', canAllowForSession: true });
  assert.equal(asked.tier, 'guard');
  assert.equal(asked.why, 'guard-shell: asks first');
  assert.equal(asked.target, 'ls');
  assert.equal(asked.canSession, false);

  const fetchUrl = requestRisk('WebFetch', { url: 'https://example.com/a', prompt: 'p' }, { root: ROOT });
  assert.equal(fetchUrl.tier, 'other');
  assert.equal(fetchUrl.target, 'https://example.com/a');
  const mcp = requestRisk('mcp__atlassian__getJiraIssue', { issueIdOrKey: 'BS-1' }, { root: ROOT });
  assert.equal(mcp.act, 'Use getJiraIssue (atlassian)');
  assert.match(mcp.target, /BS-1/);
  assert.equal(requestRisk('Edit', {}, { root: ROOT }).canSession, false, 'no suggestions, no allow-session');
});

test('requestRisk deltas say how much changes', () => {
  assert.equal(requestRisk('Write', { file_path: 'a', content: 'a\nb\nc' }, { root: ROOT }).delta.text, 'whole file, 3 lines');
  assert.equal(requestRisk('Write', { file_path: 'a', content: 'first\n' }, { root: ROOT }).delta.text, 'whole file, 1 line');
  assert.equal(requestRisk('Read', { file_path: 'a' }, { root: ROOT }).delta.text, 'whole file');
  assert.equal(requestRisk('Read', { file_path: 'a', offset: 10, limit: 20 }, { root: ROOT }).delta.text, 'lines 10–29');
  assert.equal(requestRisk('MultiEdit', { file_path: 'a', edits: [{ old_string: 'a', new_string: 'b' }, { old_string: 'c', new_string: 'd\ne' }] }, { root: ROOT }).delta.text, '+3 −2 in 2 places');
  assert.equal(requestRisk('Bash', { command: 'ls' }, { root: ROOT }).delta, null);
});

test('a very long target is clipped with a note, never silently', () => {
  const r = requestRisk('Bash', { command: 'x'.repeat(5000) }, { root: ROOT });
  assert.ok(r.target.length < 5000);
  assert.match(r.target, /1000 more characters in the panel/);
});

test('bubbleQuestion takes one single-choice question with up to four options', () => {
  const q = (over = {}) => ({ questions: [{ question: 'Alias?', options: [{ label: 'Rename' }, { label: 'Keep' }], ...over }] });
  assert.deepEqual(bubbleQuestion(q()), { question: 'Alias?', options: ['Rename', 'Keep'] });
  assert.equal(bubbleQuestion(q({ multiSelect: true })), null);
  assert.equal(bubbleQuestion(q({ options: [] })), null);
  assert.equal(bubbleQuestion(q({ options: ['a', 'b', 'c', 'd', 'e'].map((label) => ({ label })) })), null);
  assert.equal(bubbleQuestion({ questions: [q().questions[0], q().questions[0]] }), null);
  assert.equal(bubbleQuestion({}), null);
});

test('bubbleRequest shows the oldest request and how many wait', () => {
  assert.equal(bubbleRequest([]), null);
  const r = bubbleRequest([{ requestId: 'b', expiresAt: '2026-11-14T10:05:00Z' }, { requestId: 'a', expiresAt: '2026-11-14T10:01:00Z' }]);
  assert.equal(r.request.requestId, 'a');
  assert.equal(r.waiting, 2);
});

test('countdown and approval keys', () => {
  const now = Date.parse('2026-11-14T10:00:00Z');
  assert.equal(countdown('2026-11-14T10:14:32Z', now), '14:32');
  assert.equal(countdown('2026-11-14T09:59:00Z', now), '0:00');
  assert.equal(approvalKey('1', 'panel'), 'allow');
  assert.equal(approvalKey('2', 'panel'), 'allow-session');
  assert.equal(approvalKey('3', 'panel'), 'deny');
  assert.equal(approvalKey('y', 'panel'), null);
  assert.equal(approvalKey('Y', 'bubble'), 'allow');
  assert.equal(approvalKey('n', 'bubble'), 'deny');
  assert.equal(approvalKey('o', 'bubble'), 'open');
  assert.equal(approvalKey('1', 'bubble'), null);
});

// ---------- Office link (Phase 5) ----------

test('a chat keeps every session id it has carried, so the Brommie link survives a resume', () => {
  // A resumed chat starts with the id it resumed; the engine may report the same id or a new one.
  let t = { ...createTranscript(), sessionId: 'old-1', sessionIds: ['old-1'] };
  t = applyEvent(t, { seq: 1, type: 'init', sessionId: 'old-1' });
  assert.deepEqual(t.sessionIds, ['old-1']);
  t = applyEvent(t, { seq: 2, type: 'init', sessionId: 'new-2' });
  t = applyEvent(t, { seq: 3, type: 'result', sessionId: 'new-2' });
  assert.deepEqual(t.sessionIds, ['old-1', 'new-2']);
  assert.equal(t.sessionId, 'new-2');
  const links = [{ chatId: 'chat-a', sessionIds: t.sessionIds }, { chatId: 'chat-b', sessionIds: ['other'] }];
  assert.equal(chatForAgent(links, 'old-1'), 'chat-a');
  assert.equal(chatForAgent(links, 'new-2'), 'chat-a');
  const same = ['a'];
  assert.equal(withSessionId(same, null), same); // no id, no new array
  assert.equal(withSessionId(same, 'a'), same);
  assert.deepEqual(withSessionId(undefined, 'x'), ['x']);
});

test('a helper Brommie leads to its lead chat; an agent with no panel leads nowhere', () => {
  const links = [{ chatId: 'chat-a', sessionIds: ['lead-a'] }, { chatId: 'chat-b', sessionIds: ['lead-b'] }];
  const agents = [{ id: 'lead-a' }, { id: 'help-1', parentId: 'lead-a' }, { id: 'help-2', parentId: 'lead-b' }, { id: 'desk-chat' }];
  assert.equal(chatForAgent(links, 'help-1', agents), 'chat-a');
  assert.equal(chatForAgent(links, 'help-2', agents), 'chat-b');
  assert.equal(chatForAgent(links, 'desk-chat', agents), null); // a Desktop chat keeps its robot menu
  assert.equal(chatForAgent(links, null, agents), null);
  assert.equal(chatForAgent([], 'lead-a', agents), null);
});
