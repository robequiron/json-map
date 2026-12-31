import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { resolveMapConfig, themeToCssVars } from '../../core/map-config';
import { compileNodeIcons, readIconGlyph } from '../../core/node-icons';
import { JM_NODE_ICON_GAP, computeLayout, initialCollapsed, moveBranch } from '../../core/tree-layout';
import { JmNode } from '../../models/json-node.model';
import { JmNodeAction, JmNodeActionEvent } from '../../models/node-action.model';
import { JmIconGlyph, JmNodeIcon } from '../../models/node-icon.model';
import { JmMarqueeState, JmSelectionActionEvent } from '../../models/selection.model';
import { JmSearchScope } from '../../models/search.model';
import { JmMapConfig, JmResolvedMapConfig } from '../../models/map-config.model';
import {
  JmBox,
  JmDragState,
  JmDropLine,
  JmLayout,
  JmLayoutEdge,
  JmLayoutNode,
  JmNavButton,
  JmNodeMoveEvent,
  JmNodeToggleEvent,
  JmSortState,
  JmVisibleLayout,
} from '../../models/map-layout.model';

/** Movimiento mínimo (px) para que un arrastre no cuente como clic. */
const DRAG_THRESHOLD = 3;
/** Al arrastrar un nodo a menos de esta distancia (px) del borde de arriba o de abajo, el mapa se desplaza solo. */
const EDGE_SIZE = 40;
/** Cuánto se desplaza cada vez, en px, y cada cuánto, en ms. */
const EDGE_STEP = 8;
const EDGE_INTERVAL = 20;
/** Separación entre el primer o el último nodo y la línea que señala el destino, en unidades del mapa. */
const DROP_LINE_GAP = 8;
const ZOOM_STEP = 1.1;
/** Paso de `zoomIn` y `zoomOut` (flechas en la barra de zoom): más grande que el de la rueda. */
const ZOOM_BUTTON_STEP = 1.25;
/** Al arrastrar la lupa a menos de esta distancia del 100 %, se queda en el 100 %. */
const ZOOM_SNAP = 0.04;
/** Separación entre los centros de los botones de acción, en px. */
const ACTION_SPACING = 26;
/** Máximo de acciones por item. Si se configuran más, se usan las primeras y se avisa en la consola. */
export const JM_MAX_NODE_ACTIONS = 4;

/** Propiedades de estilo que se copian al SVG exportado, para que se vea igual fuera del componente. */
const EXPORT_STYLE_PROPS = [
  'fill',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'opacity',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'text-anchor',
  'dominant-baseline',
  'rx',
  'ry',
];

/** Tiempo de gracia al salir de un item, para poder llegar con el ratón a sus botones (ms). */
const HOVER_LEAVE_DELAY = 120;

const NAV_FOCUS: JmNavButton = { id: 'focus', text: '→', title: 'Ver desde aquí' };
const NAV_HOME: JmNavButton = { id: 'home', text: '⌂', title: 'Volver a la raíz' };

/**
 * Pinta el árbol de ficheros JSON como un mapa de nodos.
 *
 * El árbol se carga fuera (con `JsonTreeLoaderService`) y se pasa por `data`.
 * Los estilos, medidas y zoom se pasan por `config`; lo que no se pase usa el valor por defecto.
 * Las acciones que aparecen encima de cada nodo al pasar el ratón se pasan por `actions`.
 */
