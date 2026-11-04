// Shared parsing and validation for adaptive Implementation Blueprint plans.
// The technical-analysis agent authors the story-specific topology. This module
// verifies it against the canonical agent spec; it never invents graph nodes.

const PATH_EXTENSIONS =
  'vue|ts|tsx|js|mjs|cjs|json|scss|css|html|hbs|tf|yaml|yml|md|py|sh|ps1';
const PATH_PATTERN = new RegExp(
  `^(?:[\\w@.~\\[\\]-]+\\/)+[\\w@.\\[\\]-]+$|^[\\w.-]+\\.(?:${PATH_EXTENSIONS})$`
);

const SYSTEMS = [
  ['Randem Retail', /Randem/],
  ['Salesforce', /Salesforce/],
  ['Bloomreach', /Bloomreach/],
  ['BigCommerce', /BigCommerce/],
  ['Google Maps', /Google Maps|Places API|maps\.googleapis/],
  ['Google Tag Manager', /\bGTM\b|dataLayer|Google Tag Manager/],
  ['Adyen', /Adyen/],
  ['CycleScheme', /CycleScheme/],
  ['JobRad', /JobRad/],
  ['Cookiebot', /Cookiebot/],
];

const SENSITIVE = [
  /[\w.+-]+@[\w-]+\.[\w.-]+/,
  /\+\d[\d\s-]{8,}\d/,
  /\b[a-f0-9]{64}\b/i,
  /\b(?:bearer\s+[\w.-]{10,}|api[_-]?key\s*[:=]|secret\s*[:=]|password\s*[:=])/i,
];

const GENERIC_LABELS = [
  /^entry$/i,
  /^change$/i,
  /^files$/i,
  /^reuse$/i,
  /^boundary$/i,
  /^external system$/i,
  /^decision$/i,
  /^customer data$/i,
  /^automated proof$/i,
  /^manual check$/i,
  /^delivery gate$/i,
  /where the customer starts/i,
  /the change we will make/i,
  /files this change touches/i,
  /what we reuse unchanged/i,
  /how the change stays contained/i,
  /tests that prove the change/i,
  /what qa checks by hand/i,
];
const LOOSE_COMPOSABLE_FILE = /^composables\/use[^/]+\/(?!index\.)[^/]+\.(?:ts|js)$/;
const VALID_ROLES = new Set(['overview', 'product', 'developer', 'qa', 'risks']);
const VALID_STATUSES = new Set(['ready', 'blocked', 'depends_on', 'complete']);

export function normalizePath(token) {
  const cleaned = String(token || '')
    .trim()
    .replace(/^\.\//, '')
    .replace(/:\d+(?:-\d+)?$/, '');
  return PATH_PATTERN.test(cleaned) && !/[<>]/.test(cleaned) ? cleaned : null;
}

function pathsIn(text = '') {
  const found = [];
  for (const match of String(text).matchAll(/`([^`\n]+)`/g)) {
    const normalized = normalizePath(match[1]);
    if (normalized && !found.includes(normalized)) found.push(normalized);
  }
  return found;
}

export function sectionBody(markdown = '', number) {
  const lines = String(markdown).split(/\r?\n/);
  const start = lines.findIndex((line) => new RegExp(`^##\\s+${number}\\.`).test(line));
  if (start < 0) return '';
  const rest = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^##\s+/.test(lines[index])) break;
    rest.push(lines[index]);
  }
  return rest.join('\n');
}

const DIAGRAM_FENCE_LANGUAGES = new Set(['mermaid']);

export function agentSpecCodeFences(agentSpec = '') {
  const fences = [];
  let sourceSection = '';
  let open = null;
  for (const line of String(agentSpec).split(/\r?\n/)) {
    if (!open) {
      const heading = line.match(/^##\s+(\d+)\./);
      if (heading) sourceSection = heading[1];
      const opener = line.match(/^```([^`\s]*)\s*$/);
      if (opener) open = { language: opener[1], sourceSection, lines: [] };
      continue;
    }
    if (/^```\s*$/.test(line)) {
      if (open.language && !DIAGRAM_FENCE_LANGUAGES.has(open.language.toLowerCase())) {
        fences.push({
          language: open.language,
          sourceSection: open.sourceSection,
          code: open.lines.join('\n'),
        });
      }
      open = null;
      continue;
    }
    open.lines.push(line);
  }
  return fences;
}

function snippetMatchesFence(snippet, fence) {
  return snippet?.code === fence.code
    && String(snippet?.sourceSection || '') === fence.sourceSection
    && snippet?.language === fence.language;
}

export function agentSpecFileRecords(agentSpec = '') {
  const section = sectionBody(agentSpec, 4).split(/^###\s+Key contracts/im)[0];
  const records = [];
  for (const part of section.split(/^###\s+/m)) {
    const change = /^Modify/i.test(part) ? 'modify' : /^Create/i.test(part) ? 'create' : null;
    if (!change) continue;
    let followsIndex = -1;
    for (const line of part.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('|') || /^\|\s*:?-+/.test(trimmed)) continue;
      const cells = trimmed.slice(1, -1).split('|').map((cell) => cell.trim());
      if (/^file$/i.test(cells[0].replace(/`/g, ''))) {
        followsIndex = cells.findIndex((cell) => /^follows$/i.test(cell));
        continue;
      }
      const followsCell = followsIndex > 0 ? cells[followsIndex] || '' : '';
      for (const filePath of pathsIn(cells[0] || '')) {
        records.push(
          change === 'create'
            ? { path: filePath, change, follows: pathsIn(followsCell), followsText: followsCell }
            : { path: filePath, change }
        );
      }
    }
  }
  return records;
}

