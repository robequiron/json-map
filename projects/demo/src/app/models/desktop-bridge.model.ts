import { JmReferenceRule } from '@robequiron/json-map';

/** Reglas guardadas en la app de escritorio. */
export interface DemoSavedRules {
  /** Reglas tal como se guardaron (se validan antes de usarlas). */
  rules: unknown;
  /** Ruta del fichero en el ordenador, para mostrarla. */
  path: string;
}

/**
 * Lo que expone electron/preload.js en `window.jsonMapDesktop`. Solo existe dentro de la app de
 * escritorio; en el navegador es `undefined` y las reglas editadas solo viven en memoria.
 */
export interface DemoDesktopBridge {
  loadRules(): Promise<DemoSavedRules | null>;
  saveRules(rules: JmReferenceRule[]): Promise<string>;
  resetRules(): Promise<void>;
}
