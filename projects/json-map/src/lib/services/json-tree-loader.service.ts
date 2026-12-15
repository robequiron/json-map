import { HttpClient } from '@angular/common/http';
import { Inject, Injectable, Optional } from '@angular/core';
import { Observable, defer, firstValueFrom } from 'rxjs';
import { buildForest, toDocumentMap } from '../core/forest';
import { JsonTreeBuilder } from '../core/json-tree-builder';
import { JM_DEFAULT_RULES } from '../core/reference-finder';
import { JM_LOADER_CONFIG } from '../json-map.config';
import { JmDocumentsOptions } from '../models/forest.model';
import { JmNode } from '../models/json-node.model';
import { JmLoaderConfig } from '../models/reference-rule.model';

/**
 * Carga un JSON raíz y todos los ficheros que referencia, y devuelve el árbol.
 *
 * La configuración se pasa en cada llamada; si se ha usado `JsonMapModule.forRoot(...)`, se mezcla con esa.
 * Sin reglas, se usan `JM_DEFAULT_RULES`.
 */
@Injectable({ providedIn: 'root' })
export class JsonTreeLoaderService {
  constructor(
    private readonly http: HttpClient,
    @Optional() @Inject(JM_LOADER_CONFIG) private readonly defaultConfig: JmLoaderConfig | null,
  ) {}

  /**
   * Devuelve el árbol que empieza en `rootFile`.
   * @param rootFile fichero raíz, relativo a `baseUrl` o URL absoluta.
   * @param config `baseUrl`, `rules`, `maxDepth` y `headers` (p. ej. el token) para esta llamada.
   */
  loadTree(rootFile: string, config?: Partial<JmLoaderConfig>): Observable<JmNode> {
    const merged = { rules: JM_DEFAULT_RULES, ...this.defaultConfig, ...config } as JmLoaderConfig;
    if (merged.baseUrl === undefined) {
      throw new Error('json-map: falta baseUrl. Pásalo en loadTree(fichero, { baseUrl }) o en JsonMapModule.forRoot(...).');
    }
    const builder = new JsonTreeBuilder(merged, (url) =>
      firstValueFrom(this.http.get<unknown>(url, { headers: merged.headers })),
    );
    return defer(() => builder.build(rootFile));
  }

  /**
   * Monta el bosque con raíz `#` a partir de la respuesta del backend que trae todos los JSON en un array
   * (`[{ "prop": "nombre.json", "value": { … } }, …]`) o de un objeto nombre → contenido. No descarga nada.
   * @param documents la respuesta del backend.
   * @param options `rules`, `maxDepth`, y `nameKey` / `valueKey` si el backend usa otros nombres.
   */
  loadForest(documents: unknown, options?: Partial<JmLoaderConfig> & JmDocumentsOptions): Observable<JmNode> {
    const rules = options?.rules ?? this.defaultConfig?.rules ?? JM_DEFAULT_RULES;
    const maxDepth = options?.maxDepth ?? this.defaultConfig?.maxDepth;
    const map = toDocumentMap(documents, options);
    return defer(() => buildForest(map, { rules, maxDepth }));
  }
}
