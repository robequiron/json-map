import { JmMapConfig } from '@robequiron/json-map';

/** Tema de ejemplo que se puede elegir en la demo. */
export interface DemoTheme {
  /** Nombre que se muestra en el desplegable. */
  name: string;
  /** Lo que se pasa al input `config` del mapa (sin `initialExpandDepth`, que se elige aparte). */
  config: JmMapConfig;
  /** Pone también en oscuro el resto de la aplicación: barra, menús, panel y diálogos. */
  dark?: boolean;
}