@Component({
  selector: 'jm-json-map',
  templateUrl: './json-map.component.html',
  styleUrls: ['./json-map.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JsonMapComponent implements OnChanges, OnDestroy {
  /** Árbol que devuelve `JsonTreeLoaderService.loadTree(...)`. */
  @Input() data: JmNode | null = null;
  /** Tema, medidas y zoom. */
  @Input() config: JmMapConfig | null = null;
  /** Botones (máximo 4) que aparecen encima de un item al pasar el ratón. Al pulsarlos se emite `nodeAction`. */
  @Input() actions: JmNodeAction[] = [];
  /** Muestra el buscador de ficheros en la esquina superior izquierda. */
  @Input() searchable = true;
  /** Texto de ayuda de la caja de búsqueda. */
  @Input() searchPlaceholder = 'Buscar fichero, propiedad o valor';
  /** Dónde busca: nombre del fichero, contenido del JSON (propiedades y valores) o los dos. Se cambia también en la caja. */
  @Input() searchScope: JmSearchScope = 'all';
  /** Muestra debajo de cada item los botones "Ver desde aquí" y "Volver a la raíz". */
  @Input() navigable = true;
  /** Muestra el botón flotante "Centrar nodo principal" en la esquina inferior derecha. */
  @Input() centerButton = true;
  /**
   * Al recibir un árbol nuevo en `data`, centra el nodo principal (como el botón de la casa), para que no
   * quede debajo del buscador o fuera de la vista. Con false, el mapa empieza arriba a la izquierda.
   */
  @Input() centerOnLoad = true;
  /** Muestra arriba a la izquierda la barra de zoom: una lupa que se arrastra, con el porcentaje debajo. */
  @Input() zoomControls = true;
  /**
   * Barra de desplazamiento vertical en el borde izquierdo: un círculo que se arrastra para subir o bajar
   * por el mapa. Solo sale cuando el mapa es más alto que la vista.
   */
  @Input() verticalScroll = true;
  /**
   * Permite arrastrar un nodo arriba o abajo para cambiarlo de orden entre los de su nivel. Al soltarlo se
   * emite `nodeMove`, y es la aplicación la que cambia los datos.
   */
  @Input() sortable = false;
  /** Iconos que salen delante del nombre de los nodos, según su fichero. */
  @Input() nodeIcons: JmNodeIcon[] = [];
  /**
   * Permite seleccionar varios nodos: Mayús + arrastrar dibuja un recuadro, y Mayús, Ctrl o ⌘ + clic añade o quita
   * uno. Con algo seleccionado sale abajo una barra con las `selectionActions`.
   */
  @Input() multiSelect = false;
  /** Acciones comunes de los nodos seleccionados. Al pulsarlas se emite `selectionAction`. */
  @Input() selectionActions: JmNodeAction[] = [];

  /** Se emite al hacer clic en un nodo, con el nodo (incluye su `content`). */
  @Output() readonly nodeSelect = new EventEmitter<JmNode>();
  /** Se emite al plegar o desplegar un nodo. */
  @Output() readonly nodeToggle = new EventEmitter<JmNodeToggleEvent>();
  /** Se emite al pulsar una de las `actions` de un nodo, con la acción y el nodo. */
  @Output() readonly nodeAction = new EventEmitter<JmNodeActionEvent>();
  /** Con `sortable`, se emite al soltar un nodo en otra posición de su nivel. */
  @Output() readonly nodeMove = new EventEmitter<JmNodeMoveEvent>();
  /** Se emite al cambiar la raíz mostrada: el item elegido, o null al volver a la raíz del árbol. */
  @Output() readonly rootChange = new EventEmitter<JmNode | null>();
  /** Se emite al cambiar el texto buscado, para que la aplicación pueda buscar lo mismo en otros sitios (p. ej. en el visor del JSON). */
  @Output() readonly searchChange = new EventEmitter<string>();

  /** Con `multiSelect`, se emite al cambiar los nodos seleccionados, con todos ellos. */
  @Output() readonly selectionChange = new EventEmitter<JmNode[]>();
  /** Se emite al pulsar una de las `selectionActions`, con la acción y los nodos. */
  @Output() readonly selectionAction = new EventEmitter<JmSelectionActionEvent>();

  layout: JmLayout | null = null;
  selectedId: string | null = null;
  scale = 1;
  translateX = 0;
  translateY = 0;
  /** Texto buscado. */
  searchText = '';
  /** Caja de búsqueda abierta. Cerrada, solo se ve el icono de la lupa. */
  searchOpen = false;
  /** True mientras se arrastra el círculo de la barra vertical. */
  verticalScrollDragging = false;
  /** Marcas de la barra vertical, en % de su alto. */
  readonly verticalScrollTicks = [0, 25, 50, 75, 100];
  /** Carril de la barra vertical, para saber dónde se ha pulsado. */
  @ViewChild('verticalScrollTrack') verticalScrollTrack?: ElementRef<HTMLElement>;
  /** Campo de texto del buscador, para darle el foco al abrirlo. */
  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;
  /** Ids de los items cuyo nombre de fichero contiene el texto buscado, en orden del árbol. */
  matches: string[] = [];
  /** Posición del resultado actual dentro de `matches`. */
  currentMatch = 0;
  /** Id del item que se está usando como raíz, o null si se muestra el árbol completo. */
  viewRootId: string | null = null;
  /** Dónde quedaría el nodo que se arrastra, o null si no cambiaría de sitio. */
  dropLine: JmDropLine | null = null;
  /** True mientras se arrastra la lupa de la barra de zoom. */
  zoomDragging = false;
  /** Carril de la barra de zoom, para saber dónde se ha pulsado. */
  @ViewChild('zoomTrack') zoomTrack?: ElementRef<HTMLElement>;
  /** Separación entre el icono de un nodo y su texto, en px. */
  readonly iconGap = JM_NODE_ICON_GAP;
  /** Nodos de la selección múltiple, por id. */
  selection: ReadonlyMap<string, JmNode> = new Map();
  /** Recuadro de selección que se está dibujando, o null. */
  marquee: JmMarqueeState | null = null;

  private iconOf = compileNodeIcons([]);
  private matchSet = new Set<string>();
  private hoveredId: string | null = null;
  private leaveTimer: ReturnType<typeof setTimeout> | null = null;
  private resolved: JmResolvedMapConfig = resolveMapConfig();
  private collapsed = new Set<string>();
  private drag: JmDragState | null = null;
  private suppressClick = false;
  private sort: JmSortState | null = null;
  private edgeTimer: ReturnType<typeof setInterval> | null = null;

  /** Último cálculo de `visible`, y con qué vista se hizo (para no repetirlo si no ha cambiado). */
  private visibleCache: JmVisibleLayout = { nodes: [], edges: [] };
  private visibleKey = '';
  private visibleLayoutRef: JmLayout | null = null;
  /** Caja de cada línea, sacada de su trazado; se calcula una vez por layout. */
  private edgeBoxes = new WeakMap<JmLayoutEdge, JmBox>();
  /** Hay un repintado pedido para el próximo frame (arrastre y rueda). */
  private framePending = false;
  private readonly removeWindowListeners: (() => void)[] = [];

  constructor(
    private readonly host: ElementRef<HTMLElement>,
    private readonly cdr: ChangeDetectorRef,
    private readonly zone: NgZone,
  ) {
    // Mover el ratón por la ventana y la rueda se escuchan fuera de Angular: así no se revisa toda la
    // aplicación en cada movimiento (con CSV grandes se quedaba colgada). Solo se repinta el mapa, una
    // vez por frame.
    this.zone.runOutsideAngular(() => {
      const onMove = (event: MouseEvent): void => this.onPanMove(event);
      const onUp = (): void => {
        if (this.drag || this.sort || this.marquee) {
          this.zone.run(() => {
            this.onPanEnd();
            this.cdr.markForCheck();
          });
        }
      };
      const onWheel = (event: WheelEvent): void => {
        if ((event.target as Element | null)?.closest?.('svg.jm-canvas')) {
          this.onWheel(event);
        }
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      host.nativeElement.addEventListener('wheel', onWheel, { passive: false });
      this.removeWindowListeners.push(
        () => window.removeEventListener('mousemove', onMove),
        () => window.removeEventListener('mouseup', onUp),
        () => host.nativeElement.removeEventListener('wheel', onWheel),
      );
    });
  }

  /**
   * Solo los nodos y líneas que caen dentro de la vista, con un margen de media pantalla. Con mapas de
   * cientos de ficheros, pintar solo lo visible es lo que hace que moverse sea fluido.
   */
  get visible(): JmVisibleLayout {
    const layout = this.layout;
    if (!layout) {
      return this.visibleCache;
    }
    const host = this.host.nativeElement;
    const width = host.clientWidth || 1200;
    const height = host.clientHeight || 800;
    const key = `${this.translateX}|${this.translateY}|${this.scale}|${width}|${height}|${this.sort?.node.id ?? ''}`;
    if (key === this.visibleKey && this.visibleLayoutRef === layout) {
      return this.visibleCache;
    }
    const marginX = width / 2;
    const marginY = height / 2;
    const view: JmBox = {
      left: (-this.translateX - marginX) / this.scale,
      top: (-this.translateY - marginY) / this.scale,
      right: (width - this.translateX + marginX) / this.scale,
      bottom: (height - this.translateY + marginY) / this.scale,
    };
    const sortingId = this.sort?.node.id;
    this.visibleCache = {
      nodes: layout.nodes.filter(
        (item) =>
          item.node.id === sortingId ||
          item.node.id === this.hoveredId ||
          overlaps(view, { left: item.x, top: item.y, right: item.x + item.width, bottom: item.y + item.height }),
      ),
      edges: layout.edges.filter((edge) => overlaps(view, this.edgeBox(edge))),
    };
    this.visibleKey = key;
    this.visibleLayoutRef = layout;
    return this.visibleCache;
  }

  get transform(): string {
    return `translate(${this.translateX} ${this.translateY}) scale(${this.scale})`;
  }

  /** Id del nodo que se está arrastrando para cambiarlo de orden, o null. */
  get sortingId(): string | null {
    return this.sort?.moved ? this.sort.node.id : null;
  }

  ngOnDestroy(): void {
    this.removeWindowListeners.forEach((remove) => remove());
    this.stopEdgeScroll();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] || (changes['sortable'] && !this.sortable)) {
      this.cancelSort();
    }
    if (changes['actions'] && (this.actions?.length ?? 0) > JM_MAX_NODE_ACTIONS) {
      console.warn(
        `[json-map] Se han configurado ${this.actions.length} acciones y el máximo es ${JM_MAX_NODE_ACTIONS}. ` +
          `Solo se muestran las ${JM_MAX_NODE_ACTIONS} primeras.`,
        this.actions,
      );
    }
    if (changes['nodeIcons']) {
      this.iconOf = compileNodeIcons(this.nodeIcons ?? []);
    }
    if (changes['data'] || (changes['multiSelect'] && !this.multiSelect)) {
      this.marquee = null;
      if (this.selection.size) {
        this.selection = new Map();
        // Se avisa después: la aplicación está a mitad de su detección de cambios.
        setTimeout(() => this.selectionChange.emit([...this.selection.values()]));
      }
    }
    const previousDepth = this.resolved.layout.initialExpandDepth;
    if (changes['config']) {
      this.resolved = resolveMapConfig(this.config);
      this.applyTheme();
    }
    if (changes['data'] && this.data) {
      this.viewRootId = null;
      this.collapsed = initialCollapsed(this.data, this.resolved.layout.initialExpandDepth);
      this.selectedId = null;
      this.resetView();
      if (this.centerOnLoad && !this.searchText) {
        // Se espera a que se calcule la disposición y se pinte el mapa para conocer su tamaño.
        setTimeout(() => this.centerRoot());
      }
      if (this.searchText) {
        this.search(this.searchText);
        return;
      }
    } else if (this.data && this.resolved.layout.initialExpandDepth !== previousDepth) {
      // Ha cambiado initialExpandDepth en config: se vuelve a plegar según el nuevo valor.
      this.collapsed = initialCollapsed(this.data, this.resolved.layout.initialExpandDepth);
      // Al plegar o desplegar todo cambia el tamaño del mapa y la raíz puede quedar fuera de la vista.
      if (this.centerOnLoad) {
        setTimeout(() => this.centerRoot());
      }
    }
    this.relayout();
  }

  /** Vuelve al zoom 100 % y a la posición inicial. */
  resetView(): void {
    this.scale = 1;
    this.translateX = 0;
    this.translateY = 0;
  }

  /**
   * Selecciona un item por su id y lo centra en pantalla, sin cambiar el zoom, como si se hubiera hecho
   * clic en él (pero sin emitir `nodeSelect`). Si no está a la vista (rama plegada o fuera de la vista
   * actual), solo lo marca como seleccionado.
   */
  focusNode(id: string): void {
    this.selectedId = id;
    const item = this.layout?.nodes.find((n) => n.node.id === id);
    if (item) {
      this.centerOn(item.x + item.width / 2, item.y + item.height / 2);
    }
    this.cdr.markForCheck();
  }

  /**
   * Centra en pantalla el nodo principal (la raíz que se está viendo), sin cambiar el zoom.
   * Útil cuando el mapa es muy alto y la raíz queda lejos.
   */
  centerRoot(): void {
    const item = this.layout?.nodes.find((n) => n.node.id === this.viewRoot?.id) ?? this.layout?.nodes[0];
    if (!item) {
      return;
    }
    this.centerOn(item.x + item.width / 2, item.y + item.height / 2);
    this.cdr.markForCheck();
  }

  /** Despliega todos los nodos. */
  expandAll(): void {
    this.collapsed.clear();
    this.relayout();
  }

  onNodeClick(item: JmLayoutNode, event: MouseEvent): void {
    event.stopPropagation();
    if (this.suppressClick) {
      return;
    }
    if (this.multiSelect && (event.shiftKey || event.ctrlKey || event.metaKey)) {
      this.toggleSelected(item.node);
      return;
    }
    this.clearSelection();
    this.selectedId = item.node.id;
    this.nodeSelect.emit(item.node);
  }

  onToggle(item: JmLayoutNode, event: MouseEvent): void {
    event.stopPropagation();
    if (this.suppressClick) {
      return;
    }
    const collapsed = !this.collapsed.has(item.node.id);
    if (collapsed) {
      this.collapsed.add(item.node.id);
    } else {
      this.collapsed.delete(item.node.id);
    }
    this.relayout();
    this.nodeToggle.emit({ node: item.node, collapsed });
  }

  /**
   * Busca items cuyo nombre de fichero y/o contenido (nombres de propiedades y valores) contenga `text`,
   * sin distinguir mayúsculas, según `searchScope`. Despliega los nodos que esconden los resultados y
   * centra el mapa en el primero.
   */
  search(text: string): void {
    if (text !== this.searchText) {
      this.searchChange.emit(text);
    }
    this.searchText = text;
    const term = text.trim().toLowerCase();
    this.matches = [];
    const root = this.viewRoot;
    if (term && root) {
      const walk = (node: JmNode, ancestors: string[]): void => {
        if (this.nodeMatches(node, term)) {
          this.matches.push(node.id);
          ancestors.forEach((id) => this.collapsed.delete(id));
        }
        node.children.forEach((child) => walk(child, [...ancestors, node.id]));
      };
      walk(root, []);
    }
    this.matchSet = new Set(this.matches);
    this.currentMatch = 0;
    this.relayout();
    this.focusCurrentMatch();
  }

  /** Cambia dónde se busca y repite la búsqueda. */
  setSearchScope(scope: JmSearchScope): void {
    this.searchScope = scope;
    this.search(this.searchText);
  }

  /** Va al resultado siguiente (1) o al anterior (-1). */
  goToMatch(step: 1 | -1): void {
    if (this.matches.length === 0) {
      return;
    }
    this.currentMatch = (this.currentMatch + step + this.matches.length) % this.matches.length;
    this.focusCurrentMatch();
  }

  clearSearch(): void {
    this.search('');
  }

  /** Lupa: abre la caja de búsqueda y pone el cursor en ella. */
  openSearch(): void {
    this.searchOpen = true;
    this.cdr.markForCheck();
    setTimeout(() => this.searchInput?.nativeElement.focus());
  }

  /** X o Esc: borra la búsqueda y vuelve a dejar solo la lupa. */
  closeSearch(): void {
    this.clearSearch();
    this.searchOpen = false;
    this.cdr.markForCheck();
  }

  isMatch(item: JmLayoutNode): boolean {
    return this.matchSet.has(item.node.id);
  }

  isCurrentMatch(item: JmLayoutNode): boolean {
    return this.matches.length > 0 && this.matches[this.currentMatch] === item.node.id;
  }

  /** Item bajo el ratón, con su posición actual; sus botones se pintan en la capa superior. */
  get hoveredItem(): JmLayoutNode | null {
    if (!this.hoveredId || !this.layout) {
      return null;
    }
    return this.layout.nodes.find((n) => n.node.id === this.hoveredId) ?? null;
  }

  onItemEnter(item: JmLayoutNode): void {
    this.cancelItemLeave();
    this.hoveredId = item.node.id;
  }

  /** Oculta los botones un momento después de salir, por si el ratón va hacia ellos. */
  onItemLeave(): void {
    this.cancelItemLeave();
    this.leaveTimer = setTimeout(() => {
      this.hoveredId = null;
      this.leaveTimer = null;
      this.cdr.markForCheck();
    }, HOVER_LEAVE_DELAY);
  }

  cancelItemLeave(): void {
    if (this.leaveTimer) {
      clearTimeout(this.leaveTimer);
      this.leaveTimer = null;
    }
  }

  /**
   * El dibujo del mapa tal como se ve (ramas plegadas incluidas), como SVG autónomo: con los estilos
   * copiados en cada elemento y sin zoom ni desplazamiento, listo para imprimir, guardar como PDF o
   * meter en un informe (ver `reportToHtml`). Sin botones de acciones ni de plegar.
   */
  toSvg(): string {
    const svg = this.host.nativeElement.querySelector<SVGSVGElement>('svg.jm-canvas');
    if (!svg || !this.layout) {
      return '';
    }
    const clone = svg.cloneNode(true) as SVGSVGElement;
    const source = svg.querySelectorAll('*');
    const target = clone.querySelectorAll('*');
    source.forEach((el, i) => {
      const computed = getComputedStyle(el);
      const copy = target[i] as SVGElement;
      for (const prop of EXPORT_STYLE_PROPS) {
        copy.style.setProperty(prop, computed.getPropertyValue(prop));
      }
    });
    clone.querySelectorAll('.jm-overlay, .jm-toggle, .jm-marquee, title').forEach((element) => element.remove());
    clone.querySelector(':scope > g')?.removeAttribute('transform');
    const { width, height } = this.layout;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('viewBox', `0 0 ${width} ${height}`);
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));
    clone.removeAttribute('class');
    const background = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    background.setAttribute('width', '100%');
    background.setAttribute('height', '100%');
    background.setAttribute('fill', getComputedStyle(this.host.nativeElement).backgroundColor);
    clone.insertBefore(background, clone.firstChild);
    return new XMLSerializer().serializeToString(clone);
  }

  /** Raíz que se está mostrando: el item elegido con "Ver desde aquí" o la raíz del árbol. */
  get viewRoot(): JmNode | null {
    if (!this.data || !this.viewRootId) {
      return this.data;
    }
    return findNode(this.data, this.viewRootId) ?? this.data;
  }

  /** Muestra solo la rama que empieza en `node`, que pasa a ser la raíz del mapa. */
  setRoot(node: JmNode): void {
    this.viewRootId = node.id;
    this.collapsed.delete(node.id);
    this.afterRootChange();
    this.rootChange.emit(node);
  }

  /** Vuelve a mostrar el árbol completo. */
  resetRoot(): void {
    if (this.viewRootId === null) {
      return;
    }
    this.viewRootId = null;
    this.afterRootChange();
    this.rootChange.emit(null);
  }

  /** Botones de navegación de un item: "Ver desde aquí" si tiene hijos y no es ya la raíz, y "Volver a la raíz" si se está viendo una rama. */
  navFor(item: JmLayoutNode): JmNavButton[] {
    if (!this.navigable) {
      return [];
    }
    const buttons: JmNavButton[] = [];
    if (item.hasChildren && !item.isRoot) {
      buttons.push(NAV_FOCUS);
    }
    if (this.viewRootId !== null) {
      buttons.push(NAV_HOME);
    }
    return buttons;
  }

  onNavClick(button: JmNavButton, item: JmLayoutNode, event: MouseEvent): void {
    event.stopPropagation();
    if (this.suppressClick) {
      return;
    }
    if (button.id === 'focus') {
      this.setRoot(item.node);
    } else {
      this.resetRoot();
    }
  }

  /** Posición del botón `index` de `count`, centrados debajo del item. */
  navTransform(item: JmLayoutNode, index: number, count: number): string {
    const x = item.width / 2 + (index - (count - 1) / 2) * ACTION_SPACING;
    return `translate(${x} ${item.height + 16})`;
  }

  onActionClick(action: JmNodeAction, item: JmLayoutNode, event: MouseEvent): void {
    event.stopPropagation();
    if (this.suppressClick) {
      return;
    }
    this.nodeAction.emit({ action, node: item.node });
  }

  /** Acciones que se muestran en un item: las primeras JM_MAX_NODE_ACTIONS, filtradas por su estado. */
  actionsFor(item: JmLayoutNode): JmNodeAction[] {
    return (this.actions ?? [])
      .slice(0, JM_MAX_NODE_ACTIONS)
      .filter((a) => !a.statuses || a.statuses.includes(item.node.status));
  }

  /** Posición del botón `index` de `count`, centrados encima del nodo. */
  actionTransform(item: JmLayoutNode, index: number, count: number): string {
    const x = item.width / 2 + (index - (count - 1) / 2) * ACTION_SPACING;
    return `translate(${x} -16)`;
  }

  /** Ancho de la zona invisible que mantiene visibles las acciones al subir el ratón hacia ellas. */
  actionsHitWidth(item: JmLayoutNode, count: number): number {
    return Math.max(item.width, count * ACTION_SPACING);
  }

  /** La barra vertical solo hace falta si el mapa, con el zoom actual, es más alto que la vista. */
  get showVerticalScroll(): boolean {
    return !!this.layout && this.layout.height * this.scale > this.host.nativeElement.clientHeight + 1;
  }

  /** Posición del círculo, de 0 (arriba del mapa) a 1 (abajo): dónde cae el centro de la vista. */
  get verticalScrollRatio(): number {
    if (!this.layout || this.layout.height === 0) {
      return 0;
    }
    const viewCenterY = (this.host.nativeElement.clientHeight / 2 - this.translateY) / this.scale;
    return Math.min(1, Math.max(0, viewCenterY / this.layout.height));
  }

  /**
   * Pulsar el círculo o el carril: empieza a arrastrar y lleva la vista a ese punto. Se captura el puntero
   * en el carril, así el arrastre sigue aunque el ratón salga de la barra (ratón, trackpad o pantalla táctil).
   */
  onVerticalScrollStart(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.verticalScrollTrack?.nativeElement.setPointerCapture(event.pointerId);
    this.verticalScrollDragging = true;
    this.scrollVerticallyTo(event.clientY);
  }

  onVerticalScrollMove(event: PointerEvent): void {
    if (this.verticalScrollDragging) {
      event.preventDefault();
      this.scrollVerticallyTo(event.clientY);
    }
  }

  onVerticalScrollEnd(event: PointerEvent): void {
    if (!this.verticalScrollDragging) {
      return;
    }
    this.verticalScrollDragging = false;
    const track = this.verticalScrollTrack?.nativeElement;
    if (track?.hasPointerCapture(event.pointerId)) {
      track.releasePointerCapture(event.pointerId);
    }
    this.cdr.markForCheck();
  }

  /** Si el zoom está activado en config.zoom (para mostrar los botones). */
  get zoomEnabled(): boolean {
    return this.resolved.zoom.enabled;
  }

  /** Zoom en porcentaje entero, para mostrarlo: 100 = tamaño real. */
  get zoomPercent(): number {
    return Math.round(this.scale * 100);
  }

  /** Límites de config.zoom en porcentaje, para la barra de zoom. */
  get minZoomPercent(): number {
    return Math.round(this.resolved.zoom.min * 100);
  }

  get maxZoomPercent(): number {
    return Math.round(this.resolved.zoom.max * 100);
  }

  /**
   * Posición de la lupa, de 0 (zoom mínimo) a 1 (máximo). La escala es logarítmica: el mismo recorrido
   * multiplica siempre el zoom por lo mismo, así que alejar y acercar cuestan igual.
   */
  get zoomRatio(): number {
    const { min, max } = this.resolved.zoom;
    return max > min ? Math.min(1, Math.max(0, Math.log(this.scale / min) / Math.log(max / min))) : 0;
  }

  /** Pulsar la lupa o el carril: empieza a arrastrar y pone ese zoom. El puntero se captura en el carril. */
  onZoomStart(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    event.stopPropagation();
    this.zoomTrack?.nativeElement.setPointerCapture(event.pointerId);
    this.zoomDragging = true;
    this.zoomToPointer(event.clientX);
  }

  onZoomMove(event: PointerEvent): void {
    if (this.zoomDragging) {
      this.zoomToPointer(event.clientX);
    }
  }

  onZoomEnd(event: PointerEvent): void {
    this.zoomDragging = false;
    const track = this.zoomTrack?.nativeElement;
    if (track?.hasPointerCapture(event.pointerId)) {
      track.releasePointerCapture(event.pointerId);
    }
  }

  /** Con la barra de zoom enfocada: flechas para acercar y alejar, Inicio para volver al 100 %. */
  onZoomKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      this.zoomIn();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      this.zoomOut();
    } else if (event.key === 'Home') {
      this.zoomReset();
    } else {
      return;
    }
    event.preventDefault();
  }

  /** Acerca un paso, manteniendo fijo el centro de la vista. */
  zoomIn(): void {
    this.zoomAroundCenter(this.scale * ZOOM_BUTTON_STEP);
  }

  /** Aleja un paso, manteniendo fijo el centro de la vista. */
  zoomOut(): void {
    this.zoomAroundCenter(this.scale / ZOOM_BUTTON_STEP);
  }

  /** Clic en el porcentaje: vuelve al 100 %, manteniendo fijo el centro de la vista. */
  zoomReset(): void {
    this.zoomAroundCenter(1);
  }

  onWheel(event: WheelEvent): void {
    if (!this.resolved.zoom.enabled) {
      return;
    }
    event.preventDefault();
    const { min, max } = this.resolved.zoom;
    const next = Math.min(max, Math.max(min, this.scale * (event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP)));
    // Mantiene fijo el punto que está bajo el ratón.
    // Se escucha en el host (fuera de Angular): la posición se mide sobre el lienzo.
    const canvas = (event.target as Element).closest('svg.jm-canvas') ?? this.host.nativeElement;
    const rect = canvas.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    this.translateX = px - (px - this.translateX) * (next / this.scale);
    this.translateY = py - (py - this.translateY) * (next / this.scale);
    this.scale = next;
    this.repaintNextFrame();
  }

  /**
   * Repinta solo este mapa en el próximo frame (no toda la aplicación). Lo usan el arrastre y la rueda,
   * que se escuchan fuera de Angular.
   */
  private repaintNextFrame(): void {
    if (this.framePending) {
      return;
    }
    this.framePending = true;
    requestAnimationFrame(() => {
      this.framePending = false;
      this.cdr.detectChanges();
    });
  }

  /** Caja de una línea, a partir de los números de su trazado (se calcula una vez por línea). */
  private edgeBox(edge: JmLayoutEdge): JmBox {
    let box = this.edgeBoxes.get(edge);
    if (!box) {
      const numbers = (edge.path.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
      const xs = numbers.filter((_value, index) => index % 2 === 0);
      const ys = numbers.filter((_value, index) => index % 2 === 1);
      box = {
        left: Math.min(...xs, edge.labelX - 200),
        right: Math.max(...xs, edge.labelX),
        top: Math.min(...ys, edge.labelY - 20),
        bottom: Math.max(...ys, edge.labelY + 20),
      };
      this.edgeBoxes.set(edge, box);
    }
    return box;
  }

  /** Mueve la vista en vertical para que su centro quede a la altura del mapa que marca el ratón en el carril. */
  private scrollVerticallyTo(clientY: number): void {
    const track = this.verticalScrollTrack?.nativeElement;
    if (!track || !this.layout) {
      return;
    }
    const trackRect = track.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientY - trackRect.top) / trackRect.height));
    const mapCenterY = ratio * this.layout.height;
    this.translateY = this.host.nativeElement.clientHeight / 2 - mapCenterY * this.scale;
    this.cdr.markForCheck();
  }

  /** Cambia el zoom (dentro de los límites de config.zoom) sin mover el punto del centro de la vista. */
  private zoomAroundCenter(requestedScale: number): void {
    const { min, max } = this.resolved.zoom;
    const nextScale = Math.min(max, Math.max(min, requestedScale));
    const rect = this.host.nativeElement.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    this.translateX = centerX - (centerX - this.translateX) * (nextScale / this.scale);
    this.translateY = centerY - (centerY - this.translateY) * (nextScale / this.scale);
    this.scale = nextScale;
    this.cdr.markForCheck();
  }

  onPanStart(event: MouseEvent): void {
    if (event.button !== 0) {
      return;
    }
    this.suppressClick = false;
    if (this.multiSelect && event.shiftKey) {
      // Sin esto, el navegador ampliaría la selección de texto de la página hasta aquí.
      event.preventDefault();
      this.marquee = {
        startX: event.clientX,
        startY: event.clientY,
        pointerX: event.clientX,
        pointerY: event.clientY,
        moved: false,
        previousSelection: this.selection,
      };
      return;
    }
    if (!this.resolved.zoom.enabled) {
      return;
    }
    if (this.sort) {
      return;
    }
    this.drag = { startX: event.clientX, startY: event.clientY, originX: this.translateX, originY: this.translateY, moved: false };
  }

  /** Se escucha fuera de Angular (ver constructor): el arrastre de la vista solo repinta el mapa. */
  onPanMove(event: MouseEvent): void {
    if (this.sort) {
      this.zone.run(() => {
        this.moveSort(event);
        this.cdr.markForCheck();
      });
    }
    if (this.marquee) {
      this.moveMarquee(event);
      return;
    }
    if (!this.drag) {
      return;
    }
    const dx = event.clientX - this.drag.startX;
    const dy = event.clientY - this.drag.startY;
    if (!this.drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) {
      return;
    }
    this.drag.moved = true;
    this.translateX = this.drag.originX + dx;
    this.translateY = this.drag.originY + dy;
    this.repaintNextFrame();
  }

  onPanEnd(): void {
    // Si ha habido arrastre, el clic que llega justo después no selecciona nodos.
    this.suppressClick = !!this.drag?.moved || !!this.sort?.moved || !!this.marquee?.moved;
    this.drag = null;
    this.endMarquee();
    this.dropNode();
  }

  /** Con `sortable`, al pulsar un nodo que tiene hermanos se prepara para arrastrarlo. */
  onSortStart(item: JmLayoutNode, event: MouseEvent): void {
    const isToggle = (event.target as Element).closest('.jm-toggle') !== null;
    if (!this.sortable || event.button !== 0 || (this.multiSelect && event.shiftKey) || item.isRoot || isToggle) {
      return;
    }
    const parent = this.viewRoot && findParent(this.viewRoot, item.node.id);
    if (!this.layout || !parent || parent.children.length < 2) {
      return;
    }
    const pointer = this.toMapPoint(event.clientX, event.clientY);
    this.suppressClick = false;
    this.sort = {
      node: item.node,
      parent,
      startX: event.clientX,
      startY: event.clientY,
      pointerX: event.clientX,
      pointerY: event.clientY,
      offsetX: pointer.x - item.x,
      offsetY: pointer.y - item.y,
      moved: false,
      index: parent.children.indexOf(item.node),
      restLayout: this.layout,
    };
  }

  /** Recuadro de selección en px del lienzo, o null si no se está dibujando. */
  get marqueeBox(): JmBox | null {
    if (!this.marquee?.moved) {
      return null;
    }
    const { startX, startY, pointerX, pointerY } = this.marquee;
    const { left, top } = this.host.nativeElement.getBoundingClientRect();
    return {
      left: Math.min(startX, pointerX) - left,
      top: Math.min(startY, pointerY) - top,
      right: Math.max(startX, pointerX) - left,
      bottom: Math.max(startY, pointerY) - top,
    };
  }

  /** Acciones comunes que se pueden usar con lo seleccionado: las que admite el estado de algún nodo. */
  get visibleSelectionActions(): JmNodeAction[] {
    return (this.selectionActions ?? []).filter((action) => this.selectedNodesFor(action).length > 0);
  }

  onSelectionActionClick(action: JmNodeAction): void {
    this.selectionAction.emit({ action, nodes: this.selectedNodesFor(action) });
  }

  /** Quita la selección múltiple. */
  clearSelection(): void {
    if (this.selection.size) {
      this.changeSelection(new Map());
    }
  }

  /** Pliega o despliega los nodos con esos ids. */
  setCollapsed(ids: string[], collapsed: boolean): void {
    ids.forEach((id) => (collapsed ? this.collapsed.add(id) : this.collapsed.delete(id)));
    this.relayout();
    this.cdr.markForCheck();
  }

  /** Esc cancela el arrastre de un nodo y quita la selección múltiple, salvo que la aplicación ya haya usado la tecla (`preventDefault`). */
  @HostListener('window:keydown.escape', ['$event'])
  onEscape(event: Event): void {
    this.cancelSort();
    if (!event.defaultPrevented) {
      this.marquee = null;
      this.clearSelection();
    }
  }

  /** Icono de un nodo tal como se dibuja, o null si no tiene. */
  glyphOf(item: JmLayoutNode): JmIconGlyph | null {
    return item.icon ? readIconGlyph(item.icon.icon) : null;
  }

  /** Termina el arrastre de un nodo sin cambiar nada. */
  @HostListener('window:blur')
  cancelSort(): void {
    this.stopEdgeScroll();
    if (this.sort?.moved) {
      this.layout = this.sort.restLayout;
    }
    this.sort = null;
    this.dropLine = null;
  }

  trackNode(_: number, item: JmLayoutNode): string {
    return item.node.id;
  }

  trackEdge(_: number, item: JmLayoutEdge): string {
    return item.id;
  }

  trackAction(_: number, action: JmNodeAction): string {
    return action.name;
  }

  trackNav(_: number, button: JmNavButton): string {
    return button.id;
  }

  /** Pone el zoom que marca el ratón en el carril. */
  private zoomToPointer(clientX: number): void {
    const track = this.zoomTrack?.nativeElement;
    if (!track) {
      return;
    }
    const { left, width } = track.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - left) / width));
    const { min, max } = this.resolved.zoom;
    const requestedScale = min * Math.pow(max / min, ratio);
    this.zoomAroundCenter(Math.abs(requestedScale - 1) < ZOOM_SNAP ? 1 : requestedScale);
  }

  /** Añade o quita un nodo de la selección. Al empezarla, entra también el que estaba seleccionado con un clic. */
  private toggleSelected(node: JmNode): void {
    if (node.virtual) {
      return;
    }
    const selection = new Map(this.selection);
    const clickedItem = this.layout?.nodes.find((item) => item.node.id === this.selectedId);
    if (!selection.size && clickedItem && !clickedItem.node.virtual && clickedItem.node.id !== node.id) {
      selection.set(clickedItem.node.id, clickedItem.node);
    }
    this.selectedId = null;
    if (!selection.delete(node.id)) {
      selection.set(node.id, node);
    }
    this.changeSelection(selection);
  }

  private changeSelection(selection: ReadonlyMap<string, JmNode>): void {
    this.selection = selection;
    this.selectionChange.emit([...selection.values()]);
    this.cdr.markForCheck();
  }

  private selectedNodesFor(action: JmNodeAction): JmNode[] {
    return [...this.selection.values()].filter((node) => !action.statuses || action.statuses.includes(node.status));
  }

  /** Agranda el recuadro y marca los nodos que toca. Se llama fuera de Angular: solo repinta el mapa. */
  private moveMarquee(event: MouseEvent): void {
    if (!this.marquee) {
      return;
    }
    this.marquee.pointerX = event.clientX;
    this.marquee.pointerY = event.clientY;
    const { startX, startY, previousSelection } = this.marquee;
    if (!this.marquee.moved && Math.hypot(event.clientX - startX, event.clientY - startY) < DRAG_THRESHOLD) {
      return;
    }
    this.marquee.moved = true;
    const start = this.toMapPoint(startX, startY);
    const end = this.toMapPoint(event.clientX, event.clientY);
    const box: JmBox = {
      left: Math.min(start.x, end.x),
      top: Math.min(start.y, end.y),
      right: Math.max(start.x, end.x),
      bottom: Math.max(start.y, end.y),
    };
    const touchedNodes = (this.layout?.nodes ?? []).filter(
      (item) =>
        !item.node.virtual &&
        overlaps(box, { left: item.x, top: item.y, right: item.x + item.width, bottom: item.y + item.height }),
    );
    this.selection = new Map([
      ...previousSelection,
      ...touchedNodes.map((item): [string, JmNode] => [item.node.id, item.node]),
    ]);
    this.repaintNextFrame();
  }

  private endMarquee(): void {
    const wasMoved = this.marquee?.moved;
    this.marquee = null;
    if (wasMoved) {
      this.changeSelection(this.selection);
    }
  }

  private moveSort(event: MouseEvent): void {
    if (!this.sort) {
      return;
    }
    if (event.buttons === 0) {
      // Se ha soltado sin que llegara el aviso, por ejemplo fuera de la ventana.
      this.cancelSort();
      return;
    }
    this.sort.pointerX = event.clientX;
    this.sort.pointerY = event.clientY;
    const { startX, startY, moved } = this.sort;
    if (!moved && Math.hypot(event.clientX - startX, event.clientY - startY) >= DRAG_THRESHOLD) {
      this.sort.moved = true;
      this.edgeTimer = setInterval(() => this.scrollAtEdge(), EDGE_INTERVAL);
    }
    this.updateSort();
  }

  private dropNode(): void {
    const sort = this.sort;
    this.cancelSort();
    if (!sort?.moved) {
      return;
    }
    const previousIndex = sort.parent.children.findIndex((child) => child.id === sort.node.id);
    if (previousIndex >= 0 && previousIndex !== sort.index) {
      this.nodeMove.emit({ node: sort.node, parent: sort.parent, previousIndex, index: sort.index });
    }
  }

  /** Lleva la rama junto al ratón y calcula, por su altura, dónde quedaría al soltarla. */
  private updateSort(): void {
    if (!this.sort?.moved) {
      return;
    }
    const { node, parent, pointerX, pointerY, offsetX, offsetY, restLayout } = this.sort;
    const pointer = this.toMapPoint(pointerX, pointerY);
    const restItem = findItem(restLayout, node.id);
    if (restItem) {
      this.layout = moveBranch(restLayout, node, pointer.x - offsetX - restItem.x, pointer.y - offsetY - restItem.y);
    }
    const otherItems = parent.children
      .filter((child) => child.id !== node.id)
      .flatMap((child) => findItem(restLayout, child.id) ?? []);
    const index = otherItems.filter((item) => item.y + item.height / 2 < pointer.y).length;
    this.sort.index = index;
    const isSamePlace = index === parent.children.findIndex((child) => child.id === node.id);
    this.dropLine = isSamePlace ? null : buildDropLine(otherItems[index - 1], otherItems[index]);
  }

  /** Con el ratón cerca del borde de arriba o de abajo, desplaza el mapa hasta que se ve el primero o el último del nivel. */
  private scrollAtEdge(): void {
    if (!this.sort) {
      return;
    }
    const { parent, restLayout } = this.sort;
    const firstItem = findItem(restLayout, parent.children[0].id);
    const lastItem = findItem(restLayout, parent.children[parent.children.length - 1].id);
    const { top, height } = this.host.nativeElement.getBoundingClientRect();
    const pointerTop = this.sort.pointerY - top;
    if (pointerTop < EDGE_SIZE && firstItem && firstItem.y * this.scale + this.translateY < EDGE_SIZE) {
      this.translateY += EDGE_STEP;
    } else if (
      pointerTop > height - EDGE_SIZE &&
      lastItem &&
      (lastItem.y + lastItem.height) * this.scale + this.translateY > height - EDGE_SIZE
    ) {
      this.translateY -= EDGE_STEP;
    } else {
      return;
    }
    this.updateSort();
    this.cdr.markForCheck();
  }

  private stopEdgeScroll(): void {
    if (this.edgeTimer) {
      clearInterval(this.edgeTimer);
      this.edgeTimer = null;
    }
  }

  /** Pasa un punto de la ventana a unidades del mapa. */
  private toMapPoint(clientX: number, clientY: number): { x: number; y: number } {
    const { left, top } = this.host.nativeElement.getBoundingClientRect();
    return { x: (clientX - left - this.translateX) / this.scale, y: (clientY - top - this.translateY) / this.scale };
  }

  private nodeMatches(node: JmNode, term: string): boolean {
    if (node.virtual) {
      return false;
    }
    const inName = this.searchScope !== 'content' && node.file.toLowerCase().includes(term);
    const inContent = this.searchScope !== 'name' && node.status === 'loaded' && contentIncludes(node.content, term);
    return inName || inContent;
  }

  /** Centra el mapa en el resultado actual, sin cambiar el zoom. */
  private focusCurrentMatch(): void {
    const id = this.matches[this.currentMatch];
    const item = this.layout?.nodes.find((n) => n.node.id === id);
    if (!item) {
      return;
    }
    this.centerOn(item.x + item.width / 2, item.y + item.height / 2);
  }

  /** Mueve el mapa para que el punto (x, y) del dibujo quede en el centro, sin cambiar el zoom. */
  private centerOn(x: number, y: number): void {
    const rect = this.host.nativeElement.getBoundingClientRect();
    this.translateX = rect.width / 2 - x * this.scale;
    this.translateY = rect.height / 2 - y * this.scale;
  }

  private relayout(): void {
    const root = this.viewRoot;
    this.layout = root ? computeLayout(root, this.resolved.layout, this.collapsed, this.resolved.theme.fontSize, this.iconOf) : null;
    if (this.sort && this.layout) {
      this.sort.restLayout = this.layout;
      this.updateSort();
    }
  }

  private afterRootChange(): void {
    this.clearSelection();
    this.resetView();
    if (this.searchText) {
      this.search(this.searchText);
    } else {
      this.relayout();
    }
  }

  private applyTheme(): void {
    const style = this.host.nativeElement.style;
    for (const [name, value] of Object.entries(themeToCssVars(this.resolved.theme))) {
      style.setProperty(name, value);
    }
  }
}

