import { JmNode } from './json-node.model';
import { JmNodeAction } from './node-action.model';

/** Evento `selectionAction`: se ha pulsado una acción común de los nodos seleccionados. */
export interface JmSelectionActionEvent {
  /** La acción pulsada, tal como se pasó en `selectionActions`. */
  action: JmNodeAction;
  /** Nodos seleccionados. Si la acción tiene `statuses`, solo los que están en uno de esos estados. */
  nodes: JmNode[];
}

/** Estado interno del recuadro con el que se seleccionan varios nodos. */
export interface JmMarqueeState {
  /** Posición del ratón al empezar, en px de la ventana. */
  startX: number;
  /** Posición del ratón al empezar, en px de la ventana. */
  startY: number;
  /** Posición actual del ratón, en px de la ventana. */
  pointerX: number;
  /** Posición actual del ratón, en px de la ventana. */
  pointerY: number;
  /** True si el ratón ya se ha movido lo suficiente para contar como arrastre. */
  moved: boolean;
  /** Lo que ya estaba seleccionado, por id: el recuadro añade a ello. */
  previousSelection: ReadonlyMap<string, JmNode>;
}
