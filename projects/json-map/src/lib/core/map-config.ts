import { JmLayoutOptions, JmMapConfig, JmResolvedMapConfig, JmTheme, JmZoomOptions } from '../models/map-config.model';

/** Tema por defecto: claro y neutro, para que encaje con PrimeNG. */
export const JM_DEFAULT_THEME: JmTheme = {
  background: '#f8fafc',
  fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  fontSize: 13,
  nodeBackground: '#ffffff',
  nodeBorder: '#94a3b8',
  nodeText: '#1e293b',
  widthButton: '28px',
  heightButton: '28px',
  nodeRadius: 8,
  borderWidth: 1.5,
  rootBackground: '#3b82f6',
  rootBorder: '#2563eb',
  rootText: '#ffffff',
  selectedBorder: '#f59e0b',
  errorBackground: '#fee2e2',
  errorBorder: '#ef4444',
  cycleBackground: '#f1f5f9',
  cycleBorder: '#94a3b8',
  lineColor: '#94a3b8',
  lineWidth: 1.5,
  labelColor: '#64748b',
  labelFontSize: 11,
  toggleBackground: '#ffffff',
  actionBackground: '#ffffff',
  actionBorder: '#94a3b8',
  actionIcon: '#475569',
  actionHoverBackground: '#3b82f6',
  actionHoverIcon: '#ffffff',
  internalBackground: '#f0f9ff',
  internalBorder: '#38bdf8',
  internalText: '#0c4a6e',
  matchBackground: '#fef3c7',
  matchBorder: '#f59e0b',
};

/** Disposición por defecto. */
export const JM_DEFAULT_LAYOUT: JmLayoutOptions = {
  nodeHeight: 36,
  nodeMinWidth: 80,
  nodeMaxWidth: 240,
  nodePaddingX: 14,
  horizontalGap: 110,
  verticalGap: 16,
  padding: 40,
};

/** Zoom por defecto. */
export const JM_DEFAULT_ZOOM: JmZoomOptions = { enabled: true, min: 0.3, max: 2.5 };

/** Mezcla la configuración recibida con los valores por defecto. */
export function resolveMapConfig(config?: JmMapConfig | null): JmResolvedMapConfig {
  const custom = config?.theme ?? {};
  return {
    theme: {
      ...JM_DEFAULT_THEME,
      // Si se cambia el color principal (rootBackground) y no el del hover de los botones,
      // el hover lo sigue, para que un tema verde no tenga botones azules.
      ...(custom.rootBackground && !custom.actionHoverBackground
        ? { actionHoverBackground: custom.rootBackground }
        : {}),
      ...custom,
    },
    layout: { ...JM_DEFAULT_LAYOUT, ...config?.layout },
    zoom: { ...JM_DEFAULT_ZOOM, ...config?.zoom },
  };
}

/** Convierte el tema en variables CSS: `nodeBackground: '#fff'` → `--jm-node-background: #fff`. */
export function themeToCssVars(theme: JmTheme): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [key, value] of Object.entries(theme)) {
    const name = '--jm-' + key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
    vars[name] = typeof value === 'number' ? `${value}px` : String(value);
  }
  return vars;
}
