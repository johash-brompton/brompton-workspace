// Pure interaction and layout model for the adaptive Implementation Blueprint.

export const ROLE_PRESETS = [
  { id: 'overview', label: 'Overview' },
  { id: 'product', label: 'Product' },
  { id: 'developer', label: 'Developer' },
  { id: 'qa', label: 'QA' },
  { id: 'risks', label: 'Risks' },
];

export const RUNTIME_WIDTH = 300;
export const RUNTIME_HEIGHT = 150;
export const STEP_WIDTH = 280;
export const STEP_HEIGHT = 142;

const VALID_STATUSES = new Set(['ready', 'blocked', 'depends_on', 'complete']);
const GENERIC_LABELS = /^(entry|change|files|reuse|boundary|external system|decision|customer data|automated proof|manual check|delivery gate)$/i;

export function structuralProblems(plan) {
  const problems = [];
  if (!plan || typeof plan !== 'object') return ['The implementation plan is missing.'];
  if (plan.version !== 2) problems.push('The implementation plan is not the adaptive version 2 format.');
  const nodes = Array.isArray(plan.runtimeNodes) ? plan.runtimeNodes : [];
  const edges = Array.isArray(plan.runtimeEdges) ? plan.runtimeEdges : [];
  const steps = Array.isArray(plan.buildSteps) ? plan.buildSteps : [];
  if (nodes.length < 2) problems.push('The implementation plan needs at least two runtime steps.');
  if (!steps.length) problems.push('The implementation plan has no numbered build steps.');

  const nodeIds = new Set();
  for (const node of nodes) {
    if (!node?.id || nodeIds.has(node.id)) problems.push(`Duplicate or empty runtime id "${node?.id || ''}".`);
    nodeIds.add(node?.id);
    if (!node?.title || !node?.outcome) problems.push(`Runtime step ${node?.id || '?'} has no concrete title or outcome.`);
    if (GENERIC_LABELS.test(node?.title || '')) problems.push(`Runtime step ${node?.id || '?'} uses a generic label.`);
    if (!VALID_STATUSES.has(node?.status)) problems.push(`Runtime step ${node?.id || '?'} has an unknown status.`);
  }

  const edgeIds = new Set();
  for (const edge of edges) {
    if (!edge?.id || edgeIds.has(edge.id)) problems.push(`Duplicate or empty runtime edge id "${edge?.id || ''}".`);
    edgeIds.add(edge?.id);
    if (!nodeIds.has(edge?.from) || !nodeIds.has(edge?.to)) problems.push(`Runtime edge ${edge?.id || '?'} points outside the flow.`);
    if (!edge?.label) problems.push(`Runtime edge ${edge?.id || '?'} has no concrete label.`);
  }

  const stepIds = new Set();
  for (const step of steps) {
    if (!step?.id || stepIds.has(step.id)) problems.push(`Duplicate or empty build step id "${step?.id || ''}".`);
    stepIds.add(step?.id);
    if (!VALID_STATUSES.has(step?.status)) problems.push(`Build step ${step?.id || '?'} has an unknown status.`);
    if (!(step?.runtimeNodeIds || []).length) problems.push(`Build step ${step?.id || '?'} is not attached to the runtime flow.`);
    for (const id of step?.runtimeNodeIds || []) {
      if (!nodeIds.has(id)) problems.push(`Build step ${step?.id || '?'} points to missing runtime step ${id}.`);
    }
  }
  return problems;
}

function visibleForRole(item, role) {
  return role === 'overview'
    ? (item.roles || []).includes('overview')
    : (item.roles || []).includes(role);
}

export function visiblePlan(plan, role = 'overview') {
  const runtimeNodes = (plan?.runtimeNodes || []).filter((item) => visibleForRole(item, role));
  const runtimeIds = new Set(runtimeNodes.map((item) => item.id));
  const buildSteps = (plan?.buildSteps || []).filter(
    (item) => visibleForRole(item, role) && (item.runtimeNodeIds || []).some((id) => runtimeIds.has(id))
  );
  return {
    ...plan,
    runtimeNodes,
    runtimeEdges: (plan?.runtimeEdges || []).filter(
      (edge) => runtimeIds.has(edge.from) && runtimeIds.has(edge.to) && visibleForRole(edge, role)
    ),
    buildSteps,
  };
}

export function allItems(plan) {
  return [
    ...(plan?.runtimeNodes || []).map((item) => ({ ...item, itemType: 'runtime' })),
    ...(plan?.buildSteps || []).map((item) => ({ ...item, itemType: 'step' })),
  ];
}

