/** Fichero JSON creado en la app (Herramientas → Nuevo fichero…) que aún no está en el CSV. */
export interface DemoNewCsvFile {
  /** Nombre del fichero (COD_PROP). Ej.: `app.widget.nuevo.config.json`. */
  name: string;
  /** Descripción (DESC_PROP, entre <descProp> y </descProp>). */
  description: string;
  /** Módulo (MODULE_CODE). Ej.: `APP`. */
  module: string;
  /** Sección (SECTION_CODE). Ej.: `GENERAL`. */
  section: string;
}

/** Módulo y sección que se proponen para un fichero nuevo: los más usados en el CSV abierto. */
export interface DemoCsvDefaults {
  module: string;
  section: string;
  /** True si salen de las filas del CSV; false si el CSV no tiene filas property y son los de reserva. */
  detected: boolean;
}

/** Bloque que se va a sacar a un fichero nuevo con la acción "Sacar a fichero nuevo" del visor. */
export interface DemoExtractTarget {
  /** Fichero padre, donde está el bloque. */
  file: string;
  /** Puntero del bloque en el padre: `#/extraInputComponent`. */
  pointer: string;
  /** Nombre de la propiedad (null si es un elemento de un array). */
  key: string | null;
  /** Contenido del bloque, que pasa al fichero nuevo. */
  value: unknown;
  /** El padre es un bloque interno del JSON abierto (Abrir JSON…), no un fichero. */
  internal?: boolean;
}

/** Estado de los ficheros antes de un cambio, para Deshacer. */
export interface DemoUndoStep {
  /** Qué se hizo (para el menú y el aviso): "Editar widget.config.json", "Sacar bloque a …". */
  label: string;
  /** Contenido de todos los ficheros antes del cambio. */
  folderContents: Record<string, unknown>;
  /** Cambios sin guardar antes del cambio. */
  csvChanges: Record<string, unknown>;
  /** Ficheros nuevos sin guardar antes del cambio. */
  csvNewFiles: DemoNewCsvFile[];
  /** Ficheros que se iban a quitar del CSV antes del cambio. */
  csvDeletedFiles: string[];
}

/** Cuántas veces se usa un fichero (panel derecho → Repeticiones). */
export interface DemoFileUsage {
  /** Veces que sale en el mapa completo como hijo de otro (un mismo padre puede salir varias veces). */
  appearances: number;
  /** Sitios distintos que lo nombran: cada fichero padre + ruta cuenta una vez. */
  places: number;
}

/** Último cálculo de si el JSON abierto (Abrir JSON…) tiene cambios sin guardar. */
export interface DemoJsonDocDirty {
  /** Contenido con el que se calculó. */
  content: unknown;
  /** Texto guardado con el que se comparó. */
  savedText: string;
  /** Si había cambios. */
  dirty: boolean;
}

/** Esquema del CSV del servidor (fila schema del bloque TYPE_SCHEMA). */
export interface DemoCsvSchema {
  /** COD_SCHEMA. Ej.: `RTEP.ALERT.DETAIL.EXTRA_COLUMNS_SCHEMA`. */
  code: string;
  /** DESC_SCHEMA (lo que hay entre <descSchema> y </descSchema>). */
  description: string;
  /** El JSON Schema (VALUE_SCHEMA). */
  schema: unknown;
}

/** Un error de validación de un fichero contra su esquema. */
export interface DemoSchemaIssue {
  /** Fichero que no cumple. */
  file: string;
  /** COD_SCHEMA del esquema. */
  schema: string;
  /** Puntero del valor con el error, como en json-viewer: `#/0/path`. */
  pointer: string;
  /** Qué falla. Ej.: `falta "path"`. */
  message: string;
}

/** Error de `validateAgainstSchema`: dónde está y qué falla. */
export interface DemoSchemaError {
  /** Puntero del valor: `#/0/path`. */
  pointer: string;
  /** Qué falla. */
  message: string;
}
