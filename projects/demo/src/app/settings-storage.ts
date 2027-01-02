import { DemoSettings } from './models/demo-settings.model';

const STORAGE_KEY = 'json-map.settings';

/** Configuración por defecto, la que hay si no se ha guardado ninguna. */
export const DEFAULT_SETTINGS: DemoSettings = { themeName: 'Por defecto', expandDepth: null, showIcons: true };

/** Configuración guardada en este navegador (o en la app de escritorio), o la de por defecto. */
export function loadSettings(): DemoSettings {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<DemoSettings>;
    return {
      themeName: typeof stored.themeName === 'string' ? stored.themeName : DEFAULT_SETTINGS.themeName,
      expandDepth: typeof stored.expandDepth === 'number' ? stored.expandDepth : null,
      showIcons: typeof stored.showIcons === 'boolean' ? stored.showIcons : DEFAULT_SETTINGS.showIcons,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function storeSettings(settings: DemoSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn('[json-map demo] No se ha podido guardar la configuración: durará hasta cerrar.', error);
  }
}
