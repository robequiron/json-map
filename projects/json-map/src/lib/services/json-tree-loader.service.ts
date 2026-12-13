import { HttpClient } from '@angular/common/http';
import { Inject, Injectable, Optional } from '@angular/core';
import { Observable, defer, firstValueFrom } from 'rxjs';
import { JsonTreeBuilder } from '../core/json-tree-builder';
import { JM_DEFAULT_RULES } from '../core/reference-finder';
import { JM_LOADER_CONFIG } from '../json-map.config';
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
   * @param config `baseUrl`, `rules` y `maxDepth` para esta llamada.
   */
  loadTree(rootFile: string, config?: Partial<JmLoaderConfig>): Observable<JmNode> {
    const merged = { rules: JM_DEFAULT_RULES, ...this.defaultConfig, ...config } as JmLoaderConfig;
    if (merged.baseUrl === undefined) {
      throw new Error('json-map: falta baseUrl. Pásalo en loadTree(fichero, { baseUrl }) o en JsonMapModule.forRoot(...).');
    }
    const builder = new JsonTreeBuilder(merged, (url) => firstValueFrom(this.http.get<unknown>(url)));
    return defer(() => builder.build(rootFile));
  }
}
