import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { checkWiki } from './check-wiki-frontmatter.mjs';
import { buildSystems, composeNote, hasNotes, parseGlossary, rewritePageFrontmatter, runConcepts, systemsMentioned, unlink } from './wiki-concepts.mjs';

const SYSTEMS = {
  updated: '2026-11-06',
  verifiedAt: { 'brompton-vsf': '81ca1423' },
  systems: [
    { id: 'vsf', name: 'brompton-vsf', kind: 'repo', repo: 'brompton-vsf', wiki: '.wiki/architecture/brompton-vsf.md', about: 'The website.' },
    { id: 'randem', name: 'Randem Retail', kind: 'external', about: 'The dealer API.' },
    { id: 'engage', name: 'Bloomreach Engage', kind: 'external', about: 'Campaign emails.' },
    { id: 'cms', name: 'Bloomreach CMS', kind: 'external', about: 'Content.' },
  ],
  edges: [
    { from: 'vsf', to: 'randem', label: 'GET /distance/nearby', verified: true, flow: 'pull', fromDomain: 'vsf.storefinder', cite: { repo: 'brompton-vsf', path: 'composables/useRandem/index.ts', lines: '9-17', sha: '81ca1423' } },
    { from: 'vsf', to: 'engage', label: 'Sends the dealer email', verified: false, flow: 'push', cite: { repo: 'brompton-vsf', path: 'x.ts', lines: '1', sha: '81ca1423' } },
  ],
  domains: [{ id: 'vsf.storefinder', system: 'vsf', name: 'Store Finder', wiki: '.wiki/domain/find-a-store.md', about: 'The finder.' }],
};

const GLOSSARY = `---
category: domain
repos:
  - workspace
verifiedCommit: []
verifiedOn: 2026-11-10
status: provisional
tickets: []
---
# Glossary

**Bloomreach Engage**: The campaign-email system. Source: [x](../architecture/brompton-vsf.md).
_Avoid_: Exponea (the old name)

**Randem Retail**: The dealer and inventory API. Source: [x](../architecture/brompton-vsf.md).
`;

const PAGE = `---
category: domain
repos:
  - brompton-vsf
verifiedCommit:
  - brompton-vsf@0a068e28
verifiedOn: 2026-11-11
status: current
tickets:
  - BS-1
  - BS-7
aliases:
  - Store finder
---
# Find a Store

The finder asks Randem for shops, and the old \`useExponea\` composable stays. Exponea sends mail. See ADR-001.
`;

const ADR = `---
category: decision
repos:
  - brompton-vsf
verifiedCommit:
  - brompton-vsf@0a068e28
verifiedOn: 2026-11-11
status: current
tickets:
  - BS-1
---
# ADR-001 - Nearest shop first
`;

const ARCH = PAGE.replace('category: domain', 'category: architecture').replace('  - BS-1\n  - BS-7', '  - BS-1').replace('# Find a Store', '# brompton-vsf');

function workspace(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wiki-concepts-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const put = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), typeof text === 'string' ? text : JSON.stringify(text, null, 2));
  };
  put('.wiki/INDEX.md', '[a](architecture/brompton-vsf.md) [b](domain/find-a-store.md) [c](domain/GLOSSARY.md) [d](decisions/ADR-001-nearest.md) `systems/` `tickets/`\n');
  put('.wiki/systems.json', SYSTEMS);
  put('.wiki/domain/GLOSSARY.md', GLOSSARY);
  put('.wiki/domain/find-a-store.md', PAGE);
  put('.wiki/decisions/ADR-001-nearest.md', ADR);
  put('.wiki/architecture/brompton-vsf.md', ARCH);
  put('.scratch/work/BS-1/manifest.json', { ticketId: 'BS-1', title: 'Sort: nearest first', workflowStage: 'READY_TO_IMPLEMENT', parentEpicId: 'BS-9', dependsOn: ['BS-2'], openPoQuestionsCount: 0, targetRepositories: ['brompton-vsf'], consumes: [{ contract: 'BS-2#C1', hash: 'x' }] });
  put('.scratch/work/BS-2/manifest.json', { ticketId: 'BS-2', title: 'Participating stores', workflowStage: 'DONE', parentEpicId: 'BS-9', openPoQuestionsCount: 0, devops: { owned: 'shared', approvedBy: null } });
  put('.scratch/work/SEC-3/manifest.json', { ticketId: 'SEC-3', title: 'Upgrade axios', workflowStage: 'REFINING', jiraUrl: 'https://osv.dev/x' });
  put('.scratch/work/_templates/manifest.json', { ticketId: '_templates' });
  return { root, put, read: (rel) => fs.readFileSync(path.join(root, rel), 'utf8'), exists: (rel) => fs.existsSync(path.join(root, rel)) };
}

