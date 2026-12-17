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
      if (!entry.usedBy.some((existingUse) => existingUse.file === use.file && existingUse.path === use.path)) {
        entry.usedBy.push(use);
      }
      byFile.set(node.file, entry);
    }
    node.children.forEach((child) => walk(child, node));
  };
  walk(root, null);

  const known = knownFiles.filter((knownFile) => !byFile.has(knownFile));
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
  return result.sort(
    (first, second) =>
      (second.similarity ?? 0) - (first.similarity ?? 0) || first.file.localeCompare(second.file),
  );
}

/** Parecido entre dos textos, de 0 a 1: 1 menos la distancia de Levenshtein dividida por el más largo. */
export function similarity(text: string, otherText: string): number {
  if (text === otherText) {
    return 1;
  }
  const longest = Math.max(text.length, otherText.length);
  return longest === 0 ? 1 : 1 - levenshtein(text, otherText) / longest;
}

/** Número mínimo de letras que hay que añadir, quitar o cambiar para pasar de `source` a `target`. */
function levenshtein(source: string, target: string): number {
  // previousRow[column]: distancia entre las primeras letras de source ya vistas y las `column` primeras de target.
  let previousRow = Array.from({ length: target.length + 1 }, (_value, column) => column);
  for (let row = 1; row <= source.length; row++) {
    const currentRow = [row];
    for (let column = 1; column <= target.length; column++) {
      const substitutionCost = source[row - 1] === target[column - 1] ? 0 : 1;
      currentRow[column] = Math.min(
        previousRow[column] + 1, // quitar una letra
        currentRow[column - 1] + 1, // añadir una letra
        previousRow[column - 1] + substitutionCost, // cambiar una letra (o nada si coinciden)
      );
    }
    previousRow = currentRow;
  }
  return previousRow[target.length];
}
