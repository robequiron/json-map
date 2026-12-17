import { JmBrokenReference } from '../models/broken-reference.model';
import { JmNode } from '../models/json-node.model';

/**
 * Lista las referencias rotas de un árbol: los ficheros en estado `error` que algún JSON nombra,
 * agrupados por fichero, con quién los usa. Si se pasan los nombres de los ficheros que sí existen
 * (p. ej. los del CSV o de la carpeta), cada una lleva el nombre más parecido, para detectar erratas.
 * Ordenadas de más a menos parecido, y después por nombre.
 */
export function findBrokenReferences(root: JmNode, knownFiles: string[] = []): JmBrokenReference[] {
  const byFile = new Map<string, JmBrokenReference>();
  const walk = (node: JmNode, parent: JmNode | null): void => {
    if (node.status === 'error' && node.reference && parent) {
      const entry = byFile.get(node.file) ?? { file: node.file, error: node.error, usedBy: [] };
      const use = { file: parent.file, property: node.reference.rawProperty, path: node.reference.path };
      if (!entry.usedBy.some((u) => u.file === use.file && u.path === use.path)) {
        entry.usedBy.push(use);
      }
      byFile.set(node.file, entry);
    }
    node.children.forEach((child) => walk(child, node));
  };
  walk(root, null);

  const known = knownFiles.filter((f) => !byFile.has(f));
  const result = [...byFile.values()].map((entry) => {
    let best: { name: string; score: number } | null = null;
    for (const name of known) {
      const score = similarity(entry.file, name);
      if (!best || score > best.score) {
        best = { name, score };
      }
    }
    return best ? { ...entry, closest: best.name, similarity: best.score } : entry;
  });
  return result.sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0) || a.file.localeCompare(b.file));
}

/** Parecido entre dos textos, de 0 a 1: 1 menos la distancia de Levenshtein dividida por el más largo. */
export function similarity(a: string, b: string): number {
  if (a === b) {
    return 1;
  }
  const longest = Math.max(a.length, b.length);
  return longest === 0 ? 1 : 1 - levenshtein(a, b) / longest;
}

/** Número mínimo de letras que hay que añadir, quitar o cambiar para pasar de `a` a `b`. */
function levenshtein(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length];
}
