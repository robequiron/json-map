import { DemoTheme } from './models/demo-theme.model';

/** Temas de ejemplo: lo que una aplicación pasaría por el input `config`. */
export const DEMO_THEMES: DemoTheme[] = [
  { name: 'Por defecto', config: {} },
  {
    name: 'Oscuro',
    dark: true,
    config: {
      theme: {
        background: '#0f172a',
        nodeBackground: '#1e293b',
        nodeBorder: '#475569',
        nodeText: '#e2e8f0',
        rootBackground: '#6366f1',
        rootBorder: '#818cf8',
        selectedBorder: '#facc15',
        errorBackground: '#450a0a',
        errorBorder: '#f87171',
        cycleBackground: '#1e293b',
        cycleBorder: '#64748b',
        lineColor: '#475569',
        labelColor: '#94a3b8',
        toggleBackground: '#0f172a',
        actionBackground: '#1e293b',
        actionBorder: '#475569',
        actionIcon: '#e2e8f0',
        matchBackground: '#422006',
        matchBorder: '#f59e0b',
        internalBackground: '#0c4a6e',
        internalBorder: '#38bdf8',
        internalText: '#e0f2fe',
      },
    },
  },
  {
    name: 'Verde, nodos grandes',
    config: {
      theme: { rootBackground: '#0f766e', rootBorder: '#115e59', selectedBorder: '#0d9488', fontSize: 15, nodeRadius: 18 },
      layout: { nodeHeight: 44, horizontalGap: 140, verticalGap: 22 },
    },
  },
];
