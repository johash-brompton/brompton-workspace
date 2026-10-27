// Browser entry for the read-only adaptive Implementation Blueprint.

import { ClassicPreset, NodeEditor } from 'rete';
import { AreaExtensions, AreaPlugin, Zoom } from 'rete-area-plugin';
import { MinimapPlugin } from 'rete-minimap-plugin';
import { LitPlugin, Presets } from '@retejs/lit-plugin';
import { html } from 'lit';
import {
  RUNTIME_HEIGHT,
  RUNTIME_WIDTH,
  STEP_HEIGHT,
  STEP_WIDTH,
  allItems,
  diagramEdges,
  layoutBlueprint,
  pathItemIds,
  wheelZoomsCanvas,
} from '../public/blueprint-model.js';

const STATUS_LABELS = {
  ready: 'Ready',
  blocked: 'Blocked',
  depends_on: 'Depends on',
  complete: 'Complete',
};

function card(item) {
  const classes = [
    item.itemType === 'step' ? 'is-build-step' : 'is-runtime-step',
    item.selected ? 'is-selected' : '',
    item.onPath ? 'is-on-path' : '',
    item.matched ? 'is-match' : '',
    `status-${item.status}`,
  ].filter(Boolean).join(' ');
  const kicker = item.itemType === 'step' ? `Build step ${item.number}` : `Runtime ${item.order}`;
  const width = item.itemType === 'step' ? STEP_WIDTH : RUNTIME_WIDTH;
  const height = item.itemType === 'step' ? STEP_HEIGHT : RUNTIME_HEIGHT;
  return html`
    <article class="bp-node ${classes}" data-node-id="${item.id}" style="width:${width}px;height:${height}px">
      <header class="bp-node-header">
        <p class="bp-kicker">${kicker}</p>
        <span class="bp-status" data-status="${item.status}">${STATUS_LABELS[item.status] || item.status}</span>
      </header>
      <h3>${item.title}</h3>
      <p>${item.outcome}</p>
    </article>
  `;
}

function installCtrlWheelZoom(area) {
  const zoom = new Zoom(0.1);
  const zoomFromWheel = zoom.wheel;
  zoom.wheel = (event) => {
    if (!wheelZoomsCanvas(event)) return;
    zoomFromWheel(event);
  };
  area.area.setZoomHandler(zoom);
}

function dimensions(item) {
  return item.itemType === 'step'
    ? { width: STEP_WIDTH, height: STEP_HEIGHT }
    : { width: RUNTIME_WIDTH, height: RUNTIME_HEIGHT };
}

