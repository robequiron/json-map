/** Estado de carga de un nodo del árbol. */
export type JmNodeStatus =
  /** El fichero se ha cargado y analizado. */
  | 'loaded'
  /** No se pudo cargar o no es un JSON válido. */
  | 'error'
  /** El fichero ya está más arriba en la misma rama: no se vuelve a abrir para no entrar en bucle. */
  | 'cycle'
  /** Se ha llegado a la profundidad máxima configurada. */
  | 'max-depth';

/** Referencia a otro fichero encontrada dentro de un JSON. */
export interface JmReference {
  /** Nombre de la propiedad, ya limpio. Ej.: `columns`, o `ohConfig` para `ohConfigprop`. */
  property: string;
  /** Nombre de la propiedad tal cual aparece en el JSON. Ej.: `ohConfigprop`. */
  rawProperty: string;
  /** Fichero al que apunta. Ej.: `config.columns.json`. */
  file: string;
  /** Ruta de la referencia dentro del JSON. Ej.: `config.columns` o `widgets[0].filter`. */
  path: string;
  /** La misma ruta, como lista de claves e índices: `['config', 'columns']`. Sirve para componer el JSON. */
  segments: (string | number)[];
  /** Id de la regla que la ha encontrado. */
  ruleId: string;
  /** True si la regla es de herencia (`merge`): al componer, el contenido se mezcla en el objeto padre. */
  merge?: boolean;
  /** true si la referencia es uno de varios ficheros del mismo valor (regla con `files`). */
  multiple?: boolean;
}

/** Nodo del árbol: un fichero JSON y los ficheros a los que apunta. */
export interface JmNode {
  /** Identificador único dentro del árbol (ruta de propiedades desde la raíz). */
  id: string;
  /** Nombre del fichero. Ej.: `config.columns.json`. */
  file: string;
  /** URL completa desde la que se ha cargado. */
  url: string;
  /** Profundidad en el árbol (la raíz es 0). */
  depth: number;
  /** Referencia del padre que ha llevado a este fichero. La raíz no tiene. */
  reference?: JmReference;
  /** Contenido del JSON. Solo existe si el estado es `loaded`. */
  content?: unknown;
  /** Estado de carga. */
  status: JmNodeStatus;
  /**
   * True si el contenido no se ha descargado de otro fichero, sino que estaba dentro del mismo
   * JSON, en una propiedad de primer nivel con ese nombre. Su `url` lleva `#nombre` al final.
   */
  internal?: boolean;
  /** True en el item raíz `#` de un bosque: no es un fichero, solo agrupa. */
  virtual?: boolean;
  /** True si el fichero no referencia a ninguno ni nadie lo referencia (solo en bosques). */
  isolated?: boolean;
  /** Mensaje de error, si el estado es `error`. */
  error?: string;
  /** Ficheros a los que apunta este JSON, en el orden en que aparecen. */
  children: JmNode[];
}

/** Fichero ya cargado en el que se buscan las referencias internas (uso interno del lector). */
export interface JmDocument {
  /** URL del fichero. */
  url: string;
  /** Contenido del fichero. */
  content: unknown;
}
