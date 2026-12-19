import { HttpClient } from '@angular/common/http';
import { DemoDesktopBridge } from './models/desktop-bridge.model';
import { csvToDocuments } from './csv-import';
import { Component, ElementRef, HostListener, OnInit, ViewChild } from '@angular/core';
import {
  JmBrokenReference,
  JmMapConfig,
  JmNode,
  JmNodeAction,
  JmNodeActionEvent,
  JmReferenceRule,
  JsonMapComponent,
  JsonTreeBuilder,
  JsonTreeLoaderService,
  buildMapReport,
  compileRules,
  composeNode,
  findBrokenReferences,
  reportToHtml,
} from '@robequiron/json-map';
import { JsonViewerComponent } from '@robequiron/json-viewer';
import { DEMO_RULES } from './demo-rules';
import { DEMO_THEMES } from './demo-themes';
import { DemoMenu, DemoMenuItem } from './models/demo-menu.model';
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
/** Origen y raíz del ejemplo de assets (y de "Volver al ejemplo"). */
const DEFAULT_BASE_URL = 'assets/config/';
const DEFAULT_ROOT_FILE = 'widget.config.json';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})
export class AppComponent implements OnInit {
  @ViewChild(JsonMapComponent) map?: JsonMapComponent;
  /** Visor del diálogo de edición; se usa para entrar directamente en modo edición. */
  @ViewChild('editViewer') editViewer?: JsonViewerComponent;
  /** Visor de las reglas en el diálogo de Herramientas → Reglas. */
  @ViewChild('rulesViewer') rulesViewer?: JsonViewerComponent;
  /** Visor del JSON del item en el panel derecho; busca lo mismo que el buscador del mapa. */
  @ViewChild('contentViewer') contentViewer?: JsonViewerComponent;
  /** Selector de carpeta oculto que abre Archivo → Abrir carpeta de JSON…. */
  @ViewChild('folderInput') folderInput?: ElementRef<HTMLInputElement>;
  /** Selector de fichero oculto que abre Archivo → Importar CSV…. */
  @ViewChild('csvInput') csvInput?: ElementRef<HTMLInputElement>;

  readonly themes = DEMO_THEMES;
  /** Origen de los JSON: una URL (servidor o assets) o una carpeta del ordenador. */
  source: 'url' | 'folder' = 'url';
  baseUrl = DEFAULT_BASE_URL;
  rootFile = DEFAULT_ROOT_FILE;
  /** True si lo que se ve es el bosque "#" (Todos los JSON o Importar CSV); Recargar vuelve a él. */
  forest = false;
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
  /**
   * Opciones del desplegable Raíz como objetos { label, value }. Con un array de textos y scroll virtual,
   * el filtro de p-dropdown (PrimeNG 15.4.1) no mostraba bien los resultados.
   */
  folderOptions: { label: string; value: string }[] = [];
  theme: DemoTheme = DEMO_THEMES[0];
  /** Niveles desplegados al cargar; null = todo. */
  expandDepth: number | null = null;
  mapConfig: JmMapConfig = {};
  tree: JmNode | null = null;
  /** Árbol tal como llegó, con los aislados. `tree` es lo que se dibuja (sin ellos si están ocultos). */
  fullTree: JmNode | null = null;
  /** Ver → Mostrar ficheros aislados. Con false, la vista "#" no dibuja los aislados (el PDF sí los incluye). */
  showIsolated = true;
  /** Herramientas → Referencias rotas: ficheros que alguien nombra y no se han podido cargar. */
  brokenRefs: JmBrokenReference[] = [];
  /**
   * Cuántas veces aparece cada fichero en el árbol completo, como hijo de otro (panel derecho →
   * Repeticiones). Se calcula una vez al cargar el árbol.
   */
  usageByFile = new Map<string, number>();
  selected: JmNode | null = null;
  loading = false;
  error: string | null = null;
  /** Ancho del panel de la derecha; se cambia arrastrando su borde. */
  panelWidth = PANEL_WIDTH;
  resizing = false;
  /** Último texto buscado en el mapa; se busca también en el visor del panel al abrir un item. */
  mapSearch = '';
  /** Menú de la barra que está abierto (por su texto), o null. */
  openMenu: string | null = null;
  /** Visor que se muestra a pantalla completa, o null. */
  expanded: 'content' | 'config' | 'rules' | 'edit' | 'compose' | 'about' | 'broken' | null = null;
  /** Versión de la demo, para Ayuda → Acerca de. */
  readonly demoVersion = '0.3.0';
  /** JSON compuesto (con todos sus hijos) del último item sobre el que se pulsó la acción compose. */
  composed: unknown = null;

