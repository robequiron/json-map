/**
 * Regla que indica cómo reconocer, dentro de un JSON, una referencia a otro fichero JSON.
 *
 * Los patrones son expresiones regulares escritas como texto, para que la configuración se pueda
 * escribir como un JSON normal. Una regla se cumple cuando se cumplen todos los patrones que tenga
 * (si no tiene `keyPattern`, vale cualquier nombre de propiedad).
 */
export interface JmReferenceRule {
  /** Identificador de la regla. Sirve para saber qué regla encontró cada referencia. */
  id: string;
  /**
   * Patrón que debe cumplir el nombre de la propiedad.
   * Si tiene un grupo de captura, ese grupo se usa como nombre limpio de la propiedad.
   * Ej.: `"^(.+)prop$"` sobre `ohConfigprop` da la propiedad `ohConfig`.
   */
  keyPattern?: string;
  /**
   * Patrón que debe cumplir el valor (solo se comprueban valores de tipo texto).
   * Si tiene un grupo de captura, ese grupo es el nombre del fichero; si no, el valor entero.
   * Ej.: `"^prop:(.+)$"` sobre `prop:config.columns.json` da `config.columns.json`.
   */
  valuePattern: string;
  /** Si es true, los patrones no distinguen mayúsculas de minúsculas. */
  ignoreCase?: boolean;
  /**
   * Cómo se compone con `composeNode`. Por defecto (false) el valor de la propiedad se sustituye por el
   * contenido del fichero. Con true es herencia (p. ej. `$$extends`): la propiedad desaparece y las
   * propiedades del fichero se mezclan en el objeto que la contiene; las del objeto prevalecen.
   */
  merge?: boolean;
  /**
   * Para un valor que apunta a VARIOS ficheros. Cada texto es una plantilla del nombre de un fichero:
   * `$1` es el fichero capturado por `valuePattern` (o el valor entero) y `$0` el valor completo.
   * Ej.: `["$1.es.json", "$1.en.json"]` sobre `"ohconfi18n": "app.i18n"` enlaza
   * `app.i18n.es.json` y `app.i18n.en.json`.
   * Al componer, la propiedad pasa a ser un objeto `{ fichero: contenido }` con uno por fichero.
   */
  files?: string[];
  /**
   * Regla de renombrado (herramienta "Renombrar propiedades"), no de enlace: las propiedades cuyo nombre
   * cumple `keyPattern` y cuyo valor cumple `valuePattern` pasan a llamarse así. El valor no cambia (salvo con `valueTo`).
   * Admite `$1`, `$2`… de los grupos de `keyPattern`. Las reglas con `renameTo` no enlazan ficheros
   * (`compileRules` las deja fuera); se aplican con `renameKeys`.
   * Ej.: `keyPattern: "^(actions|filters)OhconfProp$"`, `valuePattern: "^prop:"`, `renameTo: "$1"` convierte
   * `"actionsOhconfProp": "prop:acciones.json"` en `"actions": "prop:acciones.json"`.
   */
  renameTo?: string;
  /**
   * Solo en reglas de renombrado: valor nuevo de la propiedad, con `$1`, `$2`… de los grupos de
   * `valuePattern` (y `$0`, el valor entero). Sin él, el valor no cambia.
   * Ej.: `valuePattern: "^(?:prop:\\s*)?(.+\\.json)$"`, `valueTo: "prop:$1"` convierte `"x.json"` en `"prop:x.json"`.
   */
  valueTo?: string;
}

/** Configuración del lector de JSON. */
export interface JmLoaderConfig {
  /** URL base donde están los JSON. Ej.: `https://servidor/config/` o `assets/config/`. */
  baseUrl: string;
  /** Reglas para reconocer referencias. Se prueban en orden y gana la primera que se cumple. */
  rules: JmReferenceRule[];
  /** Profundidad máxima del árbol, para no cargar sin fin. Por defecto 20. */
  maxDepth?: number;
}

/** Función que descarga un fichero y devuelve su contenido ya convertido desde JSON. */
export type JmFetchFn = (url: string) => Promise<unknown>;

/** Regla con los patrones ya convertidos a RegExp (uso interno del lector). */
export interface JmCompiledRule {
  /** Id de la regla original. */
  id: string;
  /** Patrón del nombre de la propiedad, si la regla lo tiene. */
  key?: RegExp;
  /** Patrón del valor. */
  value: RegExp;
  /** Copia de `merge` de la regla original. */
  merge?: boolean;
  /** Copia de `files` de la regla original. */
  files?: string[];
}
