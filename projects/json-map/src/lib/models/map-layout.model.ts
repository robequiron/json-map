import { JmNode } from './json-node.model';
import { JmNodeIcon } from './node-icon.model';

/** Nodo ya colocado en el lienzo. */
export interface JmLayoutNode {
  /** Nodo del árbol al que corresponde. */
  node: JmNode;
  /** Esquina superior izquierda, en px. */
  x: number;
  /** Esquina superior izquierda, en px. */
  y: number;
  /** Ancho calculado según el texto. */
  width: number;
  /** Alto del nodo. */
  height: number;
  /** Texto que se muestra (el nombre del fichero, cortado con "…" si no cabe). */
  label: string;
  /** Icono que va delante del texto, o null. */
  icon: JmNodeIcon | null;
  /** Texto del tooltip: URL completa y, si lo hay, el error. */
  tooltip: string;
  /** True si es la raíz de lo que se está mostrando (la raíz del árbol, o el item elegido con "Ver desde aquí"). */
  isRoot: boolean;
  /** Columna en la que se pinta, contando desde la raíz mostrada (0). */
  level: number;
  /** True si el fichero apunta a otros. */
  hasChildren: boolean;
  /** True si sus hijos están plegados. */
  collapsed: boolean;
}

/** Línea entre un nodo y uno de sus hijos. */
export interface JmLayoutEdge {
  /** Igual al id del nodo hijo. */
  id: string;
  /** Trazado SVG (curva). */
  path: string;
  /** Nombre de la propiedad que hace la referencia. */
  label: string;
  /** Posición de la etiqueta (alineada a la derecha, justo antes del hijo, encima o debajo de la línea). */
  labelX: number;
  /** Posición de la etiqueta. */
  labelY: number;
  /** Estado del nodo hijo, para pintar la línea según él. */
  status: JmNode['status'];
}

/** Resultado de colocar el árbol. */
export interface JmLayout {
  /** Nodos visibles. */
  nodes: JmLayoutNode[];
  /** Líneas visibles. */
  edges: JmLayoutEdge[];
  /** Ancho total del mapa, en px. */
  width: number;
  /** Alto total del mapa, en px. */
  height: number;
}

/** Evento `nodeToggle`: un nodo se ha plegado o desplegado. */
export interface JmNodeToggleEvent {
  /** Nodo afectado. */
  node: JmNode;
  /** True si ha quedado plegado. */
  collapsed: boolean;
}

/** Estado interno de un arrastre del lienzo. */
export interface JmDragState {
  /** Posición del ratón al empezar. */
  startX: number;
  /** Posición del ratón al empezar. */
  startY: number;
  /** Desplazamiento del lienzo al empezar. */
  originX: number;
  /** Desplazamiento del lienzo al empezar. */
  originY: number;
  /** True si el ratón ya se ha movido lo suficiente para contar como arrastre. */
  moved: boolean;
}

/** Evento `nodeMove`: se ha soltado un nodo en otra posición de su nivel. */
export interface JmNodeMoveEvent {
  /** Nodo que se ha movido. */
  node: JmNode;
  /** Su padre. Sus `children` siguen en el orden de antes: los cambia la aplicación. */
  parent: JmNode;
  /** Posición que tenía entre los hijos de `parent`. */
  previousIndex: number;
  /** Posición que tiene que tener. */
  index: number;
}

/** Estado interno del arrastre de un nodo para cambiarlo de orden. */
export interface JmSortState {
  /** Nodo que se arrastra. */
  node: JmNode;
  /** Su padre. */
  parent: JmNode;
  /** Posición del ratón al empezar, en px de la ventana. */
  startX: number;
  /** Posición del ratón al empezar, en px de la ventana. */
  startY: number;
  /** Posición actual del ratón, en px de la ventana. */
  pointerX: number;
  /** Posición actual del ratón, en px de la ventana. */
  pointerY: number;
  /** Distancia del ratón a la esquina del nodo, en unidades del mapa. */
  offsetX: number;
  /** Distancia del ratón a la esquina del nodo, en unidades del mapa. */
  offsetY: number;
  /** True si el ratón ya se ha movido lo suficiente para contar como arrastre. */
  moved: boolean;
  /** Posición que tendría al soltarlo. */
  index: number;
  /** Disposición del mapa sin el arrastre. */
  restLayout: JmLayout;
}

/** Línea que señala dónde quedaría un nodo al soltarlo, en unidades del mapa. */
export interface JmDropLine {
  /** Extremo izquierdo. */
  x: number;
  /** Altura. */
  y: number;
  /** Largo. */
  width: number;
}

/** Botón de navegación que aparece debajo de un item: ver su rama o volver a la raíz. */
export interface JmNavButton {
  /** `focus`: el item pasa a ser la raíz del mapa. `home`: se vuelve a la raíz del árbol completo. */
  id: 'focus' | 'home';
  /** Carácter que se muestra dentro del botón. */
  text: string;
  /** Tooltip. */
  title: string;
}

/** Rectángulo en coordenadas del mapa (uso interno: qué nodos y líneas caen dentro de la vista). */
export interface JmBox {
  /** Borde izquierdo. */
  left: number;
  /** Borde superior. */
  top: number;
  /** Borde derecho. */
  right: number;
  /** Borde inferior. */
  bottom: number;
}

/** Nodos y líneas que se pintan: solo los que caen dentro de la vista (más un margen). */
export interface JmVisibleLayout {
  /** Nodos dentro de la vista. */
  nodes: JmLayoutNode[];
  /** Líneas dentro de la vista. */
  edges: JmLayoutEdge[];
}
