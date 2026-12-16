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
   * Ej.: `["$1.es.json", "$1.en.json"]` sobre `"ohconfi18n": "ohhda.i18n"` enlaza
   * `ohhda.i18n.es.json` y `ohhda.i18n.en.json`.
   * Al componer, la propiedad pasa a ser un objeto `{ fichero: contenido }` con uno por fichero.
   */
  files?: string[];
}

/** Configuración del lector de JSON. */
export interface JmLoaderConfig {
  /** URL base donde están los JSON. Ej.: `https://servidor/config/` o `assets/config/`. */
  baseUrl: string;
  /** Reglas para reconocer referencias. Se prueban en orden y gana la primera que se cumple. */
  rules: JmReferenceRule[];
  /** Profundidad máxima del árbol, para no cargar sin fin. Por defecto 20. */
  maxDepth?: number;
  /**
   * Cabeceras HTTP que se envían en cada petición de `loadTree`, p. ej. `{ "Authorization": "Bearer …" }`.
   * Si la aplicación ya añade el token con un HttpInterceptor, no hace falta: el servicio usa HttpClient.
   */
  headers?: Record<string, string>;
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
