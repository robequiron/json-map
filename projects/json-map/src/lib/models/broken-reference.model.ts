/** Un sitio desde el que se nombra un fichero que no se ha podido cargar. */
export interface JmBrokenReferenceUse {
  /** Fichero que lo nombra. */
  file: string;
  /** Propiedad tal cual aparece en el JSON. Ej.: `actionsOhconfProp`. */
  property: string;
  /** Ruta de la referencia dentro de ese JSON. Ej.: `actions[0].config`. */
  path: string;
}

/** Fichero que alguien referencia pero que no se ha podido cargar (no existe o no es JSON válido). */
export interface JmBrokenReference {
  /** Nombre del fichero que falta. */
  file: string;
  /** Mensaje de error del cargador. */
  error?: string;
  /** Todos los sitios que lo nombran, sin repetir. */
  usedBy: JmBrokenReferenceUse[];
  /** Fichero conocido con el nombre más parecido, si se pasaron nombres conocidos. */
  closest?: string;
  /** Parecido con `closest`, de 0 a 1. Un valor alto sugiere una errata, pero hay que confirmarlo. */
  similarity?: number;
}
