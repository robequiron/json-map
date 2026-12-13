import { InjectionToken } from '@angular/core';
import { JmLoaderConfig } from './models/reference-rule.model';

/** Token con la configuración del lector. Se rellena con `JsonMapModule.forRoot(...)`. */
export const JM_LOADER_CONFIG = new InjectionToken<JmLoaderConfig>('JM_LOADER_CONFIG');
