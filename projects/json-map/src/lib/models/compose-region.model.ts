/** Tramo del JSON compuesto (`composeNode`) que viene de otro fichero (ver `composeRegions`). */
export interface JmComposeRegion {
  /** Puntero del tramo en el JSON compuesto: `#/actions`, `#/wcList/0/1/config`. */
  pointer: string;
  /** Fichero de donde viene ese tramo. */
  file: string;
  /** Id del nodo de ese fichero en el árbol, para ir a él. */
  nodeId: string;
  /** El tramo es un bloque interno del mismo JSON. */
  internal: boolean;
}