// Paths under a "Leave these files unchanged" heading or after an inline "Leave these files unchanged:" in Section 4.
export function agentSpecPreservedFiles(agentSpec = '') {
  const found = new Set();
  let inList = false;
  for (const line of sectionBody(agentSpec, 4).split(/\r?\n/)) {
    if (/^###\s+/.test(line)) {
      inList = /^###\s+Leave these files unchanged/i.test(line);
      continue;
    }
    const inline = line.match(/^Leave these files unchanged:(.*)$/i);
    if (!inList && !inline) continue;
    for (const filePath of pathsIn(inline ? inline[1] : line)) found.add(filePath);
  }
  return found;
}

export function agentSpecFiles(agentSpec = '') {
  return new Set(agentSpecFileRecords(agentSpec).map((record) => record.path));
}

export function agentSpecTests(agentSpec = '') {
  const records = [];
  for (const line of sectionBody(agentSpec, 9).split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|') || /^\|\s*:?-+/.test(trimmed)) continue;
    const cells = trimmed.slice(1, -1).split('|').map((cell) => cell.trim());
    const specFile = pathsIn(cells[0] || '')[0];
    if (specFile) records.push({ specFile });
  }
  return records;
}

export function externalSystems(agentSpec = '') {
  const text = [2, 5, 7, 8].map((number) => sectionBody(agentSpec, number)).join('\n');
  return SYSTEMS.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
}

export function emptyEvidence(section = '1', note = 'Adaptive plan') {
  return {
    narrative: '',
    files: [],
    snippets: [],
    contracts: [],
    dependencies: [],
    decisions: [],
    tests: [],
    markets: '',
    security: '',
    sources: [{ section, note }],
  };
}

function allEvidence(plan) {
  return [
    ...(plan?.runtimeNodes || []).map((item) => item.evidence || {}),
    ...(plan?.buildSteps || []).map((item) => item.evidence || {}),
  ];
}

function hasCycle(nodes, edges) {
  const incoming = new Map(nodes.map((node) => [node.id, 0]));
  const next = new Map(nodes.map((node) => [node.id, []]));
  for (const item of edges) {
    if (!incoming.has(item.from) || !incoming.has(item.to)) continue;
    incoming.set(item.to, incoming.get(item.to) + 1);
    next.get(item.from).push(item.to);
  }
  const queue = [...incoming.entries()].filter(([, count]) => count === 0).map(([id]) => id);
  let seen = 0;
  while (queue.length) {
    const id = queue.shift();
    seen += 1;
    for (const target of next.get(id) || []) {
      incoming.set(target, incoming.get(target) - 1);
      if (incoming.get(target) === 0) queue.push(target);
    }
  }
  return nodes.length > 0 && seen !== nodes.length;
}