test('glossary entries give the preferred name and avoided aliases; repos are renamed on a clash', () => {
  const g = parseGlossary(GLOSSARY);
  assert.deepEqual(g.find((e) => e.term === 'Bloomreach Engage').avoid, ['Exponea']);
  assert.equal(g.find((e) => e.term === 'Randem Retail').definition, 'The dealer and inventory API.');
  const s = buildSystems(SYSTEMS, g, new Set(['brompton-vsf']));
  assert.equal(s[0].noteName, 'brompton-vsf (repo)');
  assert.deepEqual(s[0].matchTerms, [], 'repositories are not matched in page bodies');
  assert.deepEqual(s.find((x) => x.id === 'randem').aliases, ['Randem']);
  assert.deepEqual(s.find((x) => x.id === 'engage').aliases, ['Exponea'], 'no first-word alias when two systems share it');
  assert.deepEqual(systemsMentioned('Randem and Exponea, not useExponea or Bloomreach alone', s), ['Bloomreach Engage', 'Randem Retail']);
  assert.deepEqual(systemsMentioned('only `useExponea` here', s), []);
});

test('page frontmatter gets wikilinks and derived lists, and nothing else changes', () => {
  const s = buildSystems(SYSTEMS, parseGlossary(GLOSSARY), new Set());
  const out = rewritePageFrontmatter(PAGE, { systems: systemsMentioned(PAGE.split('---\n')[2], s), decisions: ['ADR-001-nearest'] });
  assert.match(out, /tickets:\n  - "\[\[BS-1\]\]"\n  - "\[\[BS-7\]\]"\nsystems:\n  - "\[\[Bloomreach Engage\]\]"\n  - "\[\[Randem Retail\]\]"\ndecisions:\n  - "\[\[ADR-001-nearest\]\]"\naliases:\n  - Store finder\n---\n/);
  assert.equal(out.slice(out.indexOf('\n---\n')), PAGE.slice(PAGE.indexOf('\n---\n')), 'body is byte-identical');
  assert.equal(rewritePageFrontmatter(out, { systems: ['Bloomreach Engage', 'Randem Retail'], decisions: ['ADR-001-nearest'] }), out);
  const none = rewritePageFrontmatter(out, {});
  assert.ok(!/systems:|decisions:/.test(none), 'empty lists are left out');
  assert.equal(unlink('[[BS-1|x]]'), 'BS-1');
});

test('runConcepts writes system and ticket notes, is idempotent, and the result passes the wiki check', (t) => {
  const w = workspace(t);
  const first = runConcepts({ workspace: w.root });
  assert.equal(first.systems, 4);
  assert.deepEqual(
    fs.readdirSync(path.join(w.root, '.wiki', 'tickets')).sort(),
    ['BS-1.md', 'BS-2.md', 'BS-7.md', 'BS-9.md', 'SEC-3.md'],
    'one per manifest (the _templates folder is skipped) plus reference notes for BS-7 and the epic BS-9'
  );
  const bs1 = w.read('.wiki/tickets/BS-1.md');
  assert.match(bs1, /^---\ncategory: ticket\ntitle: "Sort: nearest first"\nstage: READY_TO_IMPLEMENT\nstatus: current\njira: https:\/\/brompton.atlassian.net\/browse\/BS-1\nrepos:\n  - brompton-vsf\ntickets:\n  - "\[\[BS-9\]\]"\n  - "\[\[BS-2\]\]"\nproviders:\n  - "\[\[BS-2\]\]"\ndecisions:\n  - "\[\[ADR-001-nearest\]\]"\n---\n/);
  assert.match(w.read('.wiki/tickets/BS-2.md'), /consumers:\n  - "\[\[BS-1\]\]"[\s\S]*DevOps\*\*: shared paths, ask DevOps first[\s\S]*Contracts used by\*\*: \[\[BS-1\]\] \(C1\)/);
  assert.match(w.read('.wiki/tickets/BS-9.md'), /status: reference[\s\S]*Child tickets\*\*: \[\[BS-1\]\], \[\[BS-2\]\]/);
  assert.ok(!w.read('.wiki/tickets/SEC-3.md').includes('jira:'), 'jira is set for BS tickets only');
  const randem = w.read('.wiki/systems/Randem Retail.md');
  assert.match(randem, /aliases:\n  - Randem\n---/);
  assert.match(randem, /Called by \[\[brompton-vsf \(repo\)\]\] \(pull, asks for data\): GET \/distance\/nearby/);
  assert.match(w.read('.wiki/systems/Bloomreach Engage.md'), /aliases:\n  - Exponea[\s\S]*Not yet confirmed in code/);
  assert.match(w.read('.wiki/systems/brompton-vsf (repo).md'), /Architecture page: \[\[brompton-vsf\]\][\s\S]*Store Finder.*See \[\[find-a-store\]\]/);
  assert.match(w.read('.wiki/domain/find-a-store.md'), /systems:\n  - "\[\[Bloomreach Engage\]\]"\n  - "\[\[Randem Retail\]\]"\ndecisions:\n  - "\[\[ADR-001-nearest\]\]"/);
  assert.deepEqual(runConcepts({ workspace: w.root }).changes, [], 'a second run changes nothing');
  assert.deepEqual(checkWiki(path.join(w.root, '.wiki')).errors, []);
});

