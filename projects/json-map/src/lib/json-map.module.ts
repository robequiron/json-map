import { CommonModule } from '@angular/common';
import { HttpClientModule } from '@angular/common/http';
import { ModuleWithProviders, NgModule } from '@angular/core';
import { JsonMapComponent } from './components/json-map/json-map.component';
import { JM_DEFAULT_RULES } from './core/reference-finder';
import { JM_LOADER_CONFIG } from './json-map.config';
import { JmLoaderConfig } from './models/reference-rule.model';

/** Módulo de la librería: el componente `<jm-json-map>` y el servicio que carga los JSON. */
@NgModule({
  declarations: [JsonMapComponent],
  imports: [CommonModule, HttpClientModule],
  exports: [JsonMapComponent],
})
export class JsonMapModule {
  /**
   * Opcional: deja una configuración del lector para toda la aplicación, así no hace falta
   * pasarla en cada `loadTree(...)`. Si no se pasan reglas, se usan `JM_DEFAULT_RULES`.
   */
  static forRoot(config: Partial<JmLoaderConfig> & Pick<JmLoaderConfig, 'baseUrl'>): ModuleWithProviders<JsonMapModule> {
    return {
      ngModule: JsonMapModule,
      providers: [{ provide: JM_LOADER_CONFIG, useValue: { rules: JM_DEFAULT_RULES, ...config } }],
    };
  }
}
