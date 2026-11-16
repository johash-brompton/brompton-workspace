import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, safeHref, escapeHtml } from './public/office/chat-markdown.js';
import {
  createPanels, openPanel, closePanel, removePanel, focusPanel, movePanel, reorderPanel, renamePanel, clampRect, PANEL_MIN,
  createTranscript, applyEvent, viewItems, dotState, toolSummary, lineDiff, toolDiff, diffCounts,
  filterCommands, mergeCommands, groupHistory,
  requestRisk, workspaceRelative, bubbleQuestion, bubbleRequest, countdown, approvalKey,
  withSessionId, chatForAgent,
  todoList, todoSummary, planText, mentionAt, matchFiles, insertMention, modelLabel, modeLabel, usageLine, MODEL_CHOICES, EFFORT_CHOICES, MODE_CHOICES, pastedImageItems, TASK_TOOLS,
  nudgeRect, cycleStop, chipMove, statusLine, windowStart, TRANSCRIPT_WINDOW, separateBubbles,
  contextSummary, contextLevel, contextBanner, contextInsights, formatTokens, hookSaid, hookTarget, rewindPlan, filePreview, rewoundNote,
  crewList, dockRows, helperSteps, helperOf, requestOwner, mainPending, helperPending, firstAsks, markAsked, shortDuration,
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

// ---------- Should-have tier (Phase 6) ----------

const fold = (events) => events.reduce(applyEvent, createTranscript());
const use = (id, name, input, extra = {}) => ({ type: 'tool-use', toolUseId: id, name, input, ...extra });
const done = (id, text = 'ok', extra = {}) => ({ type: 'tool-result', toolUseId: id, isError: false, text, ...extra });

test('the todo list follows TodoWrite as a whole and TaskCreate/TaskUpdate one task at a time', () => {
  const whole = fold([
    use('a', 'TodoWrite', { todos: [{ content: 'Read', status: 'completed', activeForm: 'Reading' }, { content: 'Write', status: 'in_progress', activeForm: 'Writing' }] }),
  ]);
  assert.deepEqual(todoList(whole).map((x) => [x.content, x.status]), [['Read', 'completed'], ['Write', 'in_progress']]);
  assert.deepEqual(todoSummary(todoList(whole)), { done: 1, total: 2, now: 'Writing' });

  const tasks = fold([
    use('c1', 'TaskCreate', { subject: 'Plan', activeForm: 'Planning' }), done('c1', 'Task #1 created successfully: Plan'),
    use('c2', 'TaskCreate', { subject: 'Build' }), done('c2', 'Task #2 created successfully: Build'),
    use('c3', 'TaskCreate', { subject: 'Scrap' }), done('c3', 'Task #3 created'),
    use('u1', 'TaskUpdate', { taskId: '1', status: 'completed' }), done('u1'),
    use('u2', 'TaskUpdate', { taskId: '2', status: 'in_progress' }), done('u2'),
    use('u3', 'TaskUpdate', { taskId: '3', status: 'deleted' }), done('u3'),
    use('x', 'TaskUpdate', { taskId: '2', status: 'completed' }), { type: 'tool-result', toolUseId: 'x', isError: true, text: 'Permission denied' },
  ]);
  assert.deepEqual(todoList(tasks).map((x) => [x.id, x.content, x.status]), [['1', 'Plan', 'completed'], ['2', 'Build', 'in_progress']]);
  // A subagent's own task list is not the lead's.
  const sub = fold([use('s', 'TodoWrite', { todos: [{ content: 'theirs', status: 'pending' }] }, { parentToolUseId: 'agent' })]);
  assert.deepEqual(todoList(sub), []);
  assert.equal(todoSummary([]), null);
});

test('task tools leave the transcript for the strip; a subagent leaves only its plain Agent line (DASH-3 Phase 5)', () => {
  const t = fold([
    use('agent', 'Agent', { subagent_type: 'Explore', description: 'Find it' }),
    use('r1', 'Read', { file_path: 'a.md' }, { parentToolUseId: 'agent' }),
    done('r1', 'body', { parentToolUseId: 'agent' }),
    use('g1', 'Grep', { pattern: 'x' }, { parentToolUseId: 'agent' }),
    { type: 'assistant-text', text: 'Found it in a.md', parentToolUseId: 'agent' },
    use('todo', 'TodoWrite', { todos: [] }),
    use('w', 'Write', { file_path: 'b.md', content: 'x' }),
  ]);
  const items = viewItems(t);
  assert.deepEqual(items.map((i) => i.name), ['Agent', 'Write']);
  assert.equal(items[0].children, undefined, 'no nested steps in the main panel');
  assert.deepEqual(items[0].helper, { status: 'working', label: 'Explore' });
  assert.ok(TASK_TOOLS.has('TaskUpdate'));
  // The subagent's words never become the lead's own message: they are one of its steps.
  assert.equal(items.filter((i) => i.kind === 'assistant').length, 0);
  assert.deepEqual(helperSteps(t, 'agent').steps.map((s) => s.name || s.text), ['Read', 'Grep', 'Found it in a.md']);
});

// ---------- Subagents (DASH-3 Phase 5) ----------
// Event shapes as chat-service maps the live probe's messages (sdk-notes.md §10).

const task = (phase, extra = {}) => ({ type: 'subagent', phase, taskId: 'a1', toolUseId: 'call-1', description: '', summary: '', report: '', status: null, error: '', subagentType: '', taskType: '', background: null, prompt: '', usage: null, lastToolName: '', parentToolUseId: null, ...extra });

test('the crew follows a helper from its Agent call to its report', () => {
  let t = fold([
    { type: 'user', text: '/refine-story BS-1' },
    use('call-1', 'Agent', { subagent_type: 'Explore', description: 'Find mapSdkMessage', prompt: 'Use Grep' }),
    task('started', { subagentType: 'Explore', taskType: 'local_agent', background: false, description: 'Find mapSdkMessage', prompt: 'Use Grep to find it' }),
  ]);
  assert.deepEqual(t.crewOrder, ['call-1']);
  assert.equal(t.crew['call-1'].prompt, 'Use Grep to find it');
  assert.equal(t.taskIndex.a1, 'call-1');
  let [k] = crewList(t);
  assert.deepEqual([k.label, k.task, k.state, k.now, k.background], ['Explore', 'Find mapSdkMessage', 'working', 'Starting', false]);

  t = applyEvent(t, task('progress', { description: 'Searching for mapSdkMessage', usage: { tokens: 10, toolUses: 1, durationMs: 2634 }, lastToolName: 'Grep' }));
  [k] = crewList(t);
  assert.equal(k.now, 'Searching for mapSdkMessage');
  assert.equal(k.steps, 1);
  assert.equal(shortDuration(k.durationMs), '3 s');
  // The SDK's own summary wins over the activity line once it arrives.
  t = applyEvent(t, task('progress', { description: 'Reading chat-service.mjs', summary: 'Tracing the subagent events' }));
  assert.equal(crewList(t)[0].now, 'Tracing the subagent events');

  // task_updated carries no tool_use_id: it is joined through the task id.
  t = applyEvent(t, task('updated', { toolUseId: null, status: 'completed' }));
  assert.equal(t.crew['call-1'].status, 'done');
  t = applyEvent(t, task('notification', { status: 'completed', report: 'It is at line 502.\nCalled twice.' }));
  [k] = crewList(t);
  assert.deepEqual([k.state, k.now], ['done', 'It is at line 502.']);
  assert.equal(t.crew['call-1'].turnDone, 1);
});

test('a background helper finishes after its lead, and keeps the chat at work until then', () => {
  let t = fold([
    { type: 'user', text: 'go' },
    { type: 'state', state: 'running' },
    use('call-1', 'Agent', { subagent_type: 'general-purpose', description: 'List skills' }),
    task('started', { taskType: 'local_agent', background: true }),
    done('call-1', 'Async agent launched successfully. agentId: a1'),
    { type: 'result', isError: false },
    { type: 'state', state: 'idle' },
  ]);
  // The launch message is not the report, and the chat is not idle.
  assert.equal(t.crew['call-1'].status, 'working');
  assert.equal(t.crew['call-1'].report, '');
  assert.equal(crewList(t)[0].background, true);
  assert.equal(crewList(t)[0].label, 'General');
  assert.equal(dotState(t), 'run');
  assert.equal(statusLine(t), 'Idle, 1 helper still working.');
  t = applyEvent(t, task('notification', { status: 'completed', report: 'Three skills.' }));
  assert.equal(t.crew['call-1'].report, 'Three skills.');
  assert.equal(dotState(t), 'idle');
});

test('a foreground helper is done by its result; an error stays an error', () => {
  let t = fold([use('call-1', 'Agent', { subagent_type: 'Explore', run_in_background: false }), done('call-1', 'Found it at line 502.')]);
  assert.deepEqual([t.crew['call-1'].status, t.crew['call-1'].report], ['done', 'Found it at line 502.']);
  t = fold([use('call-1', 'Agent', {}), task('updated', { toolUseId: null, taskId: null }), task('started', {}), task('updated', { toolUseId: null, status: 'failed', error: 'boom' }), task('notification', { status: 'completed' })]);
  assert.equal(t.crew['call-1'].status, 'error', 'the first end wins');
  assert.equal(crewList(t)[0].now, 'boom');
});

test('events for an unknown call, a background shell or an unknown task change nothing', () => {
  const t0 = fold([{ type: 'user', text: 'x' }]);
  assert.equal(applyEvent(t0, task('progress', { toolUseId: 'nobody' })).crewOrder.length, 0);
  assert.equal(applyEvent(t0, task('updated', { toolUseId: null, taskId: 'zz', status: 'completed' })).crewOrder.length, 0);
  assert.equal(applyEvent(t0, task('started', { toolUseId: 'sh1', taskType: 'local_bash' })).crewOrder.length, 0);
  // A started event with no Agent card yet (a replay that begins mid-turn) still opens a tab.
  assert.deepEqual(applyEvent(t0, task('started', { taskType: 'local_agent', subagentType: 'Plan' })).crewOrder, ['call-1']);
  // A nested Agent call inside a helper is one of its steps, not a tab of its own.
  const nested = fold([use('call-1', 'Agent', {}), use('inner', 'Agent', { subagent_type: 'Explore' }, { parentToolUseId: 'call-1' }), use('r', 'Read', { file_path: 'x.md' }, { parentToolUseId: 'inner' })]);
  assert.deepEqual(nested.crewOrder, ['call-1']);
  assert.deepEqual(helperSteps(nested, 'call-1').steps.map((s) => s.id), ['inner', 'r']);
  assert.equal(helperOf(nested, 'r'), 'call-1');
});

test("a helper's request belongs to its panel, and opens it only the first time (D11)", () => {
  let t = fold([
    use('call-1', 'Agent', { subagent_type: 'general-purpose' }),
    use('w1', 'Write', { file_path: 'brompton-vsf/notes.md', content: 'x' }, { parentToolUseId: 'call-1' }),
    { type: 'approval', requestId: 'r1', toolName: 'Write', toolUseId: 'w1', input: {}, risk: { act: 'Write a file' } },
    { type: 'approval', requestId: 'r2', toolName: 'Bash', toolUseId: 'lead-bash', input: {} },
  ]);
  assert.equal(requestOwner(t, t.pending[0]), 'call-1');
  assert.deepEqual(mainPending(t).map((p) => p.requestId), ['r2']);
  assert.deepEqual(helperPending(t, 'call-1').map((p) => p.requestId), ['r1']);
  assert.deepEqual([crewList(t)[0].state, crewList(t)[0].now], ['waiting', 'Waiting for you: Write a file']);
  assert.equal(dotState(t), 'wait', 'the main header dot turns amber');
  assert.deepEqual(firstAsks(t), ['call-1']);
  t = markAsked(t, firstAsks(t));
  assert.deepEqual(firstAsks(t), []);
  t = applyEvent(t, { type: 'approval-settled', requestId: 'r1' });
  assert.equal(crewList(t)[0].state, 'working');
});

test('files a helper touched: a write wins over a read, a denied call touched nothing', () => {
  const t = fold([
    use('call-1', 'Agent', {}),
    use('r', 'Read', { file_path: 'a.md' }, { parentToolUseId: 'call-1' }),
    use('e', 'Edit', { file_path: 'a.md', old_string: 'x', new_string: 'y' }, { parentToolUseId: 'call-1' }),
    use('r2', 'Read', { file_path: 'a.md' }, { parentToolUseId: 'call-1' }),
    use('d', 'Write', { file_path: 'b.md', content: 'z' }, { parentToolUseId: 'call-1' }),
    { type: 'tool-result', toolUseId: 'd', isError: true, text: 'Permission denied', parentToolUseId: 'call-1' },
  ]);
  assert.deepEqual(helperSteps(t, 'call-1').files, [{ path: 'a.md', how: 'write' }]);
});

test('the dock folds finished helpers after the next turn, and past four into +N more', () => {
  const start = (id) => [use(id, 'Agent', { subagent_type: 'Explore', description: id })];
  let t = fold([{ type: 'user', text: 'one' }, ...['a', 'b', 'c', 'd', 'e', 'f'].flatMap(start), done('a', 'A done')]);
  let d = dockRows(t);
  assert.deepEqual([d.rows.map((r) => r.id), d.more, d.done], [['a', 'b', 'c', 'd'], 2, 0]);
  assert.equal(dockRows(t, { all: true }).rows.length, 6);
  // An open helper past the limit still shows.
  assert.deepEqual(dockRows(t, { open: 'f' }).rows.map((r) => r.id), ['a', 'b', 'c', 'f']);
  t = applyEvent(t, { type: 'user', text: 'two' });
  d = dockRows(t);
  assert.deepEqual([d.rows.map((r) => r.id), d.more, d.done], [['b', 'c', 'd', 'e'], 1, 1]);
  assert.equal(dockRows(t, { open: 'a' }).rows[0].id, 'a', 'an open helper never folds');
});

test('a rewind drops helpers started after the chosen message; a stopped chat stops its helpers', () => {
  let t = fold([
    { type: 'user', text: 'one', uuid: 'u1' }, use('a', 'Agent', {}), task('started', { toolUseId: 'a', taskId: 'ta', taskType: 'local_agent' }),
    { type: 'user', text: 'two', uuid: 'u2' }, use('b', 'Agent', {}), task('started', { toolUseId: 'b', taskId: 'tb', taskType: 'local_agent' }),
  ]);
  const back = applyEvent(t, { type: 'rewound', uuid: 'u2' });
  assert.deepEqual(back.crewOrder, ['a']);
  assert.deepEqual(Object.keys(back.taskIndex), ['ta']);
  t = applyEvent(t, { type: 'state', state: 'stopped' });
  assert.deepEqual(crewList(t).map((k) => k.state), ['stopped', 'stopped']);
});

test('settings and init events keep the model, effort and mode; a cleared effort goes back to default', () => {
  let t = fold([{ type: 'settings', model: 'sonnet', effort: 'high', permissionMode: 'plan' }]);
  assert.deepEqual([t.model, t.effort, t.permissionMode], ['sonnet', 'high', 'plan']);
  t = applyEvent(t, { type: 'init', sessionId: 's1', model: 'claude-sonnet-5-5', permissionMode: 'default' });
  assert.deepEqual([t.model, t.effort, t.permissionMode], ['claude-sonnet-5-5', 'high', 'default']);
  t = applyEvent(t, { type: 'settings', model: 'claude-sonnet-5-5', effort: null, permissionMode: 'default' });
  assert.equal(t.effort, null);
  assert.equal(modelLabel('claude-opus-5-5'), 'Opus 5.5');
  assert.equal(modelLabel('claude-haiku-5-5-20261001'), 'Haiku 5.5');
  assert.equal(modelLabel('sonnet'), 'Sonnet');
  assert.equal(modelLabel(null), '');
  assert.equal(fold([{ type: 'user', text: 'see', images: 2 }]).items[0].images, 2);
});

test('an @ mention is found at the caret, matched by file name first, and replaced whole', () => {
  assert.deepEqual(mentionAt('look at @dash', 13), { start: 8, query: 'dash' });
  assert.deepEqual(mentionAt('@', 1), { start: 0, query: '' });
  assert.equal(mentionAt('mail me@example.com', 19), null);
  assert.equal(mentionAt('@done and more', 14), null);
  const files = ['dashboard/server.mjs', 'dashboard/public/office/chat-panels.js', 'AGENTS.md', 'scripts/chat-tools.mjs', 'brompton-vsf/pages/chat.vue'];
  assert.deepEqual(matchFiles(files, 'chat', 3), ['scripts/chat-tools.mjs', 'brompton-vsf/pages/chat.vue', 'dashboard/public/office/chat-panels.js']);
  assert.deepEqual(matchFiles(files, 'office chat'), ['dashboard/public/office/chat-panels.js']);
  assert.deepEqual(matchFiles(files, 'agents'), ['AGENTS.md']);
  assert.equal(matchFiles(files, '', 2).length, 2);
  assert.deepEqual(insertMention('see @dash now', 9, 4, 'dashboard/server.mjs'), { text: 'see @dashboard/server.mjs now', caret: 26 });
  assert.deepEqual(insertMention('@ag', 3, 0, 'AGENTS.md'), { text: '@AGENTS.md ', caret: 11 });
});

test('a plan request shows its plan text, and only supported pasted images are kept', () => {
  assert.equal(planText({ plan: '  1. Do it\n' }), '1. Do it');
  assert.equal(planText({}), '');
  const r = requestRisk('ExitPlanMode', { plan: '1. Add a test\n2. Fix it' });
  assert.equal(r.target, '1. Add a test\n2. Fix it');
  assert.equal(r.act, 'Leave plan mode and start the plan');
  assert.equal(r.canSession, false);
  assert.match(requestRisk('ExitPlanMode', {}).target, /chat above/);
  const items = [
    { kind: 'file', type: 'image/png' }, { kind: 'string', type: 'text/plain' }, { kind: 'file', type: 'image/svg+xml' },
    { kind: 'file', type: 'image/jpeg' }, { kind: 'file', type: 'image/webp' },
  ];
  assert.deepEqual(pastedImageItems(items).map((i) => i.type), ['image/png', 'image/jpeg', 'image/webp']);
  assert.equal(pastedImageItems(items, 1).length, 1);
  assert.deepEqual(pastedImageItems(null), []);
});

// ---------- Phase 7: keyboard reach, status line, long transcripts ----------

test('arrow keys move a panel and Shift and arrow keys resize it; other keys do nothing', () => {
  const rect = { x: 100, y: 100, w: 440, h: 560 };
  assert.deepEqual(nudgeRect(rect, 'ArrowLeft'), { x: 76, y: 100 });
  assert.deepEqual(nudgeRect(rect, 'ArrowDown'), { x: 100, y: 124 });
  assert.deepEqual(nudgeRect(rect, 'ArrowRight', { resize: true }), { w: 464, h: 560 });
  assert.deepEqual(nudgeRect(rect, 'ArrowUp', { resize: true }), { w: 440, h: 536 });
  assert.equal(nudgeRect(rect, 'Enter'), null);
  // The move still goes through clampRect, so a panel cannot be nudged off screen.
  let s = openPanel(createPanels(), 'a', { viewport: VP });
  for (let i = 0; i < 200; i += 1) s = movePanel(s, 'a', nudgeRect(s.panels.a.rect, 'ArrowUp'), VP);
  assert.equal(s.panels.a.rect.y, 0);
});

test('F6 cycles the open panels in tray order, then the tray, and Shift+F6 goes back', () => {
  let s = createPanels();
  for (const id of ['a', 'b', 'c']) s = openPanel(s, id, { viewport: VP });
  s = closePanel(s, 'b');
  assert.equal(cycleStop(s, null), 'c', 'from outside: the front panel');
  assert.equal(cycleStop(s, 'a'), 'c', 'a closed panel is skipped');
  assert.equal(cycleStop(s, 'c'), 'tray');
  assert.equal(cycleStop(s, 'tray'), 'a');
  assert.equal(cycleStop(s, 'a', -1), 'tray');
  assert.equal(cycleStop(createPanels(), null), 'tray', 'no panels: the tray');
});

test('Shift and arrow keys move a tray chip one place', () => {
  let s = createPanels();
  for (const id of ['a', 'b', 'c']) s = openPanel(s, id, { viewport: VP });
  assert.deepEqual(chipMove(s, 'b', 'ArrowLeft').order, ['b', 'a', 'c']);
  assert.deepEqual(chipMove(s, 'b', 'ArrowRight').order, ['a', 'c', 'b']);
  assert.equal(chipMove(s, 'b', 'ArrowUp'), s);
  assert.deepEqual(chipMove(s, 'a', 'ArrowLeft').order, ['a', 'b', 'c']);
});

test('the status line says what changed, not the streamed words', () => {
  let t = applyEvent(createTranscript(), { seq: 1, type: 'state', state: 'running' });
  t = applyEvent(t, { seq: 2, type: 'text-delta', text: 'Hello there' });
  assert.equal(statusLine(t), 'Working on a reply.');
  const before = statusLine(t);
  t = applyEvent(t, { seq: 3, type: 'text-delta', text: ' and more words' });
  assert.equal(statusLine(t), before, 'more streamed text does not change the line');
  t = applyEvent(t, { seq: 4, type: 'approval', requestId: 'r1', toolName: 'Write', risk: { act: 'Write a file' } });
  assert.equal(statusLine(t), 'Waiting for your approval: Write a file.');
  t = applyEvent(t, { seq: 5, type: 'approval-settled', requestId: 'r1' });
  t = applyEvent(t, { seq: 6, type: 'result', isError: false, durationMs: 10 });
  t = applyEvent(t, { seq: 7, type: 'state', state: 'idle' });
  assert.equal(statusLine(t), 'Reply finished.');
  assert.equal(statusLine(applyEvent(t, { seq: 8, type: 'question', requestId: 'q', input: {} })), 'The agent is asking you a question.');
  assert.equal(statusLine(applyEvent(t, { seq: 8, type: 'approval', requestId: 'p', toolName: 'ExitPlanMode' })), 'A plan is waiting for your approval.');
  assert.equal(statusLine(applyEvent(t, { seq: 8, type: 'interrupted' })), 'Interrupted.');
  assert.equal(statusLine(applyEvent(t, { seq: 8, type: 'state', state: 'stopped' })), 'Chat stopped.');
  assert.equal(statusLine(createTranscript()), '');
  // A reply streamed as the very first item (index 0) still ends when the turn does.
  let first = applyEvent(createTranscript(), { seq: 1, type: 'text-delta', text: 'x' });
  first = applyEvent(first, { seq: 2, type: 'result', isError: false });
  assert.equal(first.streaming, null);
});

test('a long transcript draws only its newest items, and the window moves in jumps', () => {
  assert.equal(windowStart(50, null), 0);
  assert.equal(windowStart(1000, null), 1000 - TRANSCRIPT_WINDOW);
  const start = windowStart(1000, null);
  assert.equal(windowStart(1050, start), start, 'a few new items keep every drawn row in place');
  assert.equal(windowStart(1101, start), 1101 - TRANSCRIPT_WINDOW, 'past the slack it jumps forward');
  assert.equal(windowStart(10, 400), 0, 'never past the end');
  const earlier = Math.max(0, start - TRANSCRIPT_WINDOW);
  assert.equal(windowStart(1001, earlier, { shown: 2 * TRANSCRIPT_WINDOW }), earlier, 'Show earlier survives the next streamed item');
  assert.equal(windowStart(1000, 0), 1000 - TRANSCRIPT_WINDOW, 'without a larger shown, the window still caps');
});

test('bubbles over Brommies that stand close together move apart; lone ones stay put', () => {
  const overlaps = (a, b) => !(a.x + a.w <= b.x || b.x + b.w <= a.x) && a.y < b.y + b.h && b.y < a.y + a.h;
  const lone = [{ x: 10, y: 300, w: 300, h: 120 }, { x: 400, y: 310, w: 300, h: 120 }];
  assert.deepEqual(separateBubbles(lone), lone, 'side by side: nothing moves');
  const close = [{ x: 100, y: 300, w: 300, h: 120 }, { x: 140, y: 320, w: 300, h: 120 }, { x: 120, y: 310, w: 300, h: 120 }];
  const out = separateBubbles(close);
  for (let i = 0; i < out.length; i += 1) for (let j = i + 1; j < out.length; j += 1) assert.ok(!overlaps(out[i], out[j]), `${i} and ${j} overlap`);
  assert.equal(out[1].y, 320, 'the lowest bubble keeps its place');
  assert.deepEqual(out.map((b) => b.x), close.map((b) => b.x), 'only heights change, so each still sits over its Brommie');
  // Near the top there is no room above, so the bubble goes below instead.
  const high = separateBubbles([{ x: 0, y: 20, w: 300, h: 120 }, { x: 50, y: 10, w: 300, h: 120 }]);
  assert.ok(!overlaps(high[0], high[1]));
  assert.ok(high.every((b) => b.y >= 8));
  assert.deepEqual(separateBubbles([]), []);
});

// ---------- Later tier (Phase 8) ----------

// Shaped like the live probe of 2026-11-14 (getContextUsage summary on Haiku 5.5, this workspace).
const RAW_CONTEXT = {
  categories: [
    { id: 'system_prompt', tokens: 3343, kind: 'used' }, { id: 'system_tools', tokens: 9523, kind: 'used' },
    { id: 'mcp_instructions', tokens: 2388, kind: 'used' }, { id: 'mcp_tools_deferred', tokens: 28027, kind: 'deferred' },
    { id: 'system_tools_deferred', tokens: 23181, kind: 'deferred' }, { id: 'custom_agents', tokens: 634, kind: 'used' },
    { id: 'memory_files', tokens: 12235, kind: 'used' }, { id: 'skills', tokens: 7408, kind: 'used' },
    { id: 'messages', tokens: 17951, kind: 'used' }, { id: 'autocompact_buffer', tokens: 33000, kind: 'buffer' },
    { id: 'free_space', tokens: 913518, kind: 'free' },
  ],
  totalTokens: 53482, maxTokens: 1000000, rawMaxTokens: 1000000, percentage: 5, model: 'claude-haiku-5-5',
  autoCompactThreshold: 967000, isAutoCompactEnabled: true,
  memoryFiles: [
    { path: 'C:\\ws\\CLAUDE.md', type: 'Project', tokens: 183 },
    { path: 'C:\\ws\\AGENTS.md', type: 'Project', tokens: 11686 },
    { path: 'C:\\Users\\me\\.claude\\projects\\ws\\memory\\MEMORY.md', type: 'AutoMem', tokens: 366 },
  ],
  mcpTools: [
    { name: 'mcp__atlassian__a', serverName: 'atlassian', tokens: 9000, isLoaded: false },
    { name: 'mcp__atlassian__b', serverName: 'atlassian', tokens: 3642, isLoaded: false },
    { name: 'mcp__graphify__q', serverName: 'graphify', tokens: 2172, isLoaded: false },
    { name: 'mcp__graphify__r', serverName: 'graphify', tokens: 500, isLoaded: true },
  ],
  mcpInstructions: [{ serverName: 'atlassian', tokens: 817 }, { serverName: 'claude.ai Meetings', tokens: 589 }],
  agents: [{ agentType: 'a', tokens: 300 }, { agentType: 'b', tokens: 334 }],
  skills: { totalSkills: 42, includedSkills: 42, tokens: 7408, skillFrontmatter: [{ name: 'docs', tokens: 343 }, { name: 'dataviz', tokens: 482 }, { name: 'pptx', tokens: 328 }, { name: 'tiny', tokens: 10 }] },
  messageBreakdown: {
    toolCallTokens: 112, toolResultTokens: 170, attachmentTokens: 46556, assistantMessageTokens: 47, userMessageTokens: 40,
    toolCallsByType: [{ name: 'Read', callTokens: 51, resultTokens: 129 }, { name: 'Grep', callTokens: 61, resultTokens: 41 }],
  },
};

test('contextSummary groups every used token once, in the groups the popup draws', () => {
  const s = contextSummary(RAW_CONTEXT, { root: 'C:\\ws' });
  assert.deepEqual(s.groups.map((g) => g.id), ['conversation', 'instructions', 'tools', 'skills']);
  assert.equal(s.groups.reduce((a, g) => a + g.tokens, 0), 53482, 'the groups add up to what is used');
  assert.deepEqual([s.used, s.max, s.pct, s.compactAt, s.reserve, s.free], [53482, 1000000, 5, 967000, 33000, 913518]);
  const conv = s.groups[0];
  assert.deepEqual(conv.items.map((i) => [i.label, i.tokens]), [
    ['Tool results', 170], ['Read', 129], ['Grep', 41],
    ["Claude's replies and tool calls", 159], ['Your messages', 40],
    ['Reminders and listings Claude Code adds', 17951 - 170 - 159 - 40],
  ]);
  assert.deepEqual(s.groups[1].items.map((i) => i.label), ['AGENTS.md', 'System prompt', 'MEMORY.md (auto memory)', 'CLAUDE.md']);
  assert.equal(s.biggestFile.label, 'AGENTS.md');
  assert.deepEqual(s.groups[3].items.map((i) => i.label), ['42 skills', 'largest: dataviz, docs, pptx', '2 agents']);
  assert.equal(s.deferred.tokens, 28027 + 23181);
  assert.deepEqual(s.deferred.items.map((i) => [i.label, i.tokens]), [['Server tools: atlassian', 12642], ['Server tools: graphify', 2172], ['More built-in tools', 23181]]);
  assert.equal(contextSummary(null), null);
  // An unknown used category is kept in Other, so the total still adds up.
  const extra = contextSummary({ ...RAW_CONTEXT, totalTokens: 53582, categories: [...RAW_CONTEXT.categories, { id: 'new_thing', name: 'New thing', tokens: 100, kind: 'used' }] });
  assert.equal(extra.groups.at(-1).id, 'other');
  assert.equal(extra.groups.reduce((a, g) => a + g.tokens, 0), 53582);
  assert.equal(contextSummary({ ...RAW_CONTEXT, isAutoCompactEnabled: false }).compactAt, null);
});

test('the ring is yellow from 50% and red from 85%; the banner starts at 85%', () => {
  assert.deepEqual([0, 49, 50, 84, 85, 100].map(contextLevel), ['ok', 'ok', 'half', 'half', 'full', 'full']);
  assert.equal(contextBanner({ pct: 84 }), null);
  assert.equal(contextBanner({ pct: 85 }).tone, 'warn');
  assert.equal(contextBanner({ pct: 91 }).tone, 'warn');
  assert.equal(contextBanner({ pct: 92 }).tone, 'full');
  assert.equal(contextBanner(null), null);
  assert.deepEqual([999, 1000, 53482, 913518, 1000000].map(formatTokens), ['999', '1.0k', '53.5k', '914k', '1M']);
});

test('context insights: growth and runway, setup share, the heaviest tool, cache and compactions', () => {
  const s = contextSummary(RAW_CONTEXT, { root: 'C:\\ws' });
  const ids = (list) => list.map((i) => i.id);
  assert.deepEqual(ids(contextInsights(s)), ['setup', 'compact'], 'one reading: no growth yet');
  const two = contextInsights(s, { turns: [53000, 53482], cache: 97, toolCounts: { Read: 1 } });
  assert.deepEqual(ids(two), ['rate', 'setup', 'cache', 'compact']);
  assert.equal(two[0].title, 'Last reply added 482');
  assert.match(two[0].text, /more than 1,000 replies/);
  assert.equal(two[0].tone, '');
  assert.match(two[1].text, /AGENTS\.md alone is 11\.7k/);
  assert.equal(two[2].title, "97% of the last reply's input came from the cache");
  // Near the limit the runway is counted and turns yellow at 20 replies or fewer.
  const near = { ...s, used: 900000 };
  const r = contextInsights(near, { turns: [800000, 900000] })[0];
  assert.match(r.text, /compacts in about 0 replies/);
  assert.equal(r.tone, 'warn');
  assert.equal(contextInsights({ ...s, used: 760000 }, { turns: [750000, 760000] })[0].tone, 'warn', '20 replies left');
  assert.equal(contextInsights({ ...s, used: 750000 }, { turns: [740000, 750000] })[0].tone, '', '21 replies left');
  // A big tool result is named with its call count; the setup line goes once the conversation is larger.
  const heavy = contextSummary({ ...RAW_CONTEXT, totalTokens: 100000, categories: RAW_CONTEXT.categories.map((c) => (c.id === 'messages' ? { ...c, tokens: 64469 } : c)), messageBreakdown: { ...RAW_CONTEXT.messageBreakdown, toolCallsByType: [{ name: 'Bash', resultTokens: 40000 }] } });
  const h = contextInsights(heavy, { toolCounts: { Bash: 6 } });
  assert.deepEqual(ids(h), ['tool', 'compact']);
  assert.equal(h[0].text.startsWith('40.0k over 6 calls'), true);
  const c = contextInsights(s, { compactions: [{ preTokens: 188000 }] }).at(-1);
  assert.equal(c.title, 'Compacted once');
  assert.match(c.text, /started at 188k/);
  assert.deepEqual(contextInsights(null), []);
});

test('hookSaid shows a deny, an ask, a block and exit-code 2 word for word, and drops silence', () => {
  const json = (o) => JSON.stringify(o);
  assert.deepEqual(hookSaid({ output: json({ hookSpecificOutput: { permissionDecision: 'deny', permissionDecisionReason: 'No terraform.' } }) }), { decision: 'deny', text: 'No terraform.' });
  assert.deepEqual(hookSaid({ output: json({ hookSpecificOutput: { permissionDecision: 'ask', permissionDecisionReason: 'Shared with DevOps.' } }) }), { decision: 'ask', text: 'Shared with DevOps.' });
  assert.deepEqual(hookSaid({ output: json({ decision: 'block', reason: 'Lint failed.' }) }), { decision: 'block', text: 'Lint failed.' });
  assert.deepEqual(hookSaid({ exitCode: 2, stderr: 'Blocked: product repo.' }), { decision: 'deny', text: 'Blocked: product repo.' });
  assert.equal(hookSaid({ output: '{}\n' }), null);
  assert.equal(hookSaid({ output: '' }), null);
  assert.equal(hookSaid({ output: json({ hookSpecificOutput: { permissionDecision: 'allow' } }) }), null, 'a bare allow says nothing');
  assert.deepEqual(hookSaid({ output: json({ hookSpecificOutput: { permissionDecision: 'allow', permissionDecisionReason: 'Read-only.' } }) }), { decision: 'allow', text: 'Read-only.' });
  assert.deepEqual(hookSaid({ output: json({ systemMessage: 'Heads up.' }) }), { decision: 'note', text: 'Heads up.' });
  assert.deepEqual(hookSaid({ outcome: 'error', exitCode: 1, stderr: 'node not found' }), { decision: 'error', text: 'node not found' });
  assert.equal(hookSaid({ output: 'x'.repeat(5000), exitCode: 2 }).text.length, 4001);
});

test('a hook joins the oldest running card with its tool name, else the newest one', () => {
  const tool = (id, name, status) => ({ kind: 'tool', id, name, status });
  const items = [tool('1', 'Bash', 'done'), { kind: 'assistant', text: 'x' }, tool('2', 'Bash', 'running'), tool('3', 'Bash', 'running'), tool('4', 'Edit', 'done')];
  assert.equal(hookTarget(items, 'Bash'), 2);
  assert.equal(hookTarget(items, 'Edit'), 4);
  assert.equal(hookTarget(items, 'Write'), -1);
  assert.equal(hookTarget([tool('1', 'Bash', 'done'), tool('2', 'Bash', 'denied')], 'Bash'), 1);
  let t = createTranscript();
  t = applyEvent(t, { type: 'tool-use', toolUseId: 'b1', name: 'Bash', input: { command: 'terraform apply' } });
  t = applyEvent(t, { type: 'hook', hookEvent: 'PreToolUse', toolName: 'Bash', decision: 'deny', text: 'No terraform.' });
  t = applyEvent(t, { type: 'hook', hookEvent: 'PreToolUse', toolName: 'Write', decision: 'deny', text: 'lost' });
  assert.deepEqual(t.items[0].hooks, [{ event: 'PreToolUse', decision: 'deny', text: 'No terraform.' }]);
});

test('context, compaction and cache fold into the transcript', () => {
  let t = createTranscript();
  const context = contextSummary(RAW_CONTEXT);
  t = applyEvent(t, { type: 'context', context });
  t = applyEvent(t, { type: 'context', context: { ...context, used: 60000 } });
  assert.deepEqual(t.contextTurns, [53482, 60000]);
  assert.equal(t.context.used, 60000);
  t = applyEvent(t, { type: 'context' });
  assert.equal(t.contextTurns.length, 2, 'an empty reading is ignored');
  t = applyEvent(t, { type: 'result', cache: 97 });
  assert.equal(t.cache, 97);
  t = applyEvent(t, { type: 'compact', trigger: 'auto', preTokens: 188000 });
  assert.deepEqual(t.compactions, [{ trigger: 'auto', preTokens: 188000 }]);
  assert.match(t.items.at(-1).text, /compacted automatically at 188k/);
});

test('rewind: the plan counts what goes, and the rewound event cuts the transcript there', () => {
  let t = createTranscript();
  t = applyEvent(t, { type: 'user', text: 'one', uuid: 'u1' });
  t = applyEvent(t, { type: 'assistant-text', text: 'ok' });
  t = applyEvent(t, { type: 'context', context: { used: 1, groups: [] } });
  t = applyEvent(t, { type: 'user', text: 'two', uuid: 'u2', images: 1 });
  t = applyEvent(t, { type: 'tool-use', toolUseId: 'w1', name: 'Write', input: {} });
  t = applyEvent(t, { type: 'tool-use', toolUseId: 't1', name: 'TodoWrite', input: {} });
  t = applyEvent(t, { type: 'assistant-text', text: 'done' });
  t = applyEvent(t, { type: 'context', context: { used: 2, groups: [] } });
  assert.deepEqual(rewindPlan(t, 'u2'), { at: 2, text: 'two', images: 1, messages: 1, replies: 1, tools: 1 });
  assert.equal(rewindPlan(t, 'nope'), null);
  assert.equal(rewindPlan(t, null), null);
  const r = applyEvent(t, { type: 'rewound', uuid: 'u2', files: 1 });
  assert.deepEqual(r.items.map((i) => i.kind), ['user', 'assistant', 'note']);
  assert.equal(r.items.at(-1).text, 'Rewound to here. The conversation after this point is gone. 1 file was restored.');
  assert.deepEqual(r.tools, {});
  assert.deepEqual(r.contextTurns, [1]);
  assert.equal(applyEvent(t, { type: 'rewound', uuid: 'nope' }), t);
  assert.match(rewoundNote({ files: null }), /Files on disk were not changed/);
  assert.match(rewoundNote({ files: 0 }), /No file needed restoring/);
  assert.match(rewoundNote({ files: 3 }), /3 files were restored/);
  assert.deepEqual(filePreview({ canRewind: true, filesChanged: ['C:\\ws\\a\\b.txt', 'D:\\x.txt'], insertions: 2 }, { root: 'C:\\ws' }), { canRewind: true, files: ['a/b.txt', 'D:\\x.txt'], insertions: 2, deletions: 0, error: null });
  assert.equal(filePreview(null).canRewind, false);
});

// ---------- DASH-3 Phase 3: task profile on the transcript ----------

test('a chat remembers its task profile and ticket from the started event (DASH-3)', () => {
  const t = applyEvent(createTranscript(), { type: 'started', seq: 1, profile: 'refine-story', ticket: 'BS-3800' });
  assert.equal(t.profile, 'refine-story');
  assert.equal(t.ticket, 'BS-3800');
  const plain = applyEvent(createTranscript(), { type: 'started', seq: 1, profile: 'default', ticket: null });
  assert.equal(plain.ticket, null);
});

test('a profile allow lands on its tool card whether it comes before or after the call (DASH-3)', () => {
  let t = createTranscript();
  t = applyEvent(t, { type: 'tool-use', seq: 1, toolUseId: 'a', name: 'Write', input: { file_path: '.wiki/x.md' } });
  t = applyEvent(t, { type: 'auto-approved', seq: 2, toolUseId: 'a', reason: 'Allowed by profile: inside .wiki/' });
  // The callback can answer before the assistant message that carries the call arrives.
  t = applyEvent(t, { type: 'auto-approved', seq: 3, toolUseId: 'b', reason: 'Allowed by profile: read-only command (git log)' });
  t = applyEvent(t, { type: 'tool-use', seq: 4, toolUseId: 'b', name: 'Bash', input: { command: 'git log' } });
  t = applyEvent(t, { type: 'tool-use', seq: 5, toolUseId: 'c', name: 'Write', input: { file_path: 'dashboard/x.mjs' } });
  const tools = t.items.filter((i) => i.kind === 'tool');
  assert.deepEqual(tools.map((i) => i.allowedBy || null), ['Allowed by profile: inside .wiki/', 'Allowed by profile: read-only command (git log)', null]);
  assert.deepEqual(t.autoAllowed, {}, 'an early allow is used once');
  assert.equal(t.gate.allowed, 2);
});

test('the profile strip counts allowed, asked and hook-refused calls, each once (DASH-3)', () => {
  let t = createTranscript();
  t = applyEvent(t, { type: 'tool-use', seq: 1, toolUseId: 'e', name: 'Edit', input: { file_path: 'C:/brompton-vsf/a.ts' } });
  t = applyEvent(t, { type: 'hook', seq: 2, hookEvent: 'PreToolUse', toolName: 'Edit', decision: 'deny', text: 'That path sits outside the workspace.' });
  t = applyEvent(t, { type: 'approval', seq: 3, requestId: 'r1', toolName: 'Bash', input: { command: 'node scripts/wiki-concepts.mjs' } });
  t = applyEvent(t, { type: 'approval', seq: 4, requestId: 'r1', toolName: 'Bash', input: { command: 'node scripts/wiki-concepts.mjs' } });
  t = applyEvent(t, { type: 'question', seq: 5, requestId: 'q1', toolName: 'AskUserQuestion', input: {} });
  t = applyEvent(t, { type: 'hook', seq: 6, hookEvent: 'PostToolUse', toolName: 'Edit', decision: 'note', text: 'formatted' });
  t = applyEvent(t, { type: 'auto-approved', seq: 7, toolUseId: null, reason: 'Allowed by profile: inside .wiki/' });
  assert.deepEqual(t.gate, { allowed: 1, asked: 1, refused: 1 });
  // A replayed event (same seq) does not count again.
  assert.deepEqual(applyEvent(t, { type: 'auto-approved', seq: 7, toolUseId: null, reason: 'x' }).gate, t.gate);
});

// ---------- Dock geometry and Office tags (DASH-3 Phase 5) ----------

test('the dock sits on the panel left edge, and flips right when the left has no room', async () => {
  const { dockPlace, rowShape, DOCK } = await import('./public/office/chat-dock.js');
  const right = dockPlace({ x: 900, y: 50, w: 440, h: 560 }, VP);
  assert.equal(right.flip, false);
  assert.equal(right.edge, VP.w - 900 - 1, 'the bridge overlaps the panel border by 1 px');
  assert.equal(right.top, 50 + DOCK.top);
  assert.equal(right.openW, DOCK.openW);
  const left = dockPlace({ x: 20, y: 50, w: 440, h: 560 }, VP);
  assert.equal(left.flip, true);
  assert.equal(left.edge, 20 + 440 - 1);
  // Squeezed: an open helper never leaves the screen, but never shrinks below a closed tab.
  const squeezed = dockPlace({ x: 300, y: 600, w: 1080, h: 200 }, VP);
  assert.equal(squeezed.flip, false);
  assert.equal(squeezed.openW, 300 - DOCK.bridge - DOCK.gap);
  assert.ok(squeezed.openH <= VP.h - squeezed.top - 16 || squeezed.openH === DOCK.rowH * 3);
  // One path, the same commands at every size, so the browser can interpolate it.
  const cmds = (p) => p.replace(/[-\d.,\s]+/g, '');
  assert.equal(cmds(rowShape(252, 44)), cmds(rowShape(400, 520)));
  assert.equal(cmds(rowShape(252, 44)), cmds(rowShape(252, 44, { flip: true })));
  // The bridge sits on the panel side: right edge normally, left edge when flipped.
  const xs = (p) => [...p.matchAll(/[MLQ]([-\d.]+),/g)].map((m) => Number(m[1]));
  assert.equal(Math.max(...xs(rowShape(252, 44))), 252 + DOCK.bridge);
  assert.equal(Math.min(...xs(rowShape(252, 44, { flip: true }))), 0);
  assert.ok(rowShape(252, 44, { flip: true }).startsWith(`M${252 + DOCK.bridge - 11},0`));
});

test('Office tags show live helpers, tick a finished one for a few seconds, and skip helpers finished before load', async () => {
  const { visibleTags, TAG_LINGER_MS } = await import('./public/office/chat-crew-tags.js');
  const seen = new Map();
  const chat = (state, id = 'h1') => [{ chatId: 'c1', sessionIds: ['s1'], helpers: [{ id, state, label: 'Explore', now: 'x', steps: 1 }] }];
  assert.equal(visibleTags(chat('working'), seen, 0)[0].helpers.length, 1);
  assert.equal(visibleTags(chat('done'), seen, 1000)[0].helpers[0].lingering, true);
  assert.equal(visibleTags(chat('done'), seen, 1000 + TAG_LINGER_MS - 1).length, 1);
  assert.equal(visibleTags(chat('done'), seen, 1000 + TAG_LINGER_MS).length, 0);
  // Already done when the page first saw it: no tick.
  assert.equal(visibleTags(chat('done', 'old'), new Map(), 0).length, 0);
  assert.equal(visibleTags(chat('waiting'), new Map(), 0)[0].helpers[0].state, 'waiting');
});

// ---------- DASH-3 D12 to D14 in the panel ----------

test('D12/D13: the switcher has no Default entries, starts with Sonnet 5.5, and offers Auto first', () => {
  assert.equal(MODEL_CHOICES[0].value, 'claude-sonnet-5-5');
  assert.equal(MODEL_CHOICES[0].label, 'Sonnet 5.5');
  assert.equal(MODEL_CHOICES.some((m) => m.value == null || /default/i.test(m.label)), false);
  assert.equal(EFFORT_CHOICES.includes(null), false);
  assert.ok(EFFORT_CHOICES.includes('medium'));
  assert.deepEqual(MODE_CHOICES.map((m) => m.value), ['auto', 'default', 'plan']);
  assert.equal(MODE_CHOICES.some((m) => /bypass|acceptEdits/.test(m.value)), false);
  assert.equal(modeLabel('auto'), 'Auto');
  assert.equal(modeLabel('default'), 'Ask');
  assert.equal(modeLabel(null), '');
});

test('D13: a settings event carries the auto fallback note, and a later one clears it', () => {
  let t = fold([{ type: 'settings', model: 'old', effort: 'medium', permissionMode: 'default', modeNote: 'Auto mode is not available on old, so this chat asks instead.' }]);
  assert.match(t.modeNote, /not available/);
  t = applyEvent(t, { type: 'settings', model: 'old', effort: 'medium', permissionMode: 'plan' });
  assert.equal(t.modeNote, null);
});

test('D14: each result replaces the chat usage, and usageLine says it in a few characters', () => {
  let t = fold([{ type: 'result', costUsd: 0.1, tokens: { total: 1500 } }]);
  assert.deepEqual(t.usage, { costUsd: 0.1, tokens: { total: 1500 } });
  t = applyEvent(t, { type: 'result', costUsd: 0.164, tokens: { total: 210000 } });
  assert.equal(usageLine(t.usage), '$0.16 · 210k tokens');
  assert.equal(usageLine({ costUsd: 0.5, tokens: null }), '$0.50');
  assert.equal(usageLine({ costUsd: null, tokens: { total: 0 } }), '');
  assert.equal(usageLine(null), '');
});
