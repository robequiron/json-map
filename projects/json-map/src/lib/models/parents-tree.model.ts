import { JmNode, JmReference } from './json-node.model';

/** Un padre que nombra a un fichero: el item padre y la referencia (propiedad y ruta) con que lo nombra. */
export interface JmParentLink {
  /** Item padre, en el árbol original. */
  parent: JmNode;
  /** Referencia del padre al fichero: su propiedad y su ruta. */
  reference: JmReference;
}