function escapeMarkup(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function edgePath(from, to, fromItem, toItem) {
  const fromSize = dimensions(fromItem);
  const toSize = dimensions(toItem);
  const buildEdge = toItem.itemType === 'step';
  const x1 = buildEdge ? from.x + fromSize.width / 2 : from.x + fromSize.width;
  const y1 = buildEdge ? from.y + fromSize.height : from.y + fromSize.height / 2;
  const x2 = buildEdge ? to.x + toSize.width / 2 : to.x;
  const y2 = buildEdge ? to.y : to.y + toSize.height / 2;
  if (buildEdge) {
    const midY = (y1 + y2) / 2;
    return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
  }
  const midX = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
}

export async function mountBlueprint(container, plan, hooks = {}) {
  const role = hooks.role || 'overview';
  const hiddenStepIds = hooks.hiddenStepIds || [];
  const layout = layoutBlueprint(plan, { role, collapsedStepIds: hiddenStepIds });
  const visibleItems = allItems(layout.view).filter((item) => layout.positions[item.id]);
  const itemById = new Map(visibleItems.map((item) => [item.id, item]));
  const stage = document.createElement('div');
  stage.className = 'bp-rete';
  stage.tabIndex = 0;
  stage.setAttribute('role', 'application');
  stage.setAttribute('aria-label', 'Adaptive implementation blueprint');
  container.replaceChildren(stage);

  const editor = new NodeEditor();
  const area = new AreaPlugin(stage);
  installCtrlWheelZoom(area);
  const render = new LitPlugin();
  render.addPreset(
    Presets.classic.setup({
      customize: {
        node(data) {
          return () => card(data.payload);
        },
      },
    })
  );
  render.addPreset(Presets.minimap.setup({ size: 148 }));
  const minimap = new MinimapPlugin();
  editor.use(area);
  area.use(render);
  area.use(minimap);

  for (const item of visibleItems) {
    const node = new ClassicPreset.Node(item.title);
    node.id = item.id;
    node.width = dimensions(item).width;
    node.height = dimensions(item).height;
    Object.assign(node, item);
    await editor.addNode(node);
  }

  const holder = area.area.content.holder;
  const underlay = document.createElement('div');
  underlay.className = 'bp-underlay';
  const bands = document.createElement('div');
  bands.className = 'bp-bands';
  bands.innerHTML = `
    <div class="bp-band bp-runtime-band"><span>How the finished change runs</span></div>
    <div class="bp-band bp-build-band"><span>How we will build it</span></div>`;
  const edgeSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  edgeSvg.classList.add('bp-edges');
  underlay.append(bands, edgeSvg);
  holder.prepend(underlay);

  let positioning = false;
  let selectedId = hooks.selectedId && itemById.has(hooks.selectedId)
    ? hooks.selectedId
    : visibleItems[0]?.id || null;
  area.addPipe((context) => {
    if (!context || typeof context !== 'object' || !('type' in context)) return context;
    if (context.type === 'nodetranslate' && !positioning) return undefined;
    if (context.type === 'nodepicked') {
      selectedId = context.data.id;
      paint();
      hooks.onSelect?.(selectedId);
    }
    return context;
  });

  function paint() {
    const path = new Set(pathItemIds(plan, selectedId, role));
    const matches = new Set(hooks.highlightIds || []);
    for (const node of editor.getNodes()) {
      node.selected = node.id === selectedId;
      node.onPath = path.has(node.id);
      node.matched = matches.has(node.id);
      void area.update('node', node.id);
    }
    const positions = {};
    for (const node of editor.getNodes()) {
      const view = area.nodeViews.get(node.id);
      if (view) positions[node.id] = view.position;
    }
    const edgeMarkup = [];
    const labelMarkup = [];
    for (const edge of diagramEdges(plan, role)) {
      if (!positions[edge.from] || !positions[edge.to]) continue;
      const fromItem = itemById.get(edge.from);
      const toItem = itemById.get(edge.to);
      const active = edge.from === selectedId || edge.to === selectedId;
      const className = `bp-edge edge-${edge.edgeType}${active ? ' is-active' : ''}`;
      edgeMarkup.push(`<path d="${edgePath(positions[edge.from], positions[edge.to], fromItem, toItem)}" class="${className}"></path>`);
      const fromSize = dimensions(fromItem);
      const toSize = dimensions(toItem);
      const build = edge.edgeType === 'build';
      const x = build
        ? (positions[edge.from].x + fromSize.width / 2 + positions[edge.to].x + toSize.width / 2) / 2
        : (positions[edge.from].x + fromSize.width + positions[edge.to].x) / 2;
      const y = build
        ? (positions[edge.from].y + fromSize.height + positions[edge.to].y) / 2
        : Math.min(positions[edge.from].y, positions[edge.to].y) + fromSize.height / 2 - 10;
      labelMarkup.push(`<text x="${x}" y="${y}" class="bp-edge-label">${escapeMarkup(edge.label)}</text>`);
    }
    edgeSvg.setAttribute('width', String(layout.width));
    edgeSvg.setAttribute('height', String(layout.height));
    edgeSvg.innerHTML = `${edgeMarkup.join('')}${labelMarkup.join('')}`;
  }

  positioning = true;
  for (const [id, position] of Object.entries(layout.positions)) {
    if (itemById.has(id)) await area.translate(id, position);
  }
  positioning = false;
  AreaExtensions.simpleNodesOrder(area);
  await area.area.zoom(0.72);
  await area.area.translate(20, 20);
  paint();

  stage.addEventListener('keydown', (event) => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    hooks.onKey?.(event.key.replace('Arrow', '').toLowerCase(), selectedId, layout);
  });

  return {
    setSelected(id) {
      if (!itemById.has(id)) return;
      selectedId = id;
      paint();
    },
    focus() {
      stage.focus();
    },
    async fit() {
      await AreaExtensions.zoomAt(area, editor.getNodes(), { scale: 0.88 });
      paint();
    },
    destroy() {
      area.destroy();
      stage.remove();
    },
  };
}