  private folderContents: Record<string, unknown> = {};
  private resizeStartX = 0;
  private resizeStartWidth = 0;

  /** Ruta de las reglas guardadas en la app de escritorio, o null si se usan las originales. */
  savedRulesPath: string | null = null;
  /** Puente con Electron (electron/preload.js). undefined en el navegador. */
  readonly desktop = (window as unknown as { jsonMapDesktop?: DemoDesktopBridge }).jsonMapDesktop;

  constructor(private readonly loader: JsonTreeLoaderService, private readonly http: HttpClient) {}

  ngOnInit(): void {
    this.updateConfig();
    this.loadRules();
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
        this.startEdit();
        break;
      case 'copy':
        navigator.clipboard?.writeText(node.file).catch(() => undefined);
        break;
      case 'compose': {
        // composeNode sustituye cada referencia por el contenido de su fichero, hasta el final.
        // Se muestra en el visor a pantalla completa, sin abrir otra ventana.
        this.selected = node;
        this.composed = composeNode(node);
        this.expanded = 'compose';
        break;
      }
    }
  }

  /**
   * Lee las reglas de assets/rules.json y recarga el árbol con ellas.
   * Si el fichero no se puede leer o no es válido, avisa y usa las de demo-rules.ts.
   */
  /**
   * Al arrancar: en la app de escritorio, si hay reglas guardadas y son válidas, se usan esas; si no (o en
   * el navegador), las originales de assets/rules.json.
   */
  loadRules(): void {
    if (!this.desktop) {
      this.loadRulesFile();
      return;
    }
    this.desktop.loadRules().then(
      (saved) => {
        const problem = saved ? this.checkRules(saved.rules) : 'sin reglas guardadas';
        if (!saved || problem) {
          if (saved) {
            console.warn(`[json-map demo] Las reglas guardadas (${saved.path}) no son válidas: ${problem} Se usan las originales.`);
          }
          this.loadRulesFile();
          return;
        }
        this.rules = saved.rules as JmReferenceRule[];
        this.savedRulesPath = saved.path;
        this.rulesError = null;
        this.reload();
      },
      () => this.loadRulesFile(),
    );
  }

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
    this.forest = false;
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
    this.forest = true;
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
    this.folderOptions = this.folderFiles.map((f) => ({ label: f, value: f }));
    this.rootFile = this.folderFiles.includes(this.rootFile) ? this.rootFile : this.folderFiles[0];
    this.source = 'folder';
    input.value = '';
    this.loadFromFolder();
  }

  /**
   * Importa la configuración del servidor desde un CSV (una fila por fichero, el JSON escapado en una
   * columna) y muestra todos los ficheros con la raíz virtual "#". Formatos: ver csv-import.ts.
   */
  async onCsvSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    const contents = csvToDocuments(await file.text(), this.documentNameKey, this.documentValueKey);
    if (Object.keys(contents).length === 0) {
      this.setError(new Error(`El CSV ${file.name} no tiene ficheros que se puedan leer (mira la consola).`));
      return;
    }
    this.folderContents = contents;
    this.folderFiles = Object.keys(contents).sort();
    this.folderOptions = this.folderFiles.map((f) => ({ label: f, value: f }));
    this.rootFile = this.folderFiles.includes(this.rootFile) ? this.rootFile : this.folderFiles[0];
    this.source = 'folder';
    this.loadAll();
  }

  /**
   * Cambio en el desplegable Raíz. Con un fichero elegido, lo muestra como raíz; al limpiarlo con la X
   * (showClear) no queda ninguno elegido y se muestran todos los JSON con la raíz "#".
   */
  onRootSelect(): void {
    if (this.rootFile) {
      this.loadFromFolder();
    } else {
      this.loadAll();
    }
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

  /**
   * Botón "Volver al ejemplo": deja la carpeta o el CSV y carga el ejemplo de assets con su raíz.
   * Sin esto, se pedía al servidor el fichero elegido en el CSV, que no está en assets, y daba error.
   */
  backToExample(): void {
    this.folderContents = {};
    this.folderFiles = [];
    this.folderOptions = [];
    this.baseUrl = DEFAULT_BASE_URL;
    this.rootFile = DEFAULT_ROOT_FILE;
    this.loadFromUrl();
  }

  /** Vuelve a cargar lo que se está viendo: el bosque "#", la carpeta/CSV con su raíz, o la URL. */
  reload(): void {
    if (this.forest) {
      this.loadAll();
    } else if (this.source === 'folder') {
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
    // En la app de escritorio, las reglas válidas se guardan en disco y se usan al volver a abrirla.
    this.desktop?.saveRules(this.rules).then(
      (path) => (this.savedRulesPath = path),
      (e: unknown) => (this.rulesError = `No se han podido guardar las reglas: ${e instanceof Error ? e.message : e}`),
    );
  }

  /**
   * Vuelve a las reglas originales de assets/rules.json. En la app de escritorio, además borra las
   * guardadas, así que al volver a abrirla también se usan las originales.
   */
  resetRules(): void {
    const done = (): void => {
      this.savedRulesPath = null;
      this.loadRulesFile();
    };
    if (this.desktop) {
      this.desktop.resetRules().then(done, done);
    } else {
      done();
    }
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

  /** Esc cierra, por orden: el diálogo a pantalla completa, el menú Herramientas o el panel derecho. */
  @HostListener('document:keydown.escape')
  closeExpanded(): void {
    if (this.expanded || this.openMenu) {
      this.expanded = null;
      this.openMenu = null;
      return;
    }
    this.closePanel();
  }

  /** Cierra el panel derecho quitando la selección; se vuelve a abrir al hacer clic en un item. */
  closePanel(): void {
    this.selected = null;
  }

  /**
   * Barra de menús. Tiene la forma de la plantilla de menús de Electron, así que al pasar a Electron
   * se puede construir el menú nativo a partir de este mismo array.
   */
  get menus(): DemoMenu[] {
    return [
      {
        label: 'Archivo',
        submenu: [
          { label: 'Abrir carpeta de JSON…', click: () => this.folderInput?.nativeElement.click() },
          { label: 'Importar CSV…', click: () => this.csvInput?.nativeElement.click() },
          { label: 'Todos los JSON (#)', click: () => this.loadAll() },
          { type: 'separator' },
          { label: 'Exportar a PDF…', click: () => this.exportPdf() },
          { type: 'separator' },
          { label: 'Recargar', click: () => this.reload() },
        ],
      },
      {
        label: 'Ver',
        submenu: [
          { label: 'Expandir todo', click: () => this.expandAll() },
          { label: 'Centrar nodo principal', click: () => this.map?.centerRoot() },
          { label: 'Restablecer vista', click: () => this.resetView() },
          { type: 'separator' },
          {
            label: `Mostrar ficheros aislados${this.isolatedCount ? ` (${this.isolatedCount})` : ''}`,
            type: 'checkbox',
            checked: this.showIsolated,
            click: () => this.toggleIsolated(),
          },
          { type: 'separator' },
          ...[null, 1, 2].map(
            (depth): DemoMenuItem => ({
              label: depth === null ? 'Desplegar todo al cargar' : `Desplegar ${depth} nivel${depth > 1 ? 'es' : ''} al cargar`,
              type: 'radio',
              checked: this.expandDepth === depth,
              click: () => this.setExpandDepth(depth),
            }),
          ),
          { type: 'separator' },
          ...this.themes.map(
            (t): DemoMenuItem => ({
              label: `Tema: ${t.name}`,
              type: 'radio',
              checked: this.theme === t,
              click: () => this.setTheme(t),
            }),
          ),
        ],
      },
      {
        label: 'Herramientas',
        alert: !!this.rulesError,
        submenu: [
          // Input [config] es para la demo web (showcase de la librería); en la app de escritorio no hace falta.
          ...(this.desktop ? [] : [{ label: 'Input [config]', click: () => this.openTool('config') }]),
          {
            label: `Referencias rotas (${this.brokenRefs.length})`,
            alert: this.brokenRefs.length > 0,
            click: () => (this.expanded = 'broken'),
          },
          { label: this.rulesError ? 'Reglas (con error)' : 'Reglas', alert: !!this.rulesError, click: () => this.openTool('rules') },
        ],
      },
      {
        label: 'Ayuda',
        submenu: [
          {
            label: 'Documentación (README)',
            click: () => window.open('https://github.com/robequiron/json-map#readme', '_blank'),
          },
          { type: 'separator' },
          { label: 'Acerca de json-map', click: () => (this.expanded = 'about') },
        ],
      },
    ];
  }

  /**
   * `menus` se construye de nuevo en cada detección de cambios. Sin trackBy, Angular recrearía los botones
   * cada vez, y el clic se perdería porque el botón que recibe el mousedown ya no es el que recibe el mouseup.
   */
  trackMenu(_: number, menu: DemoMenu): string {
    return menu.label;
  }

  trackMenuItem(index: number, item: DemoMenuItem): string {
    return `${index}:${item.label ?? item.type}`;
  }

  /**
   * Exporta el mapa a PDF: el dibujo tal como se ve (toSvg) y el informe con los ficheros, sus
   * relaciones y los aislados (buildMapReport). Abre el diálogo de impresión del navegador, donde se
   * elige "Guardar como PDF". En Electron se cambiará por webContents.printToPDF con el mismo HTML.
   */
  exportPdf(): void {
    if (!this.tree) {
      return;
    }
    // El informe usa el árbol completo: los aislados se marcan en él aunque estén ocultos en el mapa.
    const html = reportToHtml(buildMapReport(this.fullTree ?? this.tree), {
      title: `Mapa de ${this.tree.file === '#' ? 'todos los JSON (#)' : this.tree.file}`,
      svg: this.map?.toSvg(),
    });
    // Se imprime desde un iframe oculto para no abrir otra ventana (los bloqueadores de ventanas no la frenan).
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    if (!doc || !frame.contentWindow) {
      frame.remove();
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    frame.contentWindow.onafterprint = () => frame.remove();
    setTimeout(() => frame.contentWindow?.print(), 100);
  }

  toggleMenu(label: string): void {
    this.openMenu = this.openMenu === label ? null : label;
  }

  /** Con un menú abierto, pasar el ratón por otro lo abre, como en una barra de menús normal. */
  hoverMenu(label: string): void {
    if (this.openMenu) {
      this.openMenu = label;
    }
  }

  runMenuItem(item: DemoMenuItem): void {
    this.openMenu = null;
    item.click?.();
  }

  setTheme(theme: DemoTheme): void {
    this.theme = theme;
    this.updateConfig();
  }

  setExpandDepth(depth: number | null): void {
    this.expandDepth = depth;
    this.updateConfig();
  }

  /** Abre una herramienta (Config o Reglas) en el diálogo a pantalla completa. */
  openTool(tool: 'config' | 'rules'): void {
    this.expanded = tool;
  }

  /** Cierra el menú abierto al hacer clic en cualquier otro sitio. */
  @HostListener('document:click')
  closeMenus(): void {
    this.openMenu = null;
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

  /**
   * Enlace "Ruta en el padre" del panel: abre el fichero padre en el panel, lo selecciona y centra en el
   * mapa, y marca en el visor la línea que nombra al hijo (su valor en esa ruta).
   */
  goToParentRef(child: JmNode): void {
    const parent = this.tree ? findParent(this.tree, child) : null;
    if (!parent || !child.reference) {
      return;
    }
    const raw = valueAt(parent.content, child.reference.segments);
    this.selected = parent;
    if (this.expanded === 'content' && parent.status !== 'loaded') {
      this.expanded = null;
    }
    this.map?.focusNode(parent.id);
    setTimeout(() => this.contentViewer?.search(typeof raw === 'string' ? raw : child.file));
  }

  /** El buscador del mapa ha cambiado: se repite la búsqueda en el visor del item abierto. */
  onMapSearch(text: string): void {
    this.mapSearch = text;
    this.contentViewer?.search(text);
  }

  onNodeSelect(node: JmNode): void {
    this.selected = node;
    // Al abrir un item con una búsqueda activa, el visor marca dónde está el texto dentro del JSON.
    if (this.mapSearch.trim()) {
      setTimeout(() => this.contentViewer?.search(this.mapSearch));
    }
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
    this.fullTree = tree;
    // Con una carpeta o un CSV se conocen todos los nombres, así que se busca el más parecido a cada uno.
    this.usageByFile = countUsages(tree);
    this.brokenRefs = findBrokenReferences(tree, this.source === 'folder' ? this.folderFiles : []);
    this.applyIsolatedFilter();
    this.loading = false;
  }

  /**
   * Abre el item seleccionado en el visor de edición (acción "edit" o botón Editar de la vista de lectura).
   * Solo los ficheros cargados se pueden editar; los cambios se quedan en memoria.
   */
  startEdit(): void {
    if (this.selected?.status !== 'loaded') {
      return;
    }
    this.expanded = 'edit';
    // Espera a que se pinte el visor del diálogo y lo pone en modo edición.
    setTimeout(() => this.editViewer?.edit());
  }

  /** Porcentaje entero para la tabla de referencias rotas. */
  percent(value: number | undefined): string {
    return value === undefined ? '' : `${Math.round(value * 100)} %`;
  }

  /** Marca o desmarca Ver → Mostrar ficheros aislados y vuelve a dibujar el mapa. */
  toggleIsolated(): void {
    this.showIsolated = !this.showIsolated;
    this.applyIsolatedFilter();
  }

  /** Cuántos aislados cuelgan de "#" en el árbol cargado (0 si no es la vista "#"). */
  get isolatedCount(): number {
    return this.fullTree?.virtual ? this.fullTree.children.filter((child) => child.isolated).length : 0;
  }

  /**
   * Solo actúa en la vista "#": sin los aislados, los quita de los hijos de la raíz. Se crea un objeto
   * nuevo para que el mapa detecte el cambio; el árbol completo se guarda en `fullTree`.
   */
  private applyIsolatedFilter(): void {
    const full = this.fullTree;
    if (!full || this.showIsolated || !full.virtual || this.isolatedCount === 0) {
      this.tree = full;
      return;
    }
    this.tree = { ...full, children: full.children.filter((child) => !child.isolated) };
  }

  private setError(e: unknown): void {
    this.loading = false;
    this.error = e instanceof Error ? e.message : String(e);
  }
}

/** Busca el item del que cuelga `child` (null si es la raíz). */
function findParent(node: JmNode, child: JmNode): JmNode | null {
  for (const candidate of node.children) {
    if (candidate === child || candidate.id === child.id) {
      return node;
    }
    const found = findParent(candidate, child);
    if (found) {
      return found;
    }
  }
  return null;
}

/** Valor de un JSON en una ruta de claves e índices (undefined si no existe). */
function valueAt(json: unknown, segments: (string | number)[]): unknown {
  let current = json;
  for (const segment of segments) {
    if (current === null || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string | number, unknown>)[segment];
  }
  return current;
}

/** Cuenta, para cada fichero, cuántas veces cuelga de otro en el árbol (la raíz no cuenta). */
function countUsages(root: JmNode): Map<string, number> {
  const usageByFile = new Map<string, number>();
  const walk = (node: JmNode): void => {
    for (const child of node.children) {
      usageByFile.set(child.file, (usageByFile.get(child.file) ?? 0) + 1);
      walk(child);
    }
  };
  walk(root);
  return usageByFile;
}
