/** Un fichero del mapa en el informe. */
export interface JmReportNode {
  /** Nombre del fichero; `contenedor#nombre` si es un bloque interno; `#` para la raíz virtual. */
  id: string;
  /** `fichero` (descargado o leído aparte), `interno` (dentro de otro fichero) o `virtual` (la raíz `#`). */
  tipo: 'fichero' | 'interno' | 'virtual';
  /** De dónde se ha cargado: su URL (los internos acaban en `#nombre`). */
  origen: string;
  /** Estado de carga: `loaded`, `error`, `cycle` o `max-depth`. */
  estado: string;
  /** True si no referencia a ninguno ni nadie lo referencia. */
  aislado: boolean;
}

/** Una referencia de un fichero a otro. */
export interface JmReportEdge {
  /** Fichero que contiene la referencia. */
  desde: string;
  /** Fichero referenciado. */
  hacia: string;
  /** Ruta de la propiedad que hace la referencia, p. ej. `config.column`. */
  campo: string;
  /** `1` si el campo apunta a un solo fichero; `N` si el mismo campo (p. ej. dentro de un array) apunta a varios. */
  cardinalidad: '1' | 'N';
  /** Regla que encontró la referencia. */
  regla: string;
}

/** Informe del mapa: la lista de ficheros y de relaciones entre ellos. */
export interface JmMapReport {
  /** Ficheros, sin repetir, en el orden en que aparecen en el árbol. */
  nodos: JmReportNode[];
  /** Referencias, sin repetir. */
  aristas: JmReportEdge[];
}

/** Opciones de `reportToHtml`. */
export interface JmReportHtmlOptions {
  /** Título del documento. */
  title?: string;
  /** Dibujo del mapa en SVG (de `JsonMapComponent.toSvg()`). Si no se pasa, solo va el informe. */
  svg?: string;
}
