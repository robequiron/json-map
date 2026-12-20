import { JmNode, JmReference } from '../models/json-node.model';
import { JmParentLink } from '../models/parents-tree.model';

/**
 * Árbol "al revés" de un fichero: la raíz es el fichero y sus hijos son los ficheros que lo usan (sus
 * padres), y los hijos de estos, quienes los usan a ellos, hasta llegar a los que no usa nadie.
 *
 * Se construye a partir de un árbol ya cargado (`root`, normal o el bosque `#`). Cada item lleva como
 * `reference` la propiedad del padre que nombra al de la izquierda (p. ej. `actionsOhconfProp`), para que
 * las líneas del mapa digan por dónde se enlazan. Un fichero que ya está en la misma rama se marca como
 * `cycle` y no se vuelve a abrir. La raíz virtual `#` no cuenta como padre.
 */
export function buildParentsTree(root: JmNode, file: string): JmNode {
  const parentsByFile = new Map<string, JmParentLink[]>();
  const contentByFile = new Map<string, JmNode>();
  const collect = (node: JmNode): void => {
    if (!node.virtual && !contentByFile.has(node.file)) {
      contentByFile.set(node.file, node);
    }
    for (const child of node.children) {
      if (!node.virtual && child.reference) {
        const links = parentsByFile.get(child.file) ?? [];
        // El mismo padre puede salir varias veces en el árbol: se cuenta una vez por ruta.
        if (!links.some((link) => link.parent.file === node.file && link.reference.path === child.reference?.path)) {
          links.push({ parent: node, reference: child.reference });
        }
        parentsByFile.set(child.file, links);
      }
      collect(child);
    }
  };
  collect(root);

  const build = (fileName: string, id: string, depth: number, reference: JmReference | undefined, branch: string[]): JmNode => {
    const original = contentByFile.get(fileName);
    const base: JmNode = {
      id,
      file: fileName,
      url: original?.url ?? fileName,
      depth,
      reference,
      status: original?.status ?? 'loaded',
      content: original?.content,
      children: [],
    };
    if (branch.includes(fileName)) {
      return { ...base, status: 'cycle' };
    }
    const links = parentsByFile.get(fileName) ?? [];
    base.children = links.map((link) =>
      build(link.parent.file, `${id}<${link.parent.file}@${link.reference.path}`, depth + 1, link.reference, [
        ...branch,
        fileName,
      ]),
    );
    return base;
  };
  return build(file, `parents:${file}`, 0, undefined, []);
}
