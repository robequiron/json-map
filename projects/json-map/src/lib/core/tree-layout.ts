import { JmLayoutOptions } from '../models/map-config.model';
import { JmLayout, JmLayoutEdge, JmLayoutNode } from '../models/map-layout.model';
import { JmNode } from '../models/json-node.model';
import { JmNodeIcon } from '../models/node-icon.model';

/** Ancho medio aproximado de un carácter respecto al tamaño de letra. */
const CHAR_WIDTH_RATIO = 0.58;
/** Distancia de la etiqueta de la línea por encima o por debajo de ella. */
const LABEL_OFFSET_ABOVE = 6;
const LABEL_OFFSET_BELOW = 14;
/** Separación entre el icono de un nodo y su texto, en px. */
export const JM_NODE_ICON_GAP = 6;

/**
 * Coloca el árbol de izquierda a derecha, como un mapa mental.
 *
 * - Cada nivel es una columna; su ancho es el del nodo más ancho de ese nivel.
 * - Las hojas se apilan de arriba abajo y cada padre queda centrado respecto a sus hijos.
 * - Los nodos plegados se tratan como hojas.
 *
 * `iconOf` da el icono de cada nodo (ver `compileNodeIcons`), que ocupa sitio delante del texto.
 *
 * No depende de Angular, así que se puede probar y reutilizar por separado.
 */
export function computeLayout(
  root: JmNode,
  options: JmLayoutOptions,
  collapsed: ReadonlySet<string>,
  fontSize: number,
  iconOf: (node: JmNode) => JmNodeIcon | null = () => null,
): JmLayout {
  const nodes: JmLayoutNode[] = [];
  const columnWidths: number[] = [];
  let nextY = options.padding;

  // 1.ª pasada: tamaño de cada nodo y posición vertical.
  const place = (node: JmNode, depth: number): JmLayoutNode => {
    const icon = iconOf(node);
    const { label, width } = measure(node.file, options, fontSize, icon ? fontSize + JM_NODE_ICON_GAP : 0);
    columnWidths[depth] = Math.max(columnWidths[depth] ?? 0, width);

    const isCollapsed = collapsed.has(node.id);
    const visibleChildren = isCollapsed ? [] : node.children;
    const placed: JmLayoutNode = {
      node,
      x: 0,
      y: 0,
      width,
      height: options.nodeHeight,
      label,
      icon,
      tooltip: node.error ? `${node.url}\n${node.error}` : node.url,
      isRoot: depth === 0,
      level: depth,
      hasChildren: node.children.length > 0,
      collapsed: isCollapsed && node.children.length > 0,
    };
    nodes.push(placed);

    if (visibleChildren.length === 0) {
      placed.y = nextY;
      nextY += options.nodeHeight + options.verticalGap;
    } else {
      const children = visibleChildren.map((child) => place(child, depth + 1));
      placed.y = (children[0].y + children[children.length - 1].y) / 2;
    }
    return placed;
  };
  place(root, 0);

  // 2.ª pasada: posición horizontal por columnas.
  const columnX: number[] = [];
  columnWidths.reduce((x, w, i) => {
    columnX[i] = x;
    return x + w + options.horizontalGap;
  }, options.padding);
  for (const n of nodes) {
    n.x = columnX[n.level];
  }

  const width = columnX[columnX.length - 1] + columnWidths[columnWidths.length - 1] + options.padding;
  const height = nextY - options.verticalGap + options.padding;
  return { nodes, edges: buildEdges(nodes), width, height };
}

/**
 * Devuelve la disposición con una rama desplazada: el nodo, los que cuelgan de él y sus líneas. La rama queda
 * dibujada encima de lo demás. Se usa mientras se arrastra un nodo.
 */
export function moveBranch(layout: JmLayout, branch: JmNode, offsetX: number, offsetY: number): JmLayout {
  const branchIds = new Set<string>();
  const collectIds = (node: JmNode): void => {
    branchIds.add(node.id);
    node.children.forEach(collectIds);
  };
  collectIds(branch);
  const isInBranch = (item: JmLayoutNode): boolean => branchIds.has(item.node.id);
  const nodes = [
    ...layout.nodes.filter((item) => !isInBranch(item)),
    ...layout.nodes.filter(isInBranch).map((item) => ({ ...item, x: item.x + offsetX, y: item.y + offsetY })),
  ];
  return { ...layout, nodes, edges: buildEdges(nodes) };
}

/** Líneas del lado derecho de cada padre al lado izquierdo de sus hijos. */
function buildEdges(nodes: JmLayoutNode[]): JmLayoutEdge[] {
  const itemsById = new Map(nodes.map((item) => [item.node.id, item]));
  return nodes
    .filter((parent) => !parent.collapsed)
    .flatMap((parent) =>
      parent.node.children.flatMap((child) => {
        const target = itemsById.get(child.id);
        return target ? [buildEdge(parent, target)] : [];
      }),
    );
}

/** Calcula el ancho del nodo según su texto y su icono (`iconSpace`) y corta el texto con "…" si no cabe. */
function measure(
  text: string,
  options: JmLayoutOptions,
  fontSize: number,
  iconSpace: number,
): { label: string; width: number } {
  const charWidth = fontSize * CHAR_WIDTH_RATIO;
  // El icono añade su ancho al máximo, para que el nombre no se corte más que sin él.
  const maxWidth = options.nodeMaxWidth + iconSpace;
  const natural = text.length * charWidth + iconSpace + options.nodePaddingX * 2;
  if (natural <= maxWidth) {
    return { label: text, width: Math.max(options.nodeMinWidth, Math.ceil(natural)) };
  }
  const maxChars = Math.max(1, Math.floor((options.nodeMaxWidth - options.nodePaddingX * 2) / charWidth) - 1);
  return { label: text.slice(0, maxChars) + '…', width: maxWidth };
}

function buildEdge(parent: JmLayoutNode, child: JmLayoutNode): JmLayoutEdge {
  const x1 = parent.x + parent.width;
  const y1 = parent.y + parent.height / 2;
  const x2 = child.x;
  const y2 = child.y + child.height / 2;
  const mid = (x1 + x2) / 2;
  return {
    id: child.node.id,
    path: `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`,
    label: child.node.reference?.property ?? '',
    labelX: x2 - 8,
    // Si la línea llega desde arriba, la etiqueta va debajo, y al revés, para que no se crucen.
    labelY: y2 > y1 ? y2 + LABEL_OFFSET_BELOW : y2 - LABEL_OFFSET_ABOVE,
    status: child.node.status,
  };
}

/** Ids de los nodos que deben empezar plegados según `initialExpandDepth`. */
export function initialCollapsed(root: JmNode, expandDepth?: number): Set<string> {
  const result = new Set<string>();
  if (expandDepth === undefined) {
    return result;
  }
  const walk = (node: JmNode): void => {
    if (node.depth >= expandDepth && node.children.length > 0) {
      result.add(node.id);
    }
    node.children.forEach(walk);
  };
  walk(root);
  return result;
}
