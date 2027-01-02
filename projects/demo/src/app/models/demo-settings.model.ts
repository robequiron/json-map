/** Archivo → Configuración: lo que se recuerda entre sesiones. */
export interface DemoSettings {
  /** Nombre del tema por defecto (de DEMO_THEMES). */
  themeName: string;
  /** Niveles desplegados al cargar: null = todo. */
  expandDepth: number | null;
  /** Mostrar los iconos puestos a los ficheros. */
  showIcons: boolean;
}
