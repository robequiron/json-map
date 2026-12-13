import { HttpClient } from '@angular/common/http';
import { Component, HostListener, OnInit, ViewChild } from '@angular/core';
import {
  JmMapConfig,
  JmNode,
  JmNodeAction,
  JmNodeActionEvent,
  JmReferenceRule,
  JsonMapComponent,
  JsonTreeBuilder,
  JsonTreeLoaderService,
  compileRules,
  composeNode,
} from '@robequiron/json-map';
import { JsonViewerComponent } from '@robequiron/json-viewer';
import { DEMO_RULES } from './demo-rules';
import { DEMO_THEMES } from './demo-themes';
import { DemoTheme } from './models/demo-theme.model';

/** Ancho inicial y límites del panel de la derecha, en px. */
const PANEL_WIDTH = 380;
const PANEL_MIN_WIDTH = 280;
const MAP_MIN_WIDTH = 240;

/**
 * Demo de @robequiron/json-map.
 *
 * Muestra el uso normal: la app carga el árbol con el servicio y se lo pasa al mapa por
 * `[data]`, junto con `[config]`. Al hacer clic en un nodo (`nodeSelect`) se ve su JSON a la derecha.
 */
@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})
export class AppComponent implements OnInit {
  @ViewChild(JsonMapComponent) map?: JsonMapComponent;
  /** Visor del diálogo de edición; se usa para entrar directamente en modo edición. */
  @ViewChild('editViewer') editViewer?: JsonViewerComponent;

  readonly themes = DEMO_THEMES;
  /** Origen de los JSON: una URL (servidor o assets) o una carpeta del ordenador. */
  source: 'url' | 'folder' = 'url';
  baseUrl = 'assets/config/';
  rootFile = 'widget.config.json';
  /** Fichero con las reglas para reconocer referencias. Se lee al arrancar. */
  readonly rulesUrl = 'assets/rules.json';
  /** Reglas que se pasan al servicio en cada carga; se editan en el panel "Reglas". */
  rules: JmReferenceRule[] = DEMO_RULES;
  rulesError: string | null = null;
  /**
   * Respuesta de ejemplo del backend con todos los JSON en un array, para el botón "Todos (#)".
   * Cada elemento: { "prop": "nombre.json", "value": { …contenido… } }.
   */
  readonly documentsUrl = 'assets/documents.json';
  /** Propiedad de cada elemento con el nombre que identifica el JSON. Cámbiala si el backend usa otra. */
  documentNameKey = 'prop';
  /** Propiedad de cada elemento con el contenido del JSON. */
  documentValueKey = 'value';
  /** Fichero con las acciones que aparecen encima de cada nodo. Se lee al arrancar. */
  readonly actionsUrl = 'assets/node-actions.json';
  /** Lo que se pasa al input `actions` del mapa. */
  nodeActions: JmNodeAction[] = [];
  /** Texto con la última acción recibida por `nodeAction`, para verlo en el panel. */
  lastAction: string | null = null;
  /** Ficheros de la carpeta elegida, por ruta relativa. */
  folderFiles: string[] = [];
  theme: DemoTheme = DEMO_THEMES[0];
  /** Niveles desplegados al cargar; null = todo. */
  expandDepth: number | null = null;
  mapConfig: JmMapConfig = {};
  tree: JmNode | null = null;
  selected: JmNode | null = null;
  loading = false;
  error: string | null = null;
  /** Ancho del panel de la derecha; se cambia arrastrando su borde. */
  panelWidth = PANEL_WIDTH;
  resizing = false;
  /** Visor que se muestra a pantalla completa, o null. */
  expanded: 'content' | 'config' | 'rules' | 'edit' | null = null;

  private folderContents: Record<string, unknown> = {};
  private resizeStartX = 0;
  private resizeStartWidth = 0;

  constructor(private readonly loader: JsonTreeLoaderService, private readonly http: HttpClient) {}

  ngOnInit(): void {
    this.updateConfig();
    this.loadRulesFile();
    this.loadActionsFile();
  }

  /** Lee las acciones de los nodos de assets/node-actions.json. Sin el fichero, el mapa no muestra acciones. */
  loadActionsFile(): void {
    this.http.get<JmNodeAction[]>(this.actionsUrl).subscribe({
      next: (actions) => (this.nodeActions = Array.isArray(actions) ? actions : []),
      error: (e: unknown) => {
        console.warn(`[json-map demo] No se ha podido leer ${this.actionsUrl}. El mapa se muestra sin acciones.`, e);
        this.nodeActions = [];
      },
    });
  }

