import { JmComposeRegion } from '../models/compose-region.model';
import { JmNode } from '../models/json-node.model';

/**
 * Compone el JSON completo de un item: devuelve una copia de su contenido en la que cada referencia
 * se sustituye por el contenido del fichero al que apunta, ya compuesto a su vez (hasta el final).
 *
 * - La clave se mantiene y solo cambia el valor: `"column": "prop:x.json"` pasa a `"column": [ …contenido de x.json… ]`.
 * - Si la regla tiene `merge: true` (herencia, p. ej. `$$extends`), la propiedad desaparece y el contenido
 *   del fichero se mezcla en el objeto que la contenía; lo que ya tenía el objeto prevalece.
 * - Las referencias que no se pudieron resolver (error, bucle o profundidad máxima) se dejan como estaban.
 * - En un fichero con referencias internas, los bloques de primer nivel que ya se han colocado en su
 *   sitio se quitan, para que no salgan dos veces.
 *
 * No modifica el árbol: trabaja sobre copias.
 */
export function composeNode(node: JmNode): unknown {
  if (node.status !== 'loaded') {
    return undefined;
  }
  if (node.virtual) {
    // La raíz # de un bosque: un objeto con cada fichero raíz compuesto.
    return Object.fromEntries(node.children.map((c) => [c.file, composeNode(c)]));
  }
  const result = clone(node.content);
  const merges: { segments: (string | number)[]; value: unknown }[] = [];
  const multiGroups = new Set<unknown>();
  for (const child of node.children) {
    if (child.status !== 'loaded' || !child.reference) {
      continue;
    }
    if (child.reference.merge) {
      // Las herencias se aplican al final, cuando el resto del objeto ya está compuesto.
      merges.push({ segments: child.reference.segments, value: composeNode(child) });
    } else if (child.reference.multiple) {
      // Un valor que apunta a varios ficheros: se sustituye por { fichero: contenido, ... }.
      const current = getAt(result, child.reference.segments);
      const group = isObject(current) && multiGroups.has(current) ? current : {};
      multiGroups.add(group);
      group[child.file] = composeNode(child);
      setAt(result, child.reference.segments, group);
    } else {
      setAt(result, child.reference.segments, composeNode(child));
    }
  }
  for (const { segments, value } of merges) {
    mergeAt(result, segments, value);
  }
  if (!node.internal && isObject(result)) {
    for (const file of usedInternalBlocks(node)) {
      delete result[file];
    }
  }
  return result;
}

/**
 * Tramos del JSON compuesto de `node` que vienen de otro fichero: dónde está cada uno (puntero) y de qué
 * fichero viene. Sirve para señalarlos en el visor (`[regions]` de json-viewer) y poder ir a cada fichero.
 *
 * - `"actions": "prop:x.json"` → tramo `#/actions` de `x.json`; los tramos de x.json van dentro.
 * - Un valor con varios ficheros (`files`) → un tramo por fichero: `#/ohconfi18n/x.es.json`.
 * - Las herencias (`$$extends`) se mezclan en el objeto y no forman un bloque propio: no tienen tramo,
 *   pero los tramos de lo heredado sí salen, en el objeto donde se mezclan.
 */
export function composeRegions(node: JmNode, pointer = '#'): JmComposeRegion[] {
  const regions: JmComposeRegion[] = [];
  if (node.status !== 'loaded') {
    return regions;
  }
  if (node.virtual) {
    for (const child of node.children) {
      const childPointer = `${pointer}/${escapePointer(child.file)}`;
      regions.push(...composeRegions(child, childPointer));
    }
    return regions;
  }
  for (const child of node.children) {
    if (child.status !== 'loaded' || !child.reference) {
      continue;
    }
    const segments = child.reference.segments.map((segment) => escapePointer(String(segment)));
    if (child.reference.merge) {
      regions.push(...composeRegions(child, [pointer, ...segments.slice(0, -1)].join('/')));
      continue;
    }
    const childPointer = [pointer, ...segments, ...(child.reference.multiple ? [escapePointer(child.file)] : [])].join('/');
    regions.push({ pointer: childPointer, file: child.file, nodeId: child.id, internal: !!child.internal });
    regions.push(...composeRegions(child, childPointer));
  }
  return regions;
}

function escapePointer(segment: string): string {
  return segment.replace(/~/g, '~0').replace(/\//g, '~1');
}

/** Bloques internos del mismo fichero que se han colocado en algún sitio (a cualquier profundidad). */
function usedInternalBlocks(node: JmNode, found = new Set<string>()): Set<string> {
  for (const child of node.children) {
    // Un hijo externo es otro fichero: sus bloques internos son suyos, no de este.
    if (child.internal && child.status === 'loaded') {
      found.add(child.file);
      usedInternalBlocks(child, found);
    }
  }
  return found;
}

function setAt(target: unknown, segments: (string | number)[], value: unknown): void {
  let current = target;
  for (let i = 0; i < segments.length - 1; i++) {
    if (current === null || typeof current !== 'object') {
      return;
    }
    current = (current as Record<string | number, unknown>)[segments[i]];
  }
  if (current !== null && typeof current === 'object' && segments.length > 0) {
    (current as Record<string | number, unknown>)[segments[segments.length - 1]] = value;
  }
}

/**
 * Quita la propiedad de herencia y mezcla `inherited` en el objeto que la contenía.
 * Lo heredado va primero y lo propio del objeto prevalece (mezcla profunda en objetos).
 */
function mergeAt(target: unknown, segments: (string | number)[], inherited: unknown): void {
  const parentPath = segments.slice(0, -1);
  const key = segments[segments.length - 1];
  const parent = parentPath.length ? getAt(target, parentPath) : target;
  if (!isObject(parent) || !isObject(inherited)) {
    // No es un objeto que se pueda mezclar: se deja como una sustitución normal.
    setAt(target, segments, inherited);
    return;
  }
  delete parent[key as string];
  const merged = deepMerge(inherited, parent);
  for (const k of Object.keys(parent)) {
    delete parent[k];
  }
  Object.assign(parent, merged);
}

function deepMerge(base: Record<string, unknown>, own: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(own)) {
    const b = result[k];
    result[k] = isObject(b) && isObject(v) ? deepMerge(b, v) : v;
  }
  return result;
}

function getAt(target: unknown, segments: (string | number)[]): unknown {
  let current = target;
  for (const s of segments) {
    if (current === null || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string | number, unknown>)[s];
  }
  return current;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function clone<T>(value: T): T {
  return value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);
}
