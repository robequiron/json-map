/**
 * Demo de @robequiron/json-map sin Angular.
 *
 * Usa el núcleo real de la librería (JsonTreeBuilder, computeLayout, resolveMapConfig) y pinta
 * el mismo SVG, con las mismas clases CSS, que el componente <jm-json-map>.
 * Se compila con: npm run demo  (ver demo/README.md).
 */
import { JsonTreeBuilder } from '../../projects/json-map/src/lib/core/json-tree-builder';
import { resolveMapConfig, themeToCssVars } from '../../projects/json-map/src/lib/core/map-config';
import { JM_DEFAULT_RULES } from '../../projects/json-map/src/lib/core/reference-finder';
import { computeLayout, initialCollapsed } from '../../projects/json-map/src/lib/core/tree-layout';
import { JmNode } from '../../projects/json-map/src/lib/models/json-node.model';
import { JmMapConfig, JmResolvedMapConfig } from '../../projects/json-map/src/lib/models/map-config.model';
import { JmLayout } from '../../projects/json-map/src/lib/models/map-layout.model';
import { SAMPLE_FILES, SAMPLE_ROOT } from './sample-data';

/** Temas de ejemplo: lo que una app pasaría por el input `config`. */
const THEMES: Record<string, JmMapConfig> = {
  'Por defecto': {},
  Oscuro: {
    theme: {
      background: '#0f172a',
      nodeBackground: '#1e293b',
      nodeBorder: '#475569',
      nodeText: '#e2e8f0',
      rootBackground: '#6366f1',
      rootBorder: '#818cf8',
      selectedBorder: '#facc15',
      errorBackground: '#450a0a',
      errorBorder: '#f87171',
      cycleBackground: '#1e293b',
      cycleBorder: '#64748b',
      lineColor: '#475569',
      labelColor: '#94a3b8',
      toggleBackground: '#0f172a',
    },
  },
  'Verde, nodos grandes': {
    theme: { rootBackground: '#0f766e', rootBorder: '#115e59', selectedBorder: '#0d9488', fontSize: 15, nodeRadius: 18 },
    layout: { nodeHeight: 44, horizontalGap: 140, verticalGap: 22 },
  },
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

// Estado de la demo
let files: Record<string, unknown> = SAMPLE_FILES;
let rootFile = SAMPLE_ROOT;
let tree: JmNode | null = null;
let config: JmResolvedMapConfig = resolveMapConfig();
let themeName = 'Por defecto';
let expandDepth: number | undefined;
let collapsed = new Set<string>();
let selectedId: string | null = null;
let view = { scale: 1, x: 0, y: 0 };
let drag: { sx: number; sy: number; ox: number; oy: number; moved: boolean } | null = null;
let suppressClick = false;

const host = $('map');
const svg = document.createElementNS(SVG_NS, 'svg');
svg.classList.add('jm-canvas');
const world = document.createElementNS(SVG_NS, 'g');
svg.appendChild(world);
host.appendChild(svg);

async function loadTree(): Promise<void> {
  const builder = new JsonTreeBuilder({ baseUrl: '', rules: JM_DEFAULT_RULES }, async (url) => {
    if (!(url in files)) {
      throw new Error(`404: ${url} no existe`);
    }
    return files[url];
  });
  tree = await builder.build(rootFile);
  collapsed = initialCollapsed(tree, expandDepth);
  selectedId = null;
  showDetail(null);
  resetView();
  render();
  $('summary').textContent = summarize(tree);
}

function applyConfig(): void {
  const base = THEMES[themeName];
  config = resolveMapConfig({ ...base, layout: { ...base.layout, initialExpandDepth: expandDepth } });
  for (const [name, value] of Object.entries(themeToCssVars(config.theme))) {
    host.style.setProperty(name, value);
  }
  $('config-code').textContent = 'config = ' + JSON.stringify(base, null, 2);
}

function render(): void {
  world.replaceChildren();
  if (!tree) {
    return;
  }
  const layout: JmLayout = computeLayout(tree, config.layout, collapsed, config.theme.fontSize);

  for (const edge of layout.edges) {
    const g = el('g', { class: `jm-edge jm-edge--${edge.status}` });
    g.appendChild(el('path', { class: 'jm-edge__line', d: edge.path }));
    const label = el('text', { class: 'jm-edge__label', x: edge.labelX, y: edge.labelY, 'text-anchor': 'end' });
    label.textContent = edge.label;
    g.appendChild(label);
    world.appendChild(g);
  }

  for (const item of layout.nodes) {
    const cls = ['jm-node', `jm-node--${item.node.status}`];
    if (item.isRoot) cls.push('jm-node--root');
    if (item.node.id === selectedId) cls.push('jm-node--selected');
    const g = el('g', { class: cls.join(' '), transform: `translate(${item.x} ${item.y})` });
    const title = el('title', {});
    title.textContent = item.tooltip;
    g.appendChild(title);
    g.appendChild(el('rect', { class: 'jm-node__box', width: item.width, height: item.height }));
    const text = el('text', { class: 'jm-node__label', x: item.width / 2, y: item.height / 2 });
    text.textContent = item.label;
    g.appendChild(text);
    g.addEventListener('click', (e) => {
      e.stopPropagation();
      if (suppressClick) return;
      selectedId = item.node.id;
      showDetail(item.node);
      render();
    });

    if (item.hasChildren) {
      const t = el('g', { class: 'jm-toggle', transform: `translate(${item.width} ${item.height / 2})` });
      t.appendChild(el('circle', { class: 'jm-toggle__circle', r: 8 }));
      const sign = el('text', { class: 'jm-toggle__sign' });
      sign.textContent = item.collapsed ? '+' : '−';
      t.appendChild(sign);
      t.addEventListener('click', (e) => {
        e.stopPropagation();
        if (suppressClick) return;
        if (collapsed.has(item.node.id)) collapsed.delete(item.node.id);
        else collapsed.add(item.node.id);
        render();
      });
      g.appendChild(t);
    }
    world.appendChild(g);
  }
  applyView();
}

function el(tag: string, attrs: Record<string, string | number>): SVGElement {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

// Lo que haría la app en (nodeSelect): aquí se muestra el JSON; en la app se abrirá el generador.
function showDetail(node: JmNode | null): void {
  const panel = $('detail');
  if (!node) {
    panel.innerHTML = '<p class="hint">Haz clic en un nodo para ver lo que emite <code>nodeSelect</code>.</p>';
    return;
  }
  const ref = node.reference;
  const rows: [string, string][] = [
    ['Fichero', node.file],
    ['Estado', node.status],
    ['Nivel', String(node.depth)],
  ];
  if (ref) {
    rows.push(['Propiedad', ref.rawProperty === ref.property ? ref.property : `${ref.property} (${ref.rawProperty})`]);
    rows.push(['Ruta en el padre', ref.path]);
    rows.push(['Regla', ref.ruleId]);
  }
  panel.innerHTML = '';
  const dl = document.createElement('dl');
  for (const [k, v] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    dl.append(dt, dd);
  }
  const pre = document.createElement('pre');
  pre.textContent = node.status === 'loaded' ? JSON.stringify(node.content, null, 2) : node.error ?? 'No se ha abierto: ya está más arriba en la misma rama.';
  const h = document.createElement('h3');
  h.textContent = node.status === 'loaded' ? 'content' : 'Detalle';
  panel.append(dl, h, pre);
}

function summarize(root: JmNode): string {
  const count = { loaded: 0, error: 0, cycle: 0, 'max-depth': 0 } as Record<string, number>;
  const walk = (n: JmNode): void => {
    count[n.status]++;
    n.children.forEach(walk);
  };
  walk(root);
  return `${count['loaded']} cargados · ${count['error']} con error · ${count['cycle']} en bucle`;
}

// Zoom y desplazamiento: igual que en el componente.
function applyView(): void {
  world.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.scale})`);
  $('zoom-label').textContent = Math.round(view.scale * 100) + ' %';
}
function resetView(): void {
  view = { scale: 1, x: 0, y: 0 };
  applyView();
}
svg.addEventListener('wheel', (e) => {
  if (!config.zoom.enabled) return;
  e.preventDefault();
  const next = Math.min(config.zoom.max, Math.max(config.zoom.min, view.scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
  const r = svg.getBoundingClientRect();
  const px = e.clientX - r.left;
  const py = e.clientY - r.top;
  view.x = px - (px - view.x) * (next / view.scale);
  view.y = py - (py - view.y) * (next / view.scale);
  view.scale = next;
  applyView();
}, { passive: false });
svg.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  suppressClick = false;
  drag = { sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y, moved: false };
});
window.addEventListener('mousemove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.sx;
  const dy = e.clientY - drag.sy;
  if (!drag.moved && Math.hypot(dx, dy) < 3) return;
  drag.moved = true;
  view.x = drag.ox + dx;
  view.y = drag.oy + dy;
  applyView();
});
window.addEventListener('mouseup', () => {
  suppressClick = !!drag?.moved;
  drag = null;
});

// Controles
const themeSelect = $<HTMLSelectElement>('theme');
for (const name of Object.keys(THEMES)) themeSelect.add(new Option(name, name));
themeSelect.addEventListener('change', () => {
  themeName = themeSelect.value;
  applyConfig();
  render();
});
$<HTMLSelectElement>('depth').addEventListener('change', (e) => {
  const v = (e.target as HTMLSelectElement).value;
  expandDepth = v === '' ? undefined : Number(v);
  applyConfig();
  if (tree) collapsed = initialCollapsed(tree, expandDepth);
  render();
});
$('expand-all').addEventListener('click', () => {
  collapsed.clear();
  render();
});
$('reset-view').addEventListener('click', resetView);

// Cargar una carpeta propia de JSON (no sale de tu navegador).
const rootSelect = $<HTMLSelectElement>('root');
$<HTMLInputElement>('folder').addEventListener('change', async (e) => {
  const list = Array.from((e.target as HTMLInputElement).files ?? []).filter((f) => f.name.endsWith('.json'));
  if (list.length === 0) return;
  const loaded: Record<string, unknown> = {};
  for (const f of list) {
    // Ruta relativa a la carpeta elegida, sin el nombre de la propia carpeta.
    const rel = (f.webkitRelativePath || f.name).split('/').slice(1).join('/') || f.name;
    try {
      loaded[rel] = JSON.parse(await f.text());
    } catch {
      loaded[rel] = undefined;
    }
  }
  files = Object.fromEntries(Object.entries(loaded).filter(([, v]) => v !== undefined));
  fillRoots(Object.keys(files).sort());
  rootFile = rootSelect.value;
  await loadTree();
});
rootSelect.addEventListener('change', async () => {
  rootFile = rootSelect.value;
  await loadTree();
});
$('sample').addEventListener('click', async () => {
  files = SAMPLE_FILES;
  fillRoots(Object.keys(files));
  rootFile = SAMPLE_ROOT;
  rootSelect.value = SAMPLE_ROOT;
  await loadTree();
});
function fillRoots(names: string[]): void {
  rootSelect.replaceChildren(...names.map((n) => new Option(n, n)));
}

fillRoots(Object.keys(SAMPLE_FILES));
applyConfig();
void loadTree();
