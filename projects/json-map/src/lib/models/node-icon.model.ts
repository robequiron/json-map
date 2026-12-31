/**
 * Icono que sale delante del nombre de los nodos de un fichero. Se pasan al componente por el input `nodeIcons`,
 * en orden: a cada nodo se le pone el primero que coincide con su nombre.
 */
export interface JmNodeIcon {
  /** Nombre exacto del fichero. Ej.: `widget.config.json`. */
  file?: string;
  /** Sin `file`, expresión regular que tiene que cumplir el nombre, sin distinguir mayúsculas. Ej.: `\\.filter\\.json$`. */
  filePattern?: string;
  /**
   * Clases CSS de un icono de fuente, por ejemplo de PrimeIcons: `pi pi-filter`.
   * La aplicación tiene que cargar esa fuente.
   */
  icon: string;
  /** Color CSS del icono. Sin él, el del texto del nodo. */
  color?: string;
}

/** Carácter y fuente con los que se dibuja un icono dentro del SVG (uso interno). */
export interface JmIconGlyph {
  /** Carácter del icono en su fuente. */
  text: string;
  /** Fuente. Ej.: `primeicons`. */
  fontFamily: string;
}