export function validateImplementationPlan(plan, { agentSpec = '', manifest = {} } = {}) {
  const errors = [];
  const warnings = [];
  const add = (code, message) => errors.push({ code, file: 'implementation-plan.json', message });
  const warn = (code, message) => warnings.push({ code, file: 'implementation-plan.json', message });

  if (!plan || plan.version !== 2) add('PLAN_VERSION', 'implementation-plan.json must use version 2.');
  if (!plan?.summary || plan.summary.length < 20) add('PLAN_SUMMARY', 'The plan needs a concrete customer or system summary.');
  if (!['FINAL', 'FALLBACK'].includes(plan?.specificationBasis)) add('PLAN_BASIS', 'The plan specificationBasis must be FINAL or FALLBACK.');
  if (manifest.ticketId && plan?.ticketId !== manifest.ticketId) {
    add('PLAN_TICKET', `Plan ticket is "${plan?.ticketId || ''}" but manifest.json says ${manifest.ticketId}.`);
  }
  if (manifest.verifiedCommit && plan?.verifiedCommit !== manifest.verifiedCommit) {
    add('PLAN_COMMIT', 'The plan verifiedCommit does not match manifest.json.');
  }
  if (manifest.devStoryPoints) {
    if (plan?.estimate?.total !== manifest.devStoryPoints.total) add('PLAN_ESTIMATE', 'The plan estimate total does not match manifest.json.');
    if (plan?.estimate?.tier !== manifest.devStoryPoints.tier) add('PLAN_TIER', 'The plan estimate tier does not match manifest.json.');
  }

  const nodes = Array.isArray(plan?.runtimeNodes) ? plan.runtimeNodes : [];
  const edges = Array.isArray(plan?.runtimeEdges) ? plan.runtimeEdges : [];
  const steps = Array.isArray(plan?.buildSteps) ? plan.buildSteps : [];
  if (nodes.length < 2) add('PLAN_RUNTIME', 'The plan needs at least two concrete runtime nodes.');
  if (!steps.length) add('PLAN_STEPS', 'The plan needs at least one numbered build step.');

  const nodeIds = new Set();
  for (const node of nodes) {
    if (!node?.id || nodeIds.has(node.id)) add('PLAN_NODE_ID', `Duplicate or empty runtime node id "${node?.id || ''}".`);
    nodeIds.add(node?.id);
    if (GENERIC_LABELS.some((pattern) => pattern.test(node?.title || ''))) {
      add('GENERIC_LABEL', `Runtime node "${node?.title || node?.id}" uses a generic template label.`);
    }
    if (!node?.title || !node?.outcome) add('PLAN_NODE_COPY', `Runtime node ${node?.id || '?'} needs a concrete title and outcome.`);
    if (!VALID_STATUSES.has(node?.status)) add('PLAN_STATUS', `Runtime node ${node?.id || '?'} has invalid status ${node?.status || 'missing'}.`);
    if (!(node?.roles || []).length || (node.roles || []).some((role) => !VALID_ROLES.has(role))) {
      add('PLAN_ROLES', `Runtime node ${node?.id || '?'} has missing or invalid role visibility.`);
    }
    if (!(node?.evidence?.sources || []).length) add('PLAN_SOURCE', `Runtime node ${node?.id || '?'} has no source evidence.`);
    if (!(node?.roles || []).includes('overview')) {
      warn('OVERVIEW_GAP', `Runtime node ${node?.id || '?'} is hidden from the Overview preset.`);
    }
  }

  const edgeIds = new Set();
  for (const item of edges) {
    if (!item?.id || edgeIds.has(item.id)) add('PLAN_EDGE_ID', `Duplicate or empty runtime edge id "${item?.id || ''}".`);
    edgeIds.add(item?.id);
    if (!nodeIds.has(item?.from) || !nodeIds.has(item?.to)) add('PLAN_EDGE_ENDPOINT', `Runtime edge ${item?.id || '?'} points outside the graph.`);
    if (!item?.label || GENERIC_LABELS.some((pattern) => pattern.test(item.label))) {
      add('GENERIC_EDGE', `Runtime edge ${item?.id || '?'} needs a concrete action or data label.`);
    }
    if (!(item?.roles || []).length || (item.roles || []).some((role) => !VALID_ROLES.has(role))) {
      add('PLAN_ROLES', `Runtime edge ${item?.id || '?'} has missing or invalid role visibility.`);
    }
  }
  if (hasCycle(nodes, edges)) add('PLAN_CYCLE', 'The runtime flow contains a cycle.');

  const stepIds = new Set();
  const numbers = [];
  for (const step of steps) {
    if (!step?.id || stepIds.has(step.id)) add('PLAN_STEP_ID', `Duplicate or empty build step id "${step?.id || ''}".`);
    stepIds.add(step?.id);
    numbers.push(step?.number);
    if (GENERIC_LABELS.some((pattern) => pattern.test(step?.title || ''))) {
      add('GENERIC_LABEL', `Build step "${step?.title || step?.id}" uses a generic template label.`);
    }
    if (!step?.title || !step?.outcome) add('PLAN_STEP_COPY', `Build step ${step?.id || '?'} needs a concrete title and outcome.`);
    if (!VALID_STATUSES.has(step?.status)) add('PLAN_STATUS', `Build step ${step?.id || '?'} has invalid status ${step?.status || 'missing'}.`);
    if (!(step?.roles || []).length || (step.roles || []).some((role) => !VALID_ROLES.has(role))) {
      add('PLAN_ROLES', `Build step ${step?.id || '?'} has missing or invalid role visibility.`);
    }
    if (!(step?.evidence?.sources || []).length) add('PLAN_SOURCE', `Build step ${step?.id || '?'} has no source evidence.`);
    if (!(step?.runtimeNodeIds || []).length) add('PLAN_STEP_TARGET', `Build step ${step?.id || '?'} is not attached to the runtime flow.`);
    for (const nodeId of step?.runtimeNodeIds || []) {
      if (!nodeIds.has(nodeId)) add('PLAN_STEP_TARGET', `Build step ${step?.id || '?'} points to missing runtime node ${nodeId}.`);
    }
  }
  const expected = [...steps.keys()].map((index) => index + 1);
  if (JSON.stringify([...numbers].sort((a, b) => a - b)) !== JSON.stringify(expected)) {
    add('PLAN_STEP_ORDER', 'Build step numbers must be unique and contiguous from 1.');
  }

  const evidence = allEvidence(plan);
  const planFiles = new Set(evidence.flatMap((item) => (item.files || []).map((file) => file.path)));
  const specFiles = agentSpecFiles(agentSpec);
  for (const filePath of specFiles) {
    if (!planFiles.has(filePath)) add('PLAN_MISSING_FILE', `Section 4 file ${filePath} is missing from the plan.`);
  }
  for (const filePath of planFiles) {
    if (specFiles.size && !agentSpec.includes(filePath)) add('PLAN_INVENTED_FILE', `Plan file ${filePath} is not in the agent spec.`);
  }
  const preserved = agentSpecPreservedFiles(agentSpec);
  for (const record of agentSpecFileRecords(agentSpec)) {
    if (preserved.has(record.path)) {
      add('PRESERVE_CONFLICT', `Section 4 lists ${record.path} as a file to ${record.change} and as a file to leave unchanged. Name the functions or exports to preserve instead.`);
    }
    if (record.change === 'create' && !record.followsText) {
      warn('FOLLOWS_MISSING', `Section 4 creates ${record.path} without naming an existing sibling in a Follows column.`);
    }
  }
  // A brompton-vsf composable keeps helpers in helpers/index.ts. A loose root file passes only with a root-level sibling in Follows.
  for (const record of agentSpecFileRecords(agentSpec)) {
    if (record.change !== 'create' || !LOOSE_COMPOSABLE_FILE.test(record.path)) continue;
    if (record.follows.some((sibling) => LOOSE_COMPOSABLE_FILE.test(sibling))) continue;
    warn(
      'COMPOSABLE_LAYOUT',
      `Section 4 creates ${record.path} at a composable root. Put a helper in helpers/index.ts, or name a root-level sibling in the Follows column.`
    );
  }

  const planTests = new Set(evidence.flatMap((item) => (item.tests || []).map((test) => test.specFile)));
  for (const test of agentSpecTests(agentSpec)) {
    if (!planTests.has(test.specFile)) add('PLAN_MISSING_TEST', `Section 9 test ${test.specFile} is missing from the plan.`);
  }

  const planJson = JSON.stringify(plan || {});
  for (const system of externalSystems(agentSpec)) {
    if (!planJson.includes(system)) add('PLAN_MISSING_SYSTEM', `${system} is named in the agent spec but missing from the plan.`);
  }
  const open = Number(manifest.openPoQuestionsCount || 0) > 0 || Number(manifest.requirementsSummary?.red || 0) > 0;
  const decisions = evidence.flatMap((item) => item.decisions || []);
  if (open && !decisions.some((item) => item.status === 'open')) {
    add('PLAN_OPEN_DECISION', 'An open Product decision is not visible in the plan evidence.');
  }

  const snippets = evidence.flatMap((item) => item.snippets || []);
  const fences = agentSpecCodeFences(agentSpec);
  // Empty snippets stay valid when the spec has no code fence. A present fence needs one exact snippet.
  for (const fence of fences) {
    if (!snippets.some((snippet) => snippetMatchesFence(snippet, fence))) {
      const where = fence.sourceSection ? `Section ${fence.sourceSection}` : 'The agent spec';
      add('SNIPPET_MISSING', `${where} ${fence.language} fence is not projected by an evidence snippet.`);
    }
  }
  for (const snippet of snippets) {
    if (!fences.some((fence) => snippetMatchesFence(snippet, fence))) {
      add('SNIPPET_PROVENANCE', `Snippet ${snippet?.id || '?'} is not an exact excerpt of the agent spec.`);
    }
    if (!['verified', 'proposed'].includes(snippet?.kind)) add('SNIPPET_KIND', `Snippet ${snippet?.id || '?'} has no verified or proposed kind.`);
  }
  if (SENSITIVE.some((pattern) => pattern.test(planJson))) add('PLAN_SENSITIVE', 'The plan contains customer data or a credential.');
  return { errors, warnings };
}
