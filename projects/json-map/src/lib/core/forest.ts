import { JmNode } from '../models/json-node.model';
import { JmDocumentsOptions } from '../models/forest.model';
import { JmLoaderConfig } from '../models/reference-rule.model';
import { JsonTreeBuilder } from './json-tree-builder';

/** Nombre del item raíz virtual que agrupa todos los ficheros. */
export const JM_FOREST_ROOT = '#';

/**
 * Convierte la respuesta del backend en un mapa nombre → contenido.
 *
 * Acepta un array de elementos (por defecto `{ "prop": "nombre.json", "value": { … } }`; los nombres de
 * esas dos propiedades se cambian con `nameKey` y `valueKey`) o un objeto que ya tenga el nombre como clave.
 * Si un elemento no tiene `valueKey`, el elemento entero se toma como contenido.
 */
export function toDocumentMap(input: unknown, options: JmDocumentsOptions = {}): Record<string, unknown> {
  const nameKey = options.nameKey ?? 'prop';
  const valueKey = options.valueKey ?? 'value';
  if (!Array.isArray(input)) {
    return input !== null && typeof input === 'object' ? { ...(input as Record<string, unknown>) } : {};
  }
  const map: Record<string, unknown> = {};
  input.forEach((item, i) => {
    const element = item as Record<string, unknown> | null;
    const name = element && typeof element[nameKey] === 'string' ? (element[nameKey] as string) : null;
    if (!name) {
      console.warn(`[json-map] El elemento ${i} no tiene "${nameKey}" de tipo texto y se ignora.`, item);
      return;
    }
    map[name] = element && valueKey in element ? element[valueKey] : element;
  });
  return map;
}

/**
 * Construye un "bosque": un item raíz virtual `#` del que cuelgan todos los ficheros que ningún otro
 * referencia, cada uno con sus hijos. Los que no tienen referencias ni de entrada ni de salida llevan
 * `isolated: true`. Si un grupo de ficheros solo se referencian entre sí (un bucle sin entrada), su
 * primer fichero también cuelga de `#`, para que no se pierda ninguno.
 */
export async function buildForest(
  documents: Record<string, unknown>,
  config: Omit<JmLoaderConfig, 'baseUrl'> & { baseUrl?: string },
): Promise<JmNode> {
  const builder = new JsonTreeBuilder({ baseUrl: '', ...config }, async (name) => {
    if (!(name in documents)) {
      throw new Error(`No está en los documentos: ${name}`);
    }
    return documents[name];
  });
  const names = Object.keys(documents);
  const trees = await Promise.all(names.map((name) => builder.buildAt(name, `${JM_FOREST_ROOT}/${name}`, 1)));

  // Ficheros referenciados desde otro fichero (no cuentan los bloques internos ni las auto-referencias).
  const referenced = new Set<string>();
  const collect = (node: JmNode): void => {
    for (const child of node.children) {
      if (!child.internal && child.file !== node.file) {
        referenced.add(child.file);
      }
      collect(child);
    }
  };
  trees.forEach(collect);

  const roots = trees.filter((t) => !referenced.has(t.file));
  // Los que quedan fuera (bucles sin entrada) se añaden para no perder ninguno.
  const shown = new Set<string>();
  const mark = (node: JmNode): void => {
    shown.add(node.file);
    node.children.forEach(mark);
  };
  roots.forEach(mark);
  for (const tree of trees) {
    if (!shown.has(tree.file)) {
      roots.push(tree);
      mark(tree);
    }
  }
  for (const root of roots) {
    if (root.children.length === 0 && !referenced.has(root.file)) {
      root.isolated = true;
    }
  }

  return {
    id: JM_FOREST_ROOT,
    file: JM_FOREST_ROOT,
    url: JM_FOREST_ROOT,
    depth: 0,
    status: 'loaded',
    virtual: true,
    content: names,
    children: roots,
  };
}
