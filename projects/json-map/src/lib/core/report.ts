import { JmNode } from '../models/json-node.model';
import { JmMapReport, JmReportEdge, JmReportHtmlOptions, JmReportNode } from '../models/report.model';

/**
 * Informe de un árbol: lista de ficheros (`nodos`) y de referencias entre ellos (`aristas`).
 * Cada fichero sale una sola vez aunque aparezca en varias ramas. Solo recoge las relaciones
 * que están en los datos; no infiere ninguna.
 */
export function buildMapReport(root: JmNode): JmMapReport {
  const nodes = new Map<string, JmReportNode>();
  const edges = new Map<string, JmReportEdge>();
  // Cuántos ficheros distintos salen de cada campo genérico (sin índices de array): >1 → cardinalidad N.
  const fanOut = new Map<string, Set<string>>();

  const walk = (node: JmNode, parent: JmNode | null): void => {
    const id = reportId(node);
    if (!nodes.has(id)) {
      nodes.set(id, {
        id,
        tipo: node.virtual ? 'virtual' : node.internal ? 'interno' : 'fichero',
        origen: node.url,
        estado: node.status,
        aislado: !!node.isolated,
      });
    }
    if (parent && node.reference && !parent.virtual) {
      const campo = node.reference.path;
      const desde = reportId(parent);
      const key = `${desde}|${id}|${campo}`;
      if (!edges.has(key)) {
        edges.set(key, { desde, hacia: id, campo, cardinalidad: '1', regla: node.reference.ruleId });
      }
      const generic = `${desde}|${campo.replace(/\[\d+\]/g, '[]')}`;
      fanOut.set(generic, (fanOut.get(generic) ?? new Set<string>()).add(id));
    }
    node.children.forEach((child) => walk(child, node));
  };
  walk(root, null);

  for (const edge of edges.values()) {
    const generic = `${edge.desde}|${edge.campo.replace(/\[\d+\]/g, '[]')}`;
    if ((fanOut.get(generic)?.size ?? 0) > 1) {
      edge.cardinalidad = 'N';
    }
  }
  return { nodos: [...nodes.values()], aristas: [...edges.values()] };
}

/**
 * Id de un fichero en el informe: su nombre, o `contenedor#nombre` si es un bloque interno, para no
 * confundirlo con un fichero suelto que se llame igual.
 */
function reportId(node: JmNode): string {
  if (!node.internal) {
    return node.file;
  }
  const [container] = node.url.split('#');
  return `${container.split('/').pop()}#${node.file}`;
}

/**
 * Documento HTML listo para imprimir o guardar como PDF: el dibujo del mapa (si se pasa `svg`)
 * y el informe con ficheros, relaciones y aislados.
 */
export function reportToHtml(report: JmMapReport, options: JmReportHtmlOptions = {}): string {
  const title = escapeHtml(options.title ?? 'Mapa de JSON');
  const isolated = report.nodos.filter((n) => n.aislado);
  const errors = report.nodos.filter((n) => n.estado !== 'loaded');
  const rows = (cells: string[]): string => `<tr>${cells.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`;
  const date = new Date().toLocaleString();

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${title}</title>
<style>
  @page { size: A4 landscape; margin: 14mm; }
  body { font: 11px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #1e293b; margin: 0; }
  h1 { font-size: 18px; margin: 0 0 2px; }
  h2 { font-size: 13px; margin: 18px 0 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
  .meta { color: #64748b; margin-bottom: 10px; }
  .figure { page-break-after: always; }
  .figure svg { display: block; width: 100%; height: auto; max-height: 150mm; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 3px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  th { background: #f1f5f9; }
  td { font-family: ui-monospace, Menlo, monospace; font-size: 10px; word-break: break-all; }
  tr { page-break-inside: avoid; }
  .muted { color: #64748b; }
</style>
</head>
<body>
  <h1>${title}</h1>
  <div class="meta">${escapeHtml(date)} · ${report.nodos.length} ficheros · ${report.aristas.length} relaciones · ${isolated.length} aislados · ${errors.length} con error o bucle</div>
  ${options.svg ? `<div class="figure">${fitSvg(options.svg)}</div>` : ''}
  <h2>Ficheros (nodos)</h2>
  <table>
    <tr><th>id</th><th>tipo</th><th>origen</th><th>estado</th><th>aislado</th></tr>
    ${report.nodos.map((n) => rows([n.id, n.tipo, n.origen, n.estado, n.aislado ? 'sí' : ''])).join('\n    ')}
  </table>
  <h2>Relaciones (aristas)</h2>
  ${
    report.aristas.length
      ? `<table>
    <tr><th>desde</th><th>hacia</th><th>campo</th><th>cardinalidad</th><th>regla</th></tr>
    ${report.aristas.map((e) => rows([e.desde, e.hacia, e.campo, e.cardinalidad, e.regla])).join('\n    ')}
  </table>`
      : '<p class="muted">Sin relaciones.</p>'
  }
  <h2>Aislados</h2>
  ${isolated.length ? `<p>${isolated.map((n) => escapeHtml(n.id)).join(', ')}</p>` : '<p class="muted">Ninguno.</p>'}
</body>
</html>`;
}

/** Quita el ancho y alto fijos del SVG para que se ajuste a la página manteniendo la proporción (viewBox). */
function fitSvg(svg: string): string {
  return svg.replace(/<svg\b[^>]*>/, (tag) =>
    tag.replace(/\s(width|height)="[^"]*"/g, '').replace('<svg', '<svg preserveAspectRatio="xMinYMin meet"'),
  );
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}