/** Busca un nodo por id en el árbol. */
function findNode(node: JmNode, id: string): JmNode | null {
  if (node.id === id) {
    return node;
  }
  for (const child of node.children) {
    const found = findNode(child, id);
    if (found) {
      return found;
    }
  }
  return null;
}

function findItem(layout: JmLayout, id: string): JmLayoutNode | undefined {
  return layout.nodes.find((item) => item.node.id === id);
}

/** Busca el padre de un nodo. */
function findParent(node: JmNode, id: string): JmNode | null {
  if (node.children.some((child) => child.id === id)) {
    return node;
  }
  for (const child of node.children) {
    const found = findParent(child, id);
    if (found) {
      return found;
    }
  }
  return null;
}

/** Línea entre dos nodos seguidos del mismo nivel. En los extremos solo hay uno. */
function buildDropLine(previousItem: JmLayoutNode | undefined, nextItem: JmLayoutNode | undefined): JmDropLine | null {
  const referenceItem = previousItem ?? nextItem;
  if (!referenceItem) {
    return null;
  }
  const start = previousItem ? previousItem.y + previousItem.height : referenceItem.y - 2 * DROP_LINE_GAP;
  const end = nextItem ? nextItem.y : start + 2 * DROP_LINE_GAP;
  return { x: referenceItem.x, y: (start + end) / 2, width: referenceItem.width };
}

/** True si algún nombre de propiedad o valor (texto, número o booleano) del JSON contiene `term` (ya en minúsculas). */
function contentIncludes(value: unknown, term: string): boolean {
  if (value === null || value === undefined) {
    return false;
  }
  if (typeof value !== 'object') {
    return String(value).toLowerCase().includes(term);
  }
  if (Array.isArray(value)) {
    return value.some((item) => contentIncludes(item, term));
  }
  return Object.entries(value).some(([key, item]) => key.toLowerCase().includes(term) || contentIncludes(item, term));
}

/** Si dos cajas se tocan. */
function overlaps(a: JmBox, b: JmBox): boolean {
  return a.left <= b.right && b.left <= a.right && a.top <= b.bottom && b.top <= a.bottom;
}
