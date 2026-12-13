import { JmNode, JmNodeStatus } from './json-node.model';

/**
 * Acción que aparece como un botón redondo encima de un nodo al pasar el ratón.
 * Se pasan al componente por el input `actions`, normalmente desde un JSON.
 */
export interface JmNodeAction {
  /** Nombre de la acción; es lo que mira la aplicación al recibir `nodeAction`. Ej.: `edit`. */
  name: string;
  /**
   * Clases CSS de un icono de fuente, por ejemplo de PrimeIcons: `pi pi-pencil`.
   * La aplicación tiene que cargar esa fuente. Si no se pasa, se usa `text`.
   */
  icon?: string;
  /** Texto corto o emoji que se muestra si no hay `icon`. Ej.: `✎`. */
  text?: string;
  /** Tooltip del botón. Ej.: `Editar configuración`. */
  title?: string;
  /** Estados en los que se muestra. Sin valor, en todos. Ej.: `["loaded"]` para no mostrarla en errores. */
  statuses?: JmNodeStatus[];
}

/** Evento `nodeAction`: se ha pulsado una acción de un nodo. */
export interface JmNodeActionEvent {
  /** La acción pulsada, tal como se pasó en `actions`. */
  action: JmNodeAction;
  /** El nodo sobre el que se ha pulsado (incluye su `content`). */
  node: JmNode;
}