  /**
   * Lo que haría una aplicación con (nodeAction): mira action.name y decide qué hacer.
   * Aquí es donde, más adelante, se abrirá el diálogo con el generador de widgets.
   */
  onNodeAction(event: JmNodeActionEvent): void {
    const { action, node } = event;
    this.lastAction = `${action.name} → ${node.file}`;
    console.log('[json-map demo] nodeAction', event);
    switch (action.name) {
      case 'view':
        this.selected = node;
        this.expanded = 'content';
        break;
      case 'edit':
        this.selected = node;
        this.expanded = 'edit';
        // Espera a que se pinte el visor del diálogo y lo pone en modo edición.
        setTimeout(() => this.editViewer?.edit());
        break;
      case 'copy':
        navigator.clipboard?.writeText(node.file).catch(() => undefined);
        break;
      case 'compose': {
        // composeNode sustituye cada referencia por el contenido de su fichero, hasta el final.
        const composed = composeNode(node);
        const blob = new Blob([JSON.stringify(composed, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        // Se libera el enlace un poco después, cuando la pestaña ya lo ha cargado.
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        break;
      }
    }
  }

  /**
   * Lee las reglas de assets/rules.json y recarga el árbol con ellas.
   * Si el fichero no se puede leer o no es válido, avisa y usa las de demo-rules.ts.
   */
  loadRulesFile(): void {
    this.http.get<unknown>(this.rulesUrl).subscribe({
      next: (value) => {
        const problem = this.checkRules(value);
        if (problem) {
          console.warn(`[json-map demo] ${this.rulesUrl} no es válido: ${problem} Se usan las reglas de reserva de demo-rules.ts.`, value);
        }
        this.rules = problem ? DEMO_RULES : (value as JmReferenceRule[]);
        this.rulesError = problem ? `${this.rulesUrl}: ${problem} Se usan las reglas por defecto.` : null;
        this.reload();
      },
      error: (e: unknown) => {
        console.warn(`[json-map demo] No se ha podido leer ${this.rulesUrl} (no existe o no es un JSON válido). Se usan las reglas de reserva de demo-rules.ts.`, e);
        this.rules = DEMO_RULES;
        this.rulesError = `No se ha podido leer ${this.rulesUrl}. Se usan las reglas por defecto.`;
        this.reload();
      },
    });
  }

  /** Uso normal de la librería: el servicio descarga los JSON y el árbol se pasa al mapa. */
  loadFromUrl(): void {
    this.source = 'url';
    this.startLoading();
    this.loader.loadTree(this.rootFile, { baseUrl: this.baseUrl, rules: this.rules }).subscribe({
      next: (tree) => this.setTree(tree),
      error: (e: unknown) => this.setError(e),
    });
  }

  /**
   * Muestra todos los JSON colgando de una raíz virtual "#": los que nadie referencia, cada uno con sus
   * hijos, y los aislados marcados. Con una carpeta abierta usa sus ficheros; si no, la respuesta de
   * ejemplo del backend (assets/documents.json), igual que haría la aplicación con la de verdad.
   */
  loadAll(): void {
    this.startLoading();
    const options = { rules: this.rules, nameKey: this.documentNameKey, valueKey: this.documentValueKey };
    if (this.source === 'folder') {
      this.loader.loadForest(this.folderContents, options).subscribe({
        next: (tree) => this.setTree(tree),
        error: (e: unknown) => this.setError(e),
      });
      return;
    }
    this.http.get<unknown>(this.documentsUrl).subscribe({
      next: (documents) =>
        this.loader.loadForest(documents, options).subscribe({
          next: (tree) => this.setTree(tree),
          error: (e: unknown) => this.setError(e),
        }),
      error: (e: unknown) => this.setError(e),
    });
  }

  /** Lee una carpeta de JSON del ordenador. Los ficheros no salen del navegador. */
  async onFolderSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []).filter((f) => f.name.endsWith('.json'));
    if (files.length === 0) {
      return;
    }
    const contents: Record<string, unknown> = {};
    for (const file of files) {
      // Ruta relativa a la carpeta elegida, sin el nombre de la propia carpeta.
      const path = (file.webkitRelativePath || file.name).split('/').slice(1).join('/') || file.name;
      try {
        contents[path] = JSON.parse(await file.text());
      } catch {
        // Un fichero que no es JSON válido se ignora; si alguien lo referencia, saldrá como error.
      }
    }
    this.folderContents = contents;
    this.folderFiles = Object.keys(contents).sort();
    this.rootFile = this.folderFiles.includes(this.rootFile) ? this.rootFile : this.folderFiles[0];
    this.source = 'folder';
    input.value = '';
    this.loadFromFolder();
  }

  /** Igual que el servicio, pero leyendo de la carpeta en lugar de por HTTP. */
  loadFromFolder(): void {
    this.startLoading();
    const builder = new JsonTreeBuilder({ baseUrl: '', rules: this.rules }, async (path) => {
      if (!(path in this.folderContents)) {
        throw new Error(`No está en la carpeta: ${path}`);
      }
      return this.folderContents[path];
    });
    builder.build(this.rootFile).then(
      (tree) => this.setTree(tree),
      (e: unknown) => this.setError(e),
    );
  }

  reload(): void {
    if (this.source === 'folder') {
      this.loadFromFolder();
    } else {
      this.loadFromUrl();
    }
  }

  /**
   * Se llama al aplicar las reglas editadas en el visor. Si son válidas, se usan y se recarga el árbol;
   * si no, se muestra el error y se siguen usando las anteriores.
   */
  onRulesEdit(value: unknown): void {
    const problem = this.checkRules(value);
    if (problem) {
      this.rulesError = problem;
      return;
    }
    this.rulesError = null;
    this.rules = value as JmReferenceRule[];
    this.reload();
  }

  /** Descarta los cambios hechos en el visor y vuelve a leer rules.json. */
  resetRules(): void {
    this.loadRulesFile();
  }

  /** Crea un objeto nuevo para que el mapa detecte el cambio en su input `config`. */
  updateConfig(): void {
    const base = this.theme.config;
    this.mapConfig =
      this.expandDepth === null ? base : { ...base, layout: { ...base.layout, initialExpandDepth: this.expandDepth } };
  }

  onResizeStart(event: MouseEvent): void {
    event.preventDefault();
    this.resizing = true;
    this.resizeStartX = event.clientX;
    this.resizeStartWidth = this.panelWidth;
  }

  @HostListener('window:mousemove', ['$event'])
  onResizeMove(event: MouseEvent): void {
    if (!this.resizing) {
      return;
    }
    // El borde está a la izquierda del panel: mover el ratón a la izquierda lo ensancha.
    const max = window.innerWidth - MAP_MIN_WIDTH;
    const width = this.resizeStartWidth + (this.resizeStartX - event.clientX);
    this.panelWidth = Math.min(max, Math.max(PANEL_MIN_WIDTH, width));
  }

  @HostListener('window:mouseup')
  onResizeEnd(): void {
    this.resizing = false;
  }

  resetPanelWidth(): void {
    this.panelWidth = PANEL_WIDTH;
  }

  @HostListener('document:keydown.escape')
  closeExpanded(): void {
    this.expanded = null;
  }

  /**
   * Se llama al aplicar el JSON editado. Solo cambia la copia en memoria del item: los ficheros
   * del servidor no se tocan. Una aplicación real lo guardaría aquí (por ejemplo, con un PUT).
   */
  onContentEdit(value: unknown): void {
    if (!this.selected) {
      return;
    }
    this.selected.content = value;
    this.selected = { ...this.selected };
    this.lastAction = `edit → ${this.selected.file} (cambiado en memoria)`;
    console.log('[json-map demo] JSON editado', this.selected.file, value);
    this.expanded = null;
  }

  onNodeSelect(node: JmNode): void {
    this.selected = node;
    if (this.expanded === 'content' && node.status !== 'loaded') {
      this.expanded = null;
    }
  }

  expandAll(): void {
    this.map?.expandAll();
  }

  resetView(): void {
    this.map?.resetView();
  }

  get summary(): string {
    if (!this.tree) {
      return '';
    }
    const count: Record<string, number> = { loaded: 0, error: 0, cycle: 0, 'max-depth': 0 };
    const walk = (n: JmNode): void => {
      count[n.status]++;
      n.children.forEach(walk);
    };
    walk(this.tree);
    return `${count['loaded']} cargados · ${count['error']} con error · ${count['cycle']} en bucle`;
  }

  get configPreview(): JmMapConfig {
    return this.mapConfig;
  }

  /** Devuelve un mensaje si las reglas no son válidas, o null si lo son. */
  private checkRules(value: unknown): string | null {
    if (!Array.isArray(value)) {
      return 'Las reglas tienen que ser un array.';
    }
    const wrong = value.findIndex(
      (r) => !r || typeof r !== 'object' || typeof r.id !== 'string' || typeof r.valuePattern !== 'string',
    );
    if (wrong >= 0) {
      return `La regla ${wrong} necesita al menos "id" y "valuePattern" de tipo texto.`;
    }
    try {
      compileRules(value as JmReferenceRule[]);
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
    return null;
  }

  private startLoading(): void {
    this.loading = true;
    this.error = null;
    this.selected = null;
  }

  private setTree(tree: JmNode): void {
    this.tree = tree;
    this.loading = false;
  }

  private setError(e: unknown): void {
    this.loading = false;
    this.error = e instanceof Error ? e.message : String(e);
  }
}
