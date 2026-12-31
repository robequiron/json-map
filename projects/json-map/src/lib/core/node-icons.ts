import { JmNode } from '../models/json-node.model';
import { JmIconGlyph, JmNodeIcon } from '../models/node-icon.model';

const glyphs = new Map<string, JmIconGlyph | null>();

/** Prepara la lista de iconos y devuelve una función que da el de cada nodo (el primero que coincide), o null. */
export function compileNodeIcons(icons: readonly JmNodeIcon[]): (node: JmNode) => JmNodeIcon | null {
  const matchers = icons.flatMap((nodeIcon) => {
    if (nodeIcon.file !== undefined) {
      return [{ nodeIcon, matches: (file: string): boolean => file === nodeIcon.file }];
    }
    try {
      const pattern = new RegExp(nodeIcon.filePattern ?? '', 'i');
      return nodeIcon.filePattern ? [{ nodeIcon, matches: (file: string): boolean => pattern.test(file) }] : [];
    } catch {
      console.warn(`[json-map] El filePattern "${nodeIcon.filePattern}" de nodeIcons no es válido y no se usa.`);
      return [];
    }
  });
  return (node) => (node.virtual ? null : matchers.find((matcher) => matcher.matches(node.file))?.nodeIcon ?? null);
}

/**
 * Carácter y fuente de un icono, sacados del CSS de sus clases (`::before`). Con ellos se dibuja como texto del
 * SVG, centrado junto al nombre, y sale también al exportar. Null si las clases no tienen icono.
 */
export function readIconGlyph(classes: string): JmIconGlyph | null {
  const known = glyphs.get(classes);
  if (known !== undefined) {
    return known;
  }
  const probe = document.createElement('i');
  probe.className = classes;
  probe.style.cssText = 'position:absolute;visibility:hidden';
  document.body.appendChild(probe);
  const content = getComputedStyle(probe, '::before').content;
  const { fontFamily } = getComputedStyle(probe);
  probe.remove();
  const text = /^"(.+)"$/.exec(content)?.[1];
  const glyph = text ? { text, fontFamily } : null;
  // Mientras carga la página puede faltar todavía el CSS de los iconos: se vuelve a mirar en el próximo repintado.
  if (glyph || document.readyState === 'complete') {
    glyphs.set(classes, glyph);
  }
  return glyph;
}
