/**
 * Dónde busca el buscador del mapa:
 * - `name`: solo en el nombre del fichero.
 * - `content`: solo dentro del JSON, en los nombres de las propiedades y en sus valores.
 * - `all`: en los dos.
 */
export type JmSearchScope = 'name' | 'content' | 'all';