test('--check mode reports changes without writing', (t) => {
  const w = workspace(t);
  const r = runConcepts({ workspace: w.root, write: false });
  assert.ok(r.changes.length > 0);
  assert.ok(!w.exists('.wiki/tickets'));
  assert.equal(w.read('.wiki/domain/find-a-store.md'), PAGE);
});

test('notes survive regeneration; a removed folder archives its note; an unnamed empty reference note is deleted', (t) => {
  const w = workspace(t);
  runConcepts({ workspace: w.root });
  const file = '.wiki/tickets/BS-2.md';
  w.put(file, `${w.read(file).replace('\n---\n%%', '\ntags: [mine]\n---\n%%')}Spoke to Dave about this.\n`);
  w.put('.scratch/work/BS-2/manifest.json', { ticketId: 'BS-2', title: 'Participating stores', workflowStage: 'IN_REVIEW', parentEpicId: 'BS-9' });
  runConcepts({ workspace: w.root });
  const bs2 = w.read(file);
  assert.match(bs2, /stage: IN_REVIEW/);
  assert.match(bs2, /\ntags: \[mine\]\n---\n/, 'a key a person added stays in the frontmatter');
  assert.ok(bs2.endsWith('## Notes\n\nSpoke to Dave about this.\n'));
  assert.ok(hasNotes(bs2));

  // BS-2's folder goes away; BS-1 still names it, so its note stays and is marked archived.
  fs.rmSync(path.join(w.root, '.scratch/work/BS-2'), { recursive: true });
  // BS-7 is no longer named by any page, and its note has no notes, so it is deleted.
  w.put('.wiki/domain/find-a-store.md', PAGE.replace('  - BS-7\n', ''));
  // SEC-3's folder goes away and nobody names it: its note is archived, not deleted.
  fs.rmSync(path.join(w.root, '.scratch/work/SEC-3'), { recursive: true });
  const r = runConcepts({ workspace: w.root });
  assert.match(w.read(file), /status: archived/);
  assert.ok(w.read(file).includes('Spoke to Dave about this.'));
  assert.ok(!w.exists('.wiki/tickets/BS-7.md'));
  assert.match(w.read('.wiki/tickets/SEC-3.md'), /status: archived/);
  assert.deepEqual(r.changes.map((c) => `${c.kind} ${c.rel}`).filter((c) => /BS-2|BS-7|SEC-3/.test(c)).sort(), ['archive tickets/BS-2.md', 'archive tickets/SEC-3.md', 'delete tickets/BS-7.md']);
  assert.deepEqual(runConcepts({ workspace: w.root }).changes, []);
  assert.deepEqual(checkWiki(path.join(w.root, '.wiki')).errors, []);
});

test('composeNote rebuilds the generated block in place and re-inserts it when a person deleted the markers', () => {
  const fresh = composeNote(null, [['category', 'ticket']], ['category'], ['# A']);
  assert.match(fresh, /^---\ncategory: ticket\n---\n%% wiki-concepts start.*%%\n# A\n%% wiki-concepts end %%\n\n## Notes\n\n$/);
  const again = composeNote(fresh.replace('# A', '# old'), [['category', 'ticket']], ['category'], ['# A']);
  assert.equal(again, fresh);
  const noMarkers = composeNote('---\ncategory: ticket\n---\nmy text\n', [['category', 'ticket']], ['category'], ['# A']);
  assert.match(noMarkers, /---\n%% wiki-concepts start.*\n# A\n%% wiki-concepts end %%\nmy text\n$/);
});
