/** Cómo leer la respuesta del backend que trae todos los JSON en un array. */
export interface JmDocumentsOptions {
  /** Propiedad de cada elemento con el nombre del fichero. Por defecto `prop`. */
  nameKey?: string;
  /** Propiedad de cada elemento con el contenido. Por defecto `value`. Si falta, se usa el elemento entero. */
  valueKey?: string;
}
