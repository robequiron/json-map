"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reportToHtml = exports.buildMapReport = void 0;
/**
 * Informe de un árbol: lista de ficheros (`nodos`) y de referencias entre ellos (`aristas`).
 * Cada fichero sale una sola vez aunque aparezca en varias ramas. Solo recoge las relaciones
 * que están en los datos; no infiere ninguna.
 */
function buildMapReport(root) {
    const nodes = new Map();
    const edges = new Map();
    // Cuántos ficheros distintos salen de cada campo genérico (sin índices de array): >1 → cardinalidad N.
    const fanOut = new Map();
    const walk = (node, parent) => {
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
            fanOut.set(generic, (fanOut.get(generic) ?? new Set()).add(id));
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
exports.buildMapReport = buildMapReport;
/**
 * Id de un fichero en el informe: su nombre, o `contenedor#nombre` si es un bloque interno, para no
 * confundirlo con un fichero suelto que se llame igual.
 */
function reportId(node) {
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
function reportToHtml(report, options = {}) {
    const title = escapeHtml(options.title ?? 'Mapa de JSON');
    const isolated = report.nodos.filter((n) => n.aislado);
    const errors = report.nodos.filter((n) => n.estado !== 'loaded');
    // Las columnas cortas (tipo, estado…) no se parten: las largas (id, origen) se reparten el resto.
    const rows = (cells, short = []) => `<tr>${cells.map((cell, index) => `<td${short.includes(index) ? ' class="short"' : ''}>${escapeHtml(cell)}</td>`).join('')}</tr>`;
    const date = new Date().toLocaleString();
    const header = `<h1>${title}</h1>
  <div class="meta">${escapeHtml(date)} · ${report.nodos.length} ficheros · ${report.aristas.length} relaciones · ${isolated.length} aislados · ${errors.length} con error o bucle</div>`;
    const figure = options.svg ? mapPage(options.svg) : null;
    return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${title}</title>
<style>
  @page { size: A4 landscape; margin: 14mm; }
  ${figure ? figure.pageCss : ''}
  body { font: 11px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #1e293b; margin: 0; }
  h1 { font-size: 18px; margin: 0 0 2px; }
  h2 { font-size: 13px; margin: 18px 0 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
  .meta { color: #64748b; margin-bottom: 10px; }
  .figure { page: mapa; page-break-after: always; }
  .figure h1, .figure .meta { padding: 0 10mm; }
  .figure h1 { padding-top: 8mm; }
  .figure svg { display: block; width: 100%; height: auto; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 3px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  th { background: #f1f5f9; }
  td { font-family: ui-monospace, Menlo, monospace; font-size: 10px; overflow-wrap: anywhere; }
  td.short, th.short { white-space: nowrap; width: 1%; }
  tr { page-break-inside: avoid; }
  .muted { color: #64748b; }
</style>
</head>
<body>
  ${figure ? `<div class="figure">${header}${figure.svg}</div>` : header}
  <h2>Ficheros (nodos)</h2>
  <table>
    <tr><th>id</th><th class="short">tipo</th><th>origen</th><th class="short">estado</th><th class="short">aislado</th></tr>
    ${report.nodos.map((n) => rows([n.id, n.tipo, n.origen, n.estado, n.aislado ? 'sí' : ''], [1, 3, 4])).join('\n    ')}
  </table>
  <h2>Relaciones (aristas)</h2>
  ${report.aristas.length
        ? `<table>
    <tr><th>desde</th><th>hacia</th><th>campo</th><th class="short">cardinalidad</th><th class="short">regla</th></tr>
    ${report.aristas.map((e) => rows([e.desde, e.hacia, e.campo, e.cardinalidad, e.regla], [3, 4])).join('\n    ')}
  </table>`
        : '<p class="muted">Sin relaciones.</p>'}
  <h2>Aislados</h2>
  ${isolated.length ? `<p>${isolated.map((n) => escapeHtml(n.id)).join(', ')}</p>` : '<p class="muted">Ninguno.</p>'}
</body>
</html>`;
}
exports.reportToHtml = reportToHtml;
/**
 * Primera página del tamaño del mapa (no A4), para que el dibujo salga a tamaño real y se pueda
 * ampliar en el visor de PDF sin perder nitidez (es vectorial). Los PDF admiten como mucho unos
 * 5 m por lado (200 pulgadas): si el mapa es mayor, se reduce lo justo, manteniendo la proporción.
 */
function mapPage(svg) {
    const tag = svg.match(/<svg\b[^>]*>/)?.[0] ?? '';
    const width = Number(tag.match(/\swidth="([\d.]+)"/)?.[1]) || 1123;
    const height = Number(tag.match(/\sheight="([\d.]+)"/)?.[1]) || 794;
    const margin = 40;
    const header = 90;
    const scale = Math.min(1, MAX_PAGE_PX / (width + margin), MAX_PAGE_PX / (height + header + margin));
    const pageWidth = Math.max(Math.ceil(width * scale + margin), 600);
    const pageHeight = Math.ceil(height * scale + header + margin);
    return {
        svg: svg.replace(tag, tag.replace(/\s(width|height)="[^"]*"/g, '').replace('<svg', '<svg preserveAspectRatio="xMinYMin meet"')),
        pageCss: `@page mapa { size: ${pageWidth}px ${pageHeight}px; margin: 0; }`,
    };
}
/** Lado máximo de una página PDF en px CSS (200 pulgadas × 96 px, con algo de margen). */
const MAX_PAGE_PX = 19000;
function escapeHtml(text) {
    return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