export function layoutBlueprint(plan, { role = 'overview', collapsedStepIds = [] } = {}) {
  const view = visiblePlan(plan, role);
  const runtime = [...view.runtimeNodes].sort((a, b) => a.order - b.order);
  const collapsed = new Set(collapsedStepIds);
  const gapX = 92;
  const top = 64;
  const left = 44;
  const stepTop = top + RUNTIME_HEIGHT + 112;
  const stepGapY = 28;
  const positions = {};
  const runtimeIndex = new Map();

  runtime.forEach((node, index) => {
    runtimeIndex.set(node.id, index);
    positions[node.id] = { x: left + index * (RUNTIME_WIDTH + gapX), y: top };
  });

  const stacks = new Map();
  for (const step of [...view.buildSteps].sort((a, b) => a.number - b.number)) {
    if (collapsed.has(step.id)) continue;
    const targetIndexes = (step.runtimeNodeIds || [])
      .map((id) => runtimeIndex.get(id))
      .filter((value) => Number.isInteger(value));
    if (!targetIndexes.length) continue;
    const column = Math.min(...targetIndexes);
    const row = stacks.get(column) || 0;
    positions[step.id] = {
      x: left + column * (RUNTIME_WIDTH + gapX) + (RUNTIME_WIDTH - STEP_WIDTH) / 2,
      y: stepTop + row * (STEP_HEIGHT + stepGapY),
    };
    stacks.set(column, row + 1);
  }

  const maxStack = Math.max(1, ...stacks.values());
  return {
    positions,
    width: Math.max(760, left * 2 + runtime.length * RUNTIME_WIDTH + Math.max(0, runtime.length - 1) * gapX),
    height: stepTop + maxStack * STEP_HEIGHT + Math.max(0, maxStack - 1) * stepGapY + 80,
    view,
  };
}

export function diagramEdges(plan, role = 'overview') {
  const view = visiblePlan(plan, role);
  const runtimeIds = new Set(view.runtimeNodes.map((item) => item.id));
  const edges = view.runtimeEdges.map((edge) => ({ ...edge, edgeType: 'runtime' }));
  for (const step of view.buildSteps) {
    for (const target of step.runtimeNodeIds || []) {
      if (runtimeIds.has(target)) {
        edges.push({
          id: `${target}-${step.id}`,
          from: target,
          to: step.id,
          label: `Build step ${step.number}`,
          edgeType: 'build',
        });
      }
    }
  }
  return edges;
}

export function matchingItemIds(plan, query) {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return [];
  return allItems(plan)
    .filter((item) => JSON.stringify(item).toLowerCase().includes(needle))
    .map((item) => item.id);
}

export function pathItemIds(plan, selectedId, role = 'overview') {
  const ids = new Set(selectedId ? [selectedId] : []);
  for (const edge of diagramEdges(plan, role)) {
    if (edge.from === selectedId) ids.add(edge.to);
    if (edge.to === selectedId) ids.add(edge.from);
  }
  return [...ids];
}

export function sequenceItemIds(plan, role = 'overview') {
  const view = visiblePlan(plan, role);
  return [
    ...[...view.runtimeNodes].sort((a, b) => a.order - b.order).map((item) => item.id),
    ...[...view.buildSteps].sort((a, b) => a.number - b.number).map((item) => item.id),
  ];
}

export function adjacentSequenceId(plan, selectedId, direction, role = 'overview') {
  const ids = sequenceItemIds(plan, role);
  if (!ids.length) return null;
  const current = Math.max(0, ids.indexOf(selectedId));
  const next = direction === 'previous' ? Math.max(0, current - 1) : Math.min(ids.length - 1, current + 1);
  return ids[next];
}

export function sequenceBoundary(plan, selectedId, role = 'overview') {
  const ids = sequenceItemIds(plan, role);
  const current = Math.max(0, ids.indexOf(selectedId));
  return {
    atStart: ids.length === 0 || current <= 0,
    atEnd: ids.length === 0 || current >= ids.length - 1,
  };
}

export function codeProjectionEmptyMessage() {
  return 'No code snippet is projected for this step.';
}

// A plain wheel scroll stays with the page. Control is the gesture that zooms the diagram.
export function wheelZoomsCanvas(event) {
  return Boolean(event && event.ctrlKey);
}

export function moveSelection(items, positions, selectedId, direction) {
  const current = positions[selectedId];
  const visible = items.filter((item) => positions[item.id]);
  if (!current) return visible[0]?.id || null;
  let best = null;
  let bestScore = Infinity;
  for (const item of visible) {
    if (item.id === selectedId) continue;
    const pos = positions[item.id];
    const dx = pos.x - current.x;
    const dy = pos.y - current.y;
    const forward =
      (direction === 'right' && dx > 24) ||
      (direction === 'left' && dx < -24) ||
      (direction === 'down' && dy > 24) ||
      (direction === 'up' && dy < -24);
    if (!forward) continue;
    const score = dx * dx + dy * dy;
    if (score < bestScore) {
      bestScore = score;
      best = item.id;
    }
  }
  return best || selectedId;
}
