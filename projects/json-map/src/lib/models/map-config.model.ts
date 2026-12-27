/**
 * Tema de estilos del mapa. Cada propiedad se vuelca como variable CSS en el componente:
 * `nodeBackground` → `--jm-node-background`. Los números se convierten a píxeles.
 */
export interface JmTheme {
  /** Fondo del lienzo. */
  background: string;
  /** Fuente de los nodos y etiquetas. */
  fontFamily: string;
  /** Tamaño de letra de los nodos, en px. También se usa para calcular el ancho de cada nodo. */
  fontSize: number;
  /** Fondo de un nodo normal. */
  nodeBackground: string;
  /** Borde de un nodo normal. */
  nodeBorder: string;
  /** Texto de un nodo normal. */
  nodeText: string;
  /** Radio de las esquinas de los nodos, en px. */
  nodeRadius: number;
  /** Grosor del borde de los nodos, en px. */
  borderWidth: number;
  /** Fondo del nodo raíz. */
  rootBackground: string;
  /** Borde del nodo raíz. */
  rootBorder: string;
  /** Texto del nodo raíz. */
  rootText: string;
  /** Borde del nodo seleccionado. */
  selectedBorder: string;
  /** Fondo de un nodo cuyo fichero no se pudo cargar. */
  errorBackground: string;
  /** Borde de un nodo con error. */
  errorBorder: string;
  /** Fondo de un nodo que repite un fichero de su misma rama (bucle). */
  cycleBackground: string;
  /** Borde de un nodo en bucle. Se pinta discontinuo. */
  cycleBorder: string;
  /** Color de las líneas entre nodos. */
  lineColor: string;
  /** Grosor de las líneas, en px. */
  lineWidth: number;
  /** Color de la etiqueta de cada línea (nombre de la propiedad). */
  labelColor: string;
  /** Tamaño de letra de las etiquetas de las líneas, en px. */
  labelFontSize: number;
  /** Fondo del botón para plegar y desplegar hijos. */
  toggleBackground: string;
  /** Fondo de los botones de acción que aparecen encima del nodo. */
  actionBackground: string;
  /** Borde de los botones de acción. */
  actionBorder: string;
  /** Color del icono de los botones de acción. */
  actionIcon: string;
  /** Fondo de un botón de acción al pasar el ratón. */
  actionHoverBackground: string;
  /** Color del icono de un botón de acción al pasar el ratón. */
  actionHoverIcon: string;
  /** Fondo de un item cuyo contenido está dentro del mismo fichero (referencia interna). */
  internalBackground: string;
  /** Borde de un item con referencia interna. */
  internalBorder: string;
  /** Texto de un item con referencia interna (también si es la raíz). */
  internalText: string;
  /** Fondo de un item que coincide con la búsqueda. */
  matchBackground: string;
  /** Borde de un item que coincide con la búsqueda (más grueso en el resultado actual). */
  matchBorder: string;
  /** Ancho de los botones de acción, en px. */
  widthButton: string;  
  /** Alto de los botones de acción, en px. */
  heightButton: string;
}

/** Medidas y comportamiento de la disposición del árbol (de izquierda a derecha). */
export interface JmLayoutOptions {
  /** Alto de cada nodo, en px. */
  nodeHeight: number;
  /** Ancho mínimo de un nodo, en px. */
  nodeMinWidth: number;
  /** Ancho máximo de un nodo, en px. Si el nombre no cabe, se corta con "…". */
  nodeMaxWidth: number;
  /** Espacio a izquierda y derecha del texto dentro del nodo, en px. */
  nodePaddingX: number;
  /** Separación horizontal entre niveles, en px. Ahí va la etiqueta de la línea. */
  horizontalGap: number;
  /** Separación vertical entre nodos hermanos, en px. */
  verticalGap: number;
  /** Margen alrededor del mapa, en px. */
  padding: number;
  /** Niveles que se muestran desplegados al cargar. Sin valor, se despliega todo. */
  initialExpandDepth?: number;
}

/** Zoom con la rueda del ratón. */
export interface JmZoomOptions {
  /** Activa el zoom con la rueda y el desplazamiento arrastrando el fondo. */
  enabled: boolean;
  /** Zoom mínimo (1 = 100 %). */
  min: number;
  /** Zoom máximo. */
  max: number;
}

/** Configuración que recibe el componente por su input `config`. Todo es opcional. */
export interface JmMapConfig {
  /** Estilos. Solo hace falta pasar lo que se quiera cambiar. */
  theme?: Partial<JmTheme>;
  /** Medidas de la disposición. */
  layout?: Partial<JmLayoutOptions>;
  /** Zoom y desplazamiento. */
  zoom?: Partial<JmZoomOptions>;
}

/** Configuración completa, ya mezclada con los valores por defecto. */
export interface JmResolvedMapConfig {
  /** Tema completo. */
  theme: JmTheme;
  /** Disposición completa. */
  layout: JmLayoutOptions;
  /** Zoom completo. */
  zoom: JmZoomOptions;
}
