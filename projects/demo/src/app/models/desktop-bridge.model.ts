import { JmReferenceRule } from '@robequiron/json-map';

/** Reglas guardadas en la app de escritorio. */
export interface DemoSavedRules {
  /** Reglas tal como se guardaron (se validan antes de usarlas). */
  rules: unknown;
  /** Ruta del fichero en el ordenador, para mostrarla. */
  path: string;
}

/** CSV abierto o guardado desde la app de escritorio. */
export interface DemoCsvFile {
  /** Ruta completa en el ordenador. */
  path: string;
  /** Nombre del fichero, para mostrarlo. */
  name: string;
}

/** CSV leído del disco: su ruta y su texto. */
export interface DemoOpenedCsv extends DemoCsvFile {
  /** Contenido del fichero, tal cual. */
  text: string;
}

/**
 * Lo que expone electron/preload.js en `window.jsonMapDesktop`. Solo existe dentro de la app de
 * escritorio; en el navegador es `undefined` y las reglas editadas solo viven en memoria.
 */
export interface DemoDesktopBridge {
  loadRules(): Promise<DemoSavedRules | null>;
  saveRules(rules: JmReferenceRule[]): Promise<string>;
  resetRules(): Promise<void>;
  openCsv(): Promise<DemoOpenedCsv | null>;
  saveCsv(filePath: string, text: string): Promise<DemoCsvFile>;
  saveCsvAs(suggestedName: string, text: string): Promise<DemoCsvFile | null>;
  openJson(): Promise<DemoOpenedCsv | null>;
  saveJsonAs(suggestedName: string, text: string): Promise<DemoCsvFile | null>;
  setCsvDirty(isDirty: boolean): void;
  setDarkMode(isDark: boolean): void;
}
