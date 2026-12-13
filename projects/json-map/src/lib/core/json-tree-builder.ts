import { JmDocument, JmNode, JmReference } from '../models/json-node.model';
import { JmCompiledRule, JmFetchFn, JmLoaderConfig } from '../models/reference-rule.model';
import { compileRules, findReferences } from './reference-finder';

const DEFAULT_MAX_DEPTH = 20;

/**
 * Construye el árbol de ficheros a partir de un JSON raíz.
 *
 * No depende de Angular: recibe la función de descarga desde fuera, así se puede probar
 * sin servidor y el servicio de Angular solo tiene que pasarle HttpClient.
 * Cada URL se descarga una sola vez aunque aparezca en varias ramas.
 *
 * Referencias internas: si el fichero que contiene la referencia tiene en su primer nivel una
 * propiedad que se llama igual que el fichero referenciado, se usa ese contenido y no se descarga
 * nada. Así se puede tener toda la configuración en un solo JSON. Esos nodos llevan `internal: true`.
 */
export class JsonTreeBuilder {
  private readonly rules: JmCompiledRule[];
  private readonly maxDepth: number;
  private readonly cache = new Map<string, Promise<unknown>>();

  constructor(private readonly config: JmLoaderConfig, private readonly fetchFn: JmFetchFn) {
    this.rules = compileRules(config.rules);
    this.maxDepth = config.maxDepth ?? DEFAULT_MAX_DEPTH;
  }

  /** Carga el fichero raíz y, recursivamente, todos los que referencia. */
  build(rootFile: string): Promise<JmNode> {
    return this.loadNode(rootFile, 0, 'root', undefined, [], null);
  }

  /** Como `build`, pero con el id y la profundidad que se le indiquen (lo usa el bosque, que cuelga de `#`). */
  buildAt(rootFile: string, id: string, depth: number): Promise<JmNode> {
    return this.loadNode(rootFile, depth, id, undefined, [], null);
  }

  /**
   * @param doc fichero que contiene la referencia (su URL y su contenido), donde se buscan
   *   las referencias internas. null para la raíz.
   */
  private async loadNode(
    file: string,
    depth: number,
    id: string,
    reference: JmReference | undefined,
    ancestors: string[],
    doc: JmDocument | null,
  ): Promise<JmNode> {
    const internal = doc !== null && hasOwnKey(doc.content, file);
    const url = internal && doc ? `${doc.url}#${file}` : this.resolveUrl(file);
    const node: JmNode = { id, file, url, depth, reference, status: 'loaded', children: [] };
    if (internal) {
      node.internal = true;
    }

    if (ancestors.includes(url)) {
      return { ...node, status: 'cycle' };
    }
    if (depth > this.maxDepth) {
      return { ...node, status: 'max-depth' };
    }

    let currentDoc: JmDocument;
    if (internal && doc) {
      node.content = (doc.content as Record<string, unknown>)[file];
      currentDoc = doc;
    } else {
      try {
        node.content = await this.fetchOnce(url);
      } catch (e) {
        return { ...node, status: 'error', error: (e as Error).message ?? String(e) };
      }
      currentDoc = { url, content: node.content };
    }

    let refs = findReferences(node.content, this.rules);
    if (!internal) {
      // Las propiedades de primer nivel que son destino de una referencia interna no se recorren
      // aquí: sus referencias saldrán como hijas del nodo interno, no de la raíz del fichero.
      const targets = new Set(refs.map((r) => r.file).filter((f) => hasOwnKey(node.content, f)));
      refs = refs.filter((r) => ![...targets].some((t) => isUnder(r.path, t)));
    }
    node.children = await Promise.all(
      refs.map((ref) => this.loadNode(ref.file, depth + 1, `${id}/${ref.path}`, ref, [...ancestors, url], currentDoc)),
    );
    return node;
  }

  private fetchOnce(url: string): Promise<unknown> {
    let pending = this.cache.get(url);
    if (!pending) {
      pending = this.fetchFn(url);
      this.cache.set(url, pending);
    }
    return pending;
  }

  /** Une la URL base con el nombre del fichero. Si el fichero ya es una URL absoluta, se usa tal cual. */
  private resolveUrl(file: string): string {
    if (/^[a-z]+:\/\//i.test(file) || file.startsWith('/') || !this.config.baseUrl) {
      return file;
    }
    const base = this.config.baseUrl.endsWith('/') ? this.config.baseUrl : `${this.config.baseUrl}/`;
    return base + file;
  }
}

/** True si `value` es un objeto con una propiedad propia llamada `key`. */
function hasOwnKey(value: unknown, key: string): boolean {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && Object.prototype.hasOwnProperty.call(value, key);
}

/** True si la ruta `path` está dentro de la propiedad de primer nivel `key` (que puede llevar puntos). */
function isUnder(path: string, key: string): boolean {
  return path === key || path.startsWith(key + '.') || path.startsWith(key + '[');
}
