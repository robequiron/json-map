import { HttpClient } from '@angular/common/http';
import { DemoDesktopBridge } from './models/desktop-bridge.model';
import { csvToDocuments, serverCsvDefaults, updateCsvText, serverCsvSchemaByFile, serverCsvSchemas } from './csv-import';
import { validateAgainstSchema } from './schema-validate';
import { DemoCsvSchema, DemoExtractTarget, DemoFileUsage, DemoJsonDocDirty, DemoNewCsvFile, DemoSchemaIssue, DemoUndoStep } from './models/csv-file.model';
import { Component, ElementRef, HostListener, OnInit, ViewChild } from '@angular/core';
import {
  JmBrokenReference,
  JmMapConfig,
  JmNode,
  JmNodeAction,
  JmNodeActionEvent,
  JmNodeIcon,
  JmSelectionActionEvent,
  JmNodeMoveEvent,
  JmReferenceRule,
  JsonMapComponent,
  JsonTreeBuilder,
  JsonTreeLoaderService,
  buildMapReport,
  compileRules,
  composeRegions,
  compileRenames,
  renameKeys,
  JmRenameChange,
  findReferences,
  composeNode,
  buildParentsTree,
  findBrokenReferences,
  reportToHtml,
} from '@robequiron/json-map';
import { JsonViewerComponent, JvLineAction, JvLineActionEvent, JvRegion, JvSchema } from '@robequiron/json-viewer';
import { ConfirmationService } from 'primeng/api';
import { DEMO_RULES } from './demo-rules';
import { DEMO_THEMES } from './demo-themes';
import { DemoSettings } from './models/demo-settings.model';
import { loadSettings, storeSettings } from './settings-storage';
import { DemoMenu, DemoMenuItem } from './models/demo-menu.model';
import { DemoTheme } from './models/demo-theme.model';
import { DemoIconChoice } from './models/icon-choice.model';
import { iconFontCss, loadNodeIcons, storeNodeIcons } from './node-icons-storage';
import workspacePackage from '../../../../package.json';

/** Ancho inicial y límites del panel de la derecha, en px. */
const PANEL_WIDTH = 380;
const PANEL_MIN_WIDTH = 280;
const MAP_MIN_WIDTH = 240;

/** Acciones comunes de los nodos seleccionados (input `selectionActions` del mapa). */
const SELECTION_ACTIONS: JmNodeAction[] = [
  { name: 'icon', icon: 'pi pi-palette', text: 'Icono', title: 'Poner o quitar el icono de los ficheros seleccionados' },
  { name: 'copy', icon: 'pi pi-copy', text: 'Copiar nombres', title: 'Copiar los nombres de los ficheros, uno por línea' },
  { name: 'collapse', icon: 'pi pi-minus', text: 'Plegar', title: 'Plegar los nodos seleccionados' },
  { name: 'expand', icon: 'pi pi-plus', text: 'Desplegar', title: 'Desplegar los nodos seleccionados' },
];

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
  @ViewChild('jsonInput') jsonInput?: ElementRef<HTMLInputElement>;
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
  /** Se pueden arrastrar los nodos para cambiar su orden en el mapa. No cambia los ficheros. */
  sortable = false;
  /** Herramientas → Referencias rotas: ficheros que alguien nombra y no se han podido cargar. */
  brokenRefs: JmBrokenReference[] = [];
  /**
   * Cuántas veces aparece cada fichero en el árbol completo, como hijo de otro (panel derecho →
   * Repeticiones). Se calcula una vez al cargar el árbol.
   */
  usageByFile = new Map<string, DemoFileUsage>();
  /** Texto del CSV abierto tal como está en disco (o como se guardó por última vez). null sin CSV. */
  csvText: string | null = null;
  /**
   * Archivo → Abrir JSON…: un solo JSON con sus bloques internos (propiedades de primer nivel que se
   * llaman como el fichero al que apunta una referencia). Nombre del fichero, o null si no hay ninguno.
   */
  jsonDocName: string | null = null;
  /** Ruta del JSON en el ordenador (solo en la app de escritorio). Con ella, Guardar sobrescribe sin preguntar. */
  jsonDocPath: string | null = null;
  /** Esquemas del CSV abierto (bloque TYPE_SCHEMA), por COD_SCHEMA. */
  csvSchemas: Record<string, DemoCsvSchema> = {};
  /** COD_SCHEMA de cada fichero del CSV (última columna de su fila property). */
  schemaByFile: Record<string, string> = {};
  /** Ficheros que no cumplen su esquema, con cada error (Herramientas → Validar con esquemas). */
  schemaIssues: DemoSchemaIssue[] = [];
  /** Nombre del CSV abierto, para mostrarlo y como nombre al guardar. */
  csvName = '';
  /** Ruta del CSV en el ordenador (solo en la app de escritorio). Con ella, Guardar sobrescribe sin preguntar. */
  csvPath: string | null = null;
  /** Ficheros editados desde que se abrió o guardó el CSV, con su contenido nuevo. */
  csvChanges: Record<string, unknown> = {};
  /** Ficheros creados con Herramientas → Nuevo fichero… que aún no se han guardado en el CSV. */
  csvNewFiles: DemoNewCsvFile[] = [];
  /** Ficheros que se quitarán del CSV al guardar (los trae otro fichero y nadie más los usa). */
  csvDeletedFiles: string[] = [];
  /** Datos del formulario Nuevo fichero. */
  newFileForm: DemoNewCsvFile = { name: '', description: '', module: 'APP', section: 'GENERAL' };
  /** Error del formulario Nuevo fichero (nombre vacío, repetido…), o null. */
  newFileError: string | null = null;
  /** El módulo del formulario Nuevo fichero sale del CSV abierto y no se puede cambiar. */
  newFileModuleDetected = false;
  /** Bloque que se está sacando a un fichero nuevo, o null si el formulario crea un fichero vacío. */
  extractTarget: DemoExtractTarget | null = null;
  /** Pasos que se pueden deshacer (el último, al final). Se vacía al abrir otro CSV, carpeta o ejemplo. */
  undoSteps: DemoUndoStep[] = [];
  /** Vista inversa (quién usa un fichero): el fichero que se está viendo, o null en la vista normal. */
  parentsViewFile: string | null = null;
  /**
   * Acción de línea del visor (json-viewer 1.2): en objetos y arrays, copia el bloque, lo lleva a un fichero
   * nuevo del CSV y deja en su sitio `"prop:fichero-nuevo.json"`.
   */
  /**
   * Acción de línea "Ir al fichero": en `"actions": "prop:widget.actions.json"` abre widget.actions.json en
   * el visor, solo para verlo. Sale siempre (también sin CSV), no solo con un documento abierto.
   */
  readonly openFileAction: JvLineAction = {
    name: 'openFile',
    icon: 'pi pi-external-link',
    title: 'Ir al fichero al que apunta esta línea (abrirlo para verlo)',
    kinds: ['primitive'],
  };
  readonly lineActions: JvLineAction[] = [
    {
      name: 'extractFile',
      icon: 'pi pi-file-export',
      title: 'Sacar a fichero nuevo: copia este bloque a un fichero del CSV y deja aquí "prop:fichero"',
      kinds: ['object', 'array'],
    },
    {
      name: 'inlineFile',
      icon: 'pi pi-file-import',
      title: 'Traer aquí el contenido del fichero al que apunta esta línea (y quitarlo del CSV si nadie más lo usa)',
      kinds: ['primitive'],
    },
    // keys es de json-viewer 1.3: con una versión anterior el botón sale en todos los valores y la acción
    // solo hace algo en "visible" (ver toggleBoolean).
    {
      name: 'toggleBoolean',
      icon: 'pi pi-eye',
      title: 'Cambiar visible a true / false',
      kinds: ['primitive'],
      keys: ['visible'],
    } as JvLineAction,
  ];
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
  expanded: 'content' | 'config' | 'rules' | 'edit' | 'compose' | 'about' | 'help' | 'broken' | 'schemas' | 'newFile' | 'icon' | 'settings' | null = null;
  /** Lo que sale en Ayuda → Acerca de. El nombre, la versión y el autor son los del package.json de la raíz. */
  readonly appInfo = {
    productName: workspacePackage.build.productName,
    description: 'Mapa de ficheros JSON de configuración que se referencian entre sí',
    version: workspacePackage.version,
    author: workspacePackage.author,
  };
  /** JSON compuesto (con todos sus hijos) del último item sobre el que se pulsó la acción compose. */
  composed: unknown = null;
  /** Tramos del JSON compuesto que vienen de otro fichero: fondo gris y etiqueta para ir a él. */
  composedRegions: JvRegion[] = [];
  /** El visor del diálogo de edición está editando (entonces json-viewer no enseña las acciones de línea). */
  editViewerEditing = false;

  /** Ruta de las reglas guardadas en la app de escritorio, o null si se usan las originales. */
  savedRulesPath: string | null = null;
  /** Puente con Electron (electron/preload.js). undefined en el navegador. */
  readonly desktop = (window as unknown as { jsonMapDesktop?: DemoDesktopBridge }).jsonMapDesktop;
  /** Iconos que se han puesto a los ficheros. Se recuerdan. */
  nodeIcons: JmNodeIcon[] = loadNodeIcons();
  /** Archivo → Configuración (se recuerda). */
  settings: DemoSettings = loadSettings();
  /** Niveles de desplegado que se pueden elegir en Configuración (null = todo). */
  readonly expandDepthOptions: (number | null)[] = [null, 1, 2, 3];
  /** Todos los ficheros del mapa, para ponerles icono desde Configuración. */
  mapFiles: string[] = [];
  /** Fichero elegido en Configuración para ponerle icono. */
  settingsIconFile = '';
  /** Ficheros a los que se les está poniendo el icono (diálogo `icon`). */
  iconFiles: string[] = [];
  /** Acciones comunes de los nodos seleccionados en el mapa. */
  readonly selectionActions: JmNodeAction[] = SELECTION_ACTIONS;

  private folderContents: Record<string, unknown> = {};
  /** Punteros con error de esquema de cada fichero, para marcarlos en el visor ([errorPointers]). */
  private schemaErrorPointers = new Map<string, Set<string>>();
  private readonly noErrors = new Set<string>();
  private readonly noIcons: JmNodeIcon[] = [];
  /** El selector de icono se abrió desde Configuración: al terminar se vuelve a ella. */
  private iconFromSettings = false;
  /** El visor de edición está en modo texto: al aplicar se cierra el diálogo; con los controles del esquema, no. */
  private editingText = false;
  /** Texto del JSON abierto tal como está en disco (o como se guardó), para saber si hay cambios. */
  private jsonDocSavedText = '';
  /** Último cálculo de jsonDocDirty, para no convertir el JSON a texto en cada repintado. */
  private jsonDocDirtyCache: DemoJsonDocDirty = { content: undefined, savedText: '', dirty: false };
  /** Fichero que hay que volver a seleccionar y centrar cuando llegue el árbol nuevo (tras editarlo). */
  private refocusFile: string | null = null;
  /** Árbol de la vista normal, guardado mientras se ve la vista inversa, para volver a él. */
  private normalViewTree: JmNode | null = null;
  private resizeStartX = 0;
  private resizeStartWidth = 0;

  constructor(
    private readonly loader: JsonTreeLoaderService,
    private readonly http: HttpClient,
    private readonly confirmationService: ConfirmationService,
  ) {}

  ngOnInit(): void {
    // Tema y niveles por defecto de Archivo → Configuración.
    this.expandDepth = this.settings.expandDepth;
    this.setTheme(this.themes.find((theme) => theme.name === this.settings.themeName) ?? this.themes[0]);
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

  /** Acciones comunes de la selección múltiple del mapa. */
  onSelectionAction({ action, nodes }: JmSelectionActionEvent): void {
    const files = uniqueFiles(nodes);
    this.lastAction = `${action.name} → ${files.length} ficheros`;
    switch (action.name) {
      case 'icon':
        this.openIconPicker(nodes);
        break;
      case 'copy':
        navigator.clipboard?.writeText(files.join('\n')).catch(() => undefined);
        break;
      case 'collapse':
      case 'expand': {
        const parentIds = nodes.filter((node) => node.children.length > 0).map((node) => node.id);
        this.map?.setCollapsed(parentIds, action.name === 'collapse');
        break;
      }
    }
  }

  /** Lo que se pasa al mapa en [nodeIcons]: los iconos, o ninguno si están ocultos en Configuración. */
  get visibleNodeIcons(): JmNodeIcon[] {
    return this.settings.showIcons ? this.nodeIcons : this.noIcons;
  }

  /** Icono puesto a un fichero, o null. */
  iconOf(file: string): JmNodeIcon | null {
    return this.nodeIcons.find((nodeIcon) => nodeIcon.file === file) ?? null;
  }

  openIconPicker(nodes: JmNode[]): void {
    this.iconFiles = uniqueFiles(nodes);
    this.expanded = 'icon';
  }

  /** Pone el icono a los ficheros elegidos (en todos los sitios del mapa donde salen), o lo quita con null. */
  setIcon(choice: DemoIconChoice | null): void {
    const otherIcons = this.nodeIcons.filter((nodeIcon) => !this.iconFiles.includes(nodeIcon.file ?? ''));
    const newIcons = choice ? this.iconFiles.map((file): JmNodeIcon => ({ file, ...choice })) : [];
    this.nodeIcons = [...otherIcons, ...newIcons];
    storeNodeIcons(this.nodeIcons);
    this.closeIconPicker();
  }

  /** Cierra el selector de icono: vuelve a Configuración si se abrió desde ella. */
  closeIconPicker(): void {
    this.expanded = this.iconFromSettings ? 'settings' : null;
    this.iconFromSettings = false;
  }

  /** Cambia el orden de un nodo en el mapa. Al recargar vuelve al de los ficheros. */
  onNodeMove({ parent, previousIndex, index }: JmNodeMoveEvent): void {
    const [movedNode] = parent.children.splice(previousIndex, 1);
    parent.children.splice(index, 0, movedNode);
    this.mapConfig = { ...this.mapConfig };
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
        this.composedRegions = composeRegions(node).map((region) => ({
          pointer: region.pointer,
          label: region.file,
          title: `Viene de ${region.file}${region.internal ? ' (JSON interno)' : ''}. Pulsa para abrirlo y editarlo`,
          data: region.nodeId,
        }));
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
    if (!this.confirmDiscardCsvChanges()) {
      return;
    }
    this.clearCsv();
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
    if (file) {
      this.loadCsvText(await file.text(), file.name, null);
    }
  }

  /**
   * Archivo → Abrir CSV…: en la app de escritorio, con el diálogo del sistema (así se conoce la ruta y
   * Guardar puede sobrescribir el mismo fichero); en el navegador, con el selector de ficheros.
   */
  openCsv(): void {
    if (!this.confirmDiscardCsvChanges()) {
      return;
    }
    if (!this.desktop) {
      this.csvInput?.nativeElement.click();
      return;
    }
    this.desktop.openCsv().then(
      (opened) => opened && this.loadCsvText(opened.text, opened.name, opened.path),
      (error: unknown) => this.setError(error),
    );
  }

  /**
   * Archivo → Abrir JSON…: un solo JSON con sus bloques internos. En la app de escritorio, con el diálogo
   * del sistema (Guardar sobrescribe el mismo fichero); en el navegador, con el selector de ficheros.
   */
  openJson(): void {
    if (!this.confirmDiscardCsvChanges()) {
      return;
    }
    if (!this.desktop) {
      this.jsonInput?.nativeElement.click();
      return;
    }
    this.desktop.openJson().then(
      (opened) => opened && this.loadJsonText(opened.text, opened.name, opened.path),
      (error: unknown) => this.setError(error),
    );
  }

  /** Selector de ficheros del navegador para Abrir JSON…. */
  async onJsonSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) {
      this.loadJsonText(await file.text(), file.name, null);
    }
  }

  /** Archivo → Guardar JSON (Ctrl/⌘ + S): sobrescribe el JSON abierto (o lo descarga en el navegador). */
  saveJson(): void {
    if (this.jsonDocName === null) {
      return;
    }
    const text = this.jsonDocText();
    if (this.desktop && this.jsonDocPath) {
      this.desktop.saveCsv(this.jsonDocPath, text).then(
        (saved) => this.afterJsonSaved(text, saved.name, saved.path),
        (error: unknown) => this.setError(error),
      );
    } else if (this.desktop) {
      this.saveJsonAs();
    } else {
      downloadText(text, this.jsonDocName);
      this.afterJsonSaved(text, this.jsonDocName, null);
    }
  }

  /** Archivo → Guardar JSON como…: pregunta dónde guardarlo (o lo descarga en el navegador). */
  saveJsonAs(): void {
    if (this.jsonDocName === null) {
      return;
    }
    const text = this.jsonDocText();
    if (!this.desktop) {
      downloadText(text, this.jsonDocName);
      this.afterJsonSaved(text, this.jsonDocName, null);
      return;
    }
    this.desktop.saveJsonAs(this.jsonDocName, text).then(
      (saved) => saved && this.afterJsonSaved(text, saved.name, saved.path),
      (error: unknown) => this.setError(error),
    );
  }

  /**
   * Herramientas → Nuevo fichero…: abre el formulario con el módulo y la sección más usados en el CSV.
   */
  openNewFile(): void {
    this.extractTarget = null;
    const defaults = serverCsvDefaults(this.csvText ?? '');
    this.newFileModuleDetected = defaults.detected;
    this.newFileForm = { name: '', description: '', module: defaults.module, section: defaults.section };
    this.newFileError = null;
    this.expanded = 'newFile';
  }

  /**
   * Botón Crear del formulario: añade el fichero, vacío ({}), a los ficheros del CSV y lo abre en el
   * visor de edición. Se escribe en el CSV, como una fila property más, al guardar.
   */
  createNewFile(): void {
    if (this.jsonDocName !== null) {
      this.createInternalBlock(this.jsonDocName);
      return;
    }
    const newFile: DemoNewCsvFile = {
      name: this.newFileForm.name.trim(),
      description: this.newFileForm.description.trim(),
      module: this.newFileForm.module.trim(),
      section: this.newFileForm.section.trim(),
    };
    this.newFileError = this.validateNewFile(newFile);
    if (this.newFileError) {
      return;
    }
    const extractTarget = this.extractTarget;
    this.extractTarget = null;
    this.pushUndo(extractTarget ? `Sacar bloque a ${newFile.name}` : `Nuevo fichero ${newFile.name}`);
    // Sacando un bloque, el fichero nuevo lleva su contenido; si no, empieza vacío.
    const content = extractTarget ? structuredClone(extractTarget.value) : {};
    this.folderContents = { ...this.folderContents, [newFile.name]: content };
    this.folderFiles = Object.keys(this.folderContents).sort();
    this.folderOptions = this.folderFiles.map((fileName) => ({ label: fileName, value: fileName }));
    if (this.csvText !== null) {
      this.csvNewFiles = [...this.csvNewFiles, newFile];
      this.csvChanges = { ...this.csvChanges, [newFile.name]: content };
      this.desktop?.setCsvDirty(true);
    }
    this.lastAction =
      this.csvText !== null
        ? `nuevo fichero → ${newFile.name} (sin guardar: Archivo → Guardar CSV o Ctrl/⌘ + S)`
        : `nuevo fichero → ${newFile.name} (en memoria)`;
    if (extractTarget) {
      // En el padre, el bloque se sustituye por la referencia al fichero nuevo; el mapa se reconstruye y
      // el fichero nuevo aparece colgando del padre.
      const parentContent = structuredClone(this.folderContents[extractTarget.file]);
      const updatedParent = setAtPointer(parentContent, extractTarget.pointer, `prop:${newFile.name}`);
      this.expanded = null;
      this.applyContentChange(extractTarget.file, updatedParent);
      this.lastAction = `${extractTarget.file} → bloque sacado a ${newFile.name} (sin guardar: Ctrl/⌘ + S)`;
      return;
    }
    // Se vuelve a pintar "#" (sale como aislado hasta que otro lo nombre) y se abre para editarlo.
    this.loadAll();
    this.selected = {
      id: newFile.name,
      file: newFile.name,
      url: newFile.name,
      depth: 1,
      status: 'loaded',
      content,
      children: [],
    };
    this.startEdit();
  }

  /** El JSON abierto (Abrir JSON…) tiene cambios sin guardar. */
  get jsonDocDirty(): boolean {
    if (this.jsonDocName === null) {
      return false;
    }
    // Se compara con el texto guardado solo cuando cambia el contenido (los menús lo preguntan a menudo).
    const content = this.folderContents[this.jsonDocName];
    if (content !== this.jsonDocDirtyCache.content || this.jsonDocSavedText !== this.jsonDocDirtyCache.savedText) {
      this.jsonDocDirtyCache = { content, savedText: this.jsonDocSavedText, dirty: JSON.stringify(content, null, 2) !== this.jsonDocSavedText };
    }
    return this.jsonDocDirtyCache.dirty;
  }

  /** Número de ficheros editados sin guardar en el CSV (o 1 si el JSON abierto tiene cambios). */
  get csvChangeCount(): number {
    return Object.keys(this.csvChanges).length + this.csvDeletedFiles.length + (this.jsonDocDirty ? 1 : 0);
  }

  /**
   * Archivo → Guardar CSV (Ctrl/⌘ + S): escribe los ficheros editados en el CSV, como en un documento.
   * En la app de escritorio sobrescribe el CSV abierto; en el navegador lo descarga con el mismo nombre.
   */
  saveCsv(): void {
    if (this.csvText === null) {
      return;
    }
    const text = this.buildCsvText();
    if (this.desktop && this.csvPath) {
      this.desktop.saveCsv(this.csvPath, text).then(
        (saved) => this.afterCsvSaved(text, saved.name, saved.path),
        (error: unknown) => this.setError(error),
      );
    } else if (this.desktop) {
      this.saveCsvAs();
    } else {
      downloadText(text, this.csvName || 'configuracion.csv');
      this.afterCsvSaved(text, this.csvName, null);
    }
  }

  /** Archivo → Guardar CSV como…: pregunta dónde guardarlo (o lo descarga en el navegador). */
  saveCsvAs(): void {
    if (this.csvText === null) {
      return;
    }
    const text = this.buildCsvText();
    if (!this.desktop) {
      downloadText(text, this.csvName || 'configuracion.csv');
      this.afterCsvSaved(text, this.csvName, null);
      return;
    }
    this.desktop.saveCsvAs(this.csvName || 'configuracion.csv', text).then(
      (saved) => saved && this.afterCsvSaved(text, saved.name, saved.path),
      (error: unknown) => this.setError(error),
    );
  }

  /** Ctrl/⌘ + S guarda el CSV abierto. */
  @HostListener('document:keydown.control.s', ['$event'])
  @HostListener('document:keydown.meta.s', ['$event'])
  onSaveShortcut(event: Event): void {
    if (this.csvText !== null) {
      event.preventDefault();
      this.saveCsv();
    } else if (this.jsonDocName !== null) {
      event.preventDefault();
      this.saveJson();
    }
  }

  /** En el navegador, avisa al cerrar o recargar la pestaña con cambios sin guardar. */
  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (!this.desktop && this.csvChangeCount > 0) {
      event.preventDefault();
      event.returnValue = '';
    }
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
    if (!this.confirmDiscardCsvChanges()) {
      return;
    }
    this.clearCsv();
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
  @HostListener('document:keydown.escape', ['$event'])
  closeExpanded(event: Event): void {
    if (this.expanded || this.openMenu) {
      // El mapa no quita la selección múltiple si Esc ha cerrado un diálogo o un menú.
      event.preventDefault();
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
          { label: 'Configuración…', click: () => this.openSettings() },
          { type: 'separator' },
          { label: 'Abrir carpeta de JSON…', click: () => this.folderInput?.nativeElement.click() },
          { label: 'Abrir JSON…', click: () => this.openJson() },
          { label: 'Abrir CSV…', click: () => this.openCsv() },
          ...(this.jsonDocName === null
            ? []
            : [
                {
                  label: this.jsonDocDirty ? 'Guardar JSON (con cambios)' : 'Guardar JSON',
                  alert: this.jsonDocDirty,
                  click: () => this.saveJson(),
                },
                { label: 'Guardar JSON como…', click: () => this.saveJsonAs() },
              ]),
          ...(this.csvText === null
            ? []
            : [
                {
                  label: this.csvChangeCount
                    ? `Guardar CSV (${this.csvChangeCount} cambio${this.csvChangeCount > 1 ? 's' : ''})`
                    : 'Guardar CSV',
                  alert: this.csvChangeCount > 0,
                  click: () => this.saveCsv(),
                },
                { label: 'Guardar CSV como…', click: () => this.saveCsvAs() },

              ]),
          { label: 'Todos los JSON (#)', click: () => this.loadAll() },
          { type: 'separator' },
          { label: 'Exportar a PDF…', click: () => this.exportPdf() },
          { type: 'separator' },
          { label: 'Recargar', click: () => this.reload() },
        ],
      },
      {
        label: 'Editar',
        submenu: [
          { label: 'Deshacer', click: () => this.undo() },
        ],
      },
      {
        label: 'Ver',
        submenu: [
          { label: 'Expandir todo', click: () => this.expandAll() },
          ...(this.parentsViewFile
            ? [{ label: 'Volver a la vista normal', alert: true, click: () => this.closeParentsView() }]
            : []),
          { label: 'Centrar nodo principal', click: () => this.map?.centerRoot() },
          { label: 'Restablecer vista', click: () => this.resetView() },
          { type: 'separator' },
          {
            label: `Mostrar ficheros aislados${this.isolatedCount ? ` (${this.isolatedCount})` : ''}`,
            type: 'checkbox',
            checked: this.showIsolated,
            click: () => this.toggleIsolated(),
          },
          {
            label: 'Ordenar arrastrando (solo en el mapa)',
            type: 'checkbox',
            checked: this.sortable,
            click: () => (this.sortable = !this.sortable),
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
          ...(this.csvText === null ? [] : [{ label: 'Nuevo fichero…', click: () => this.openNewFile() }]),
          ...(this.jsonDocName === null ? [] : [{ label: 'Nuevo bloque interno…', click: () => this.openNewFile() }]),
          ...(Object.keys(this.schemaByFile).length
            ? [
                {
                  label: `Validar con esquemas (${this.schemaIssues.length} error${this.schemaIssues.length === 1 ? '' : 'es'})`,
                  alert: this.schemaIssues.length > 0,
                  click: () => (this.expanded = 'schemas'),
                },
              ]
            : []),
          {
            label: `Referencias rotas (${this.brokenRefs.length})`,
            alert: this.brokenRefs.length > 0,
            click: () => (this.expanded = 'broken'),
          },
          ...(this.source === 'folder' ? [{ label: 'Renombrar propiedades…', click: () => this.renameProperties() }] : []),
          { label: this.rulesError ? 'Reglas (con error)' : 'Reglas', alert: !!this.rulesError, click: () => this.openTool('rules') },
        ],
      },
      {
        label: 'Ayuda',
        submenu: [
          // La ayuda va dentro de la app, en su propio diálogo (help/help.component.html), sin abrir páginas de fuera.
          { label: 'Guía de uso', click: () => (this.expanded = 'help') },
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
    }).replace('</style>', () => `${iconFontCss()}</style>`);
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
    // Se espera a la fuente de los iconos, como mucho un segundo.
    const iconFont = doc.fonts.load('13px primeicons').catch(() => []);
    const timeLimit = new Promise((resolve) => setTimeout(resolve, 1000));
    Promise.race([iconFont, timeLimit]).then(() => setTimeout(() => frame.contentWindow?.print(), 100));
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

  /** Cambia el tema del mapa y, con uno oscuro, el de toda la aplicación (y la ventana, en la de escritorio). */
  setTheme(theme: DemoTheme): void {
    this.theme = theme;
    document.documentElement.classList.toggle('app-dark', !!theme.dark);
    this.desktop?.setDarkMode(!!theme.dark);
    this.updateConfig();
  }

  /** Archivo → Configuración. */
  openSettings(): void {
    this.settingsIconFile = this.settingsIconFile || this.mapFiles[0] || '';
    this.expanded = 'settings';
  }

  /** Cambia una opción de Configuración: se aplica al momento y se recuerda. */
  updateSettings(changes: Partial<DemoSettings>): void {
    this.settings = { ...this.settings, ...changes };
    storeSettings(this.settings);
    if ('themeName' in changes) {
      this.setTheme(this.themes.find((theme) => theme.name === this.settings.themeName) ?? this.themes[0]);
    }
    if ('expandDepth' in changes) {
      this.setExpandDepth(this.settings.expandDepth);
    }
  }

  /** Configuración → Iconos: abre el selector de icono para el fichero elegido. */
  pickIconFor(file: string): void {
    if (!file) {
      return;
    }
    this.iconFiles = [file];
    this.iconFromSettings = true;
    this.expanded = 'icon';
  }

  /** Configuración → Iconos: quita el icono de un fichero. */
  removeIcon(file: string): void {
    this.nodeIcons = this.nodeIcons.filter((nodeIcon) => nodeIcon.file !== file);
    storeNodeIcons(this.nodeIcons);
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
    this.pushUndo(`Editar ${this.selected.file}`);
    this.writeContent(this.selected.file, !!this.selected.internal, value);
    // Un cambio desde un control del esquema (casilla, lista…) deja el diálogo abierto para seguir editando.
    if (this.editingText) {
      this.expanded = null;
    }
  }

  /** El visor de edición entra o sale del modo edición. */
  onEditingChange(editing: boolean): void {
    this.editViewerEditing = editing;
    if (editing) {
      this.editingText = true;
    } else {
      // valueEdit llega justo al aplicar, antes de esto; se espera un momento para que onContentEdit lo vea.
      setTimeout(() => (this.editingText = false));
    }
  }

  /** Esquema del fichero para el visor ([schema] de json-viewer 1.5): con él marca errores y pone controles. */
  viewerSchemaOf(file: string | undefined): JvSchema | null {
    const code = file ? this.schemaByFile[file] : undefined;
    return (code && (this.csvSchemas[code]?.schema as JvSchema)) || null;
  }

  /**
   * Archivo → Deshacer (Ctrl/⌘ + Z): vuelve los ficheros a como estaban antes del último cambio (edición,
   * fichero nuevo o bloque sacado a otro fichero) y reconstruye el mapa. Se puede repetir.
   */
  undo(): void {
    const step = this.undoSteps.pop();
    if (!step) {
      return;
    }
    this.undoSteps = [...this.undoSteps];
    this.folderContents = step.folderContents;
    this.csvChanges = step.csvChanges;
    this.csvNewFiles = step.csvNewFiles;
    this.csvDeletedFiles = step.csvDeletedFiles;
    this.folderFiles = Object.keys(this.folderContents).sort();
    this.folderOptions = this.folderFiles.map((fileName) => ({ label: fileName, value: fileName }));
    this.desktop?.setCsvDirty(this.csvChangeCount > 0);
    const selectedFile = this.selected?.file;
    if (selectedFile && !(selectedFile in this.folderContents)) {
      this.selected = null;
    }
    this.refocusFile = this.selected?.file ?? null;
    this.lastAction = `deshecho: ${step.label}`;
    this.reload();
  }

  /** Ctrl/⌘ + Z deshace, salvo mientras se escribe en un campo (ahí deshace el propio campo). */
  @HostListener('document:keydown.control.z', ['$event'])
  @HostListener('document:keydown.meta.z', ['$event'])
  onUndoShortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    if (!typing && this.undoSteps.length > 0) {
      event.preventDefault();
      this.undo();
    }
  }

  /**
   * Acción de línea del visor. "extractFile": copia el bloque al portapapeles y abre el formulario de
   * fichero nuevo, con un nombre propuesto (fichero padre + propiedad).
   */
  onLineAction(event: JvLineActionEvent): void {
    if (event.action.name === 'openFile') {
      this.openReference(event);
      return;
    }
    if (event.action.name === 'toggleBoolean') {
      this.toggleBoolean(event);
      return;
    }
    if (event.action.name === 'inlineFile' || event.action.name === 'extractFile') {
      this.ensureInMemory();
    }
    if (event.action.name === 'inlineFile') {
      this.inlineReference(event);
      return;
    }
    if (event.action.name !== 'extractFile' || !this.selected) {
      return;
    }
    navigator.clipboard?.writeText(JSON.stringify(event.value, null, 2)).catch(() => undefined);
    const parentBase = this.selected.file.replace(/\.json$/i, '');
    const keyPart = (event.key ?? event.path.split(/[.[\]]/).filter(Boolean).pop() ?? 'bloque').replace(/[^\w.-]/g, '');
    const defaults = serverCsvDefaults(this.csvText ?? '');
    this.newFileModuleDetected = defaults.detected;
    this.extractTarget = {
      file: this.selected.file,
      pointer: event.pointer,
      key: event.key,
      value: event.value,
      internal: !!this.selected.internal,
    };
    this.newFileForm = {
      name: `${parentBase}.${keyPart}.json`,
      description: `Bloque ${event.path} de ${this.selected.file}`,
      module: defaults.module,
      section: defaults.section,
    };
    this.newFileError = null;
    this.expanded = 'newFile';
  }

  /**
   * Las acciones de sacar y traer salen con un CSV abierto, en ficheros cargados (no bloques internos), y
   * con un JSON abierto (Abrir JSON…), en el propio JSON y en sus bloques internos.
   */
  canExtract(node: JmNode): boolean {
    if (this.jsonDocName !== null) {
      return node.status === 'loaded' && !node.virtual && (!!node.internal || node.file === this.jsonDocName);
    }
    if (node.status !== 'loaded' || node.internal || node.virtual) {
      return false;
    }
    // Con el ejemplo (cargado por URL) o una carpeta, los cambios se quedan en memoria (ver ensureInMemory).
    return this.source === 'url' || node.file in this.folderContents;
  }

  /**
   * Con el ejemplo o una URL, los ficheros no están en memoria: se toman del árbol ya cargado y se pasa
   * a trabajar como con una carpeta, para poder sacar y traer bloques. Los cambios se quedan en memoria
   * (no hay fichero donde guardarlos).
   */
  private ensureInMemory(): void {
    if (this.source === 'folder' || !this.fullTree) {
      return;
    }
    const contents: Record<string, unknown> = {};
    const collect = (node: JmNode): void => {
      if (node.status === 'loaded' && !node.internal && !node.virtual && !(node.file in contents)) {
        contents[node.file] = structuredClone(node.content);
      }
      node.children.forEach(collect);
    };
    collect(this.fullTree);
    this.folderContents = contents;
    this.folderFiles = Object.keys(contents).sort();
    this.folderOptions = this.folderFiles.map((fileName) => ({ label: fileName, value: fileName }));
    this.source = 'folder';
  }

  /** Acciones de línea del visor para un item: "Ir al fichero" siempre; las de editar, con un CSV o JSON abierto. */
  lineActionsFor(node: JmNode | null): JvLineAction[] {
    if (!node) {
      return [];
    }
    return this.canExtract(node) ? [this.openFileAction, ...this.lineActions] : [this.openFileAction];
  }

  /**
   * Acción "Ir al fichero": busca el hijo del item que sale de esa línea, lo selecciona, lo centra en el
   * mapa y lo abre en el visor, solo para verlo.
   */
  openReference(event: JvLineActionEvent): void {
    const parent = this.selected;
    const child = parent ? this.childAtPointer(parent, event.pointer) : null;
    if (!parent || !child) {
      this.lastAction = `${event.path}: esta línea no apunta a ningún fichero`;
      return;
    }
    this.selected = child;
    this.map?.focusNode(child.id);
    if (child.status !== 'loaded') {
      this.expanded = null;
      this.lastAction = `${child.file}: no se puede abrir (${child.status === 'error' ? 'no existe o no se ha podido cargar' : child.status})`;
      return;
    }
    this.lastAction = `${parent.file} → ${child.file}`;
    this.openView();
  }

  /** Etiqueta de un tramo del JSON compuesto: abre ese fichero en el visor (solo para verlo) y lo centra en el mapa. */
  onComposeRegionSelect(region: JvRegion): void {
    const target = this.tree ? findById(this.tree, String(region.data)) : null;
    if (!target) {
      this.lastAction = `${region.label}: no está en el mapa`;
      return;
    }
    this.selected = target;
    this.map?.focusNode(target.id);
    this.lastAction = `compuesto → ${target.file}`;
    this.openView();
  }

  /** Abre el item seleccionado en el visor a pantalla completa, solo para verlo (sin modo edición). */
  private openView(): void {
    if (this.selected?.status !== 'loaded') {
      this.expanded = null;
      return;
    }
    this.expanded = 'content';
  }

  /** Esquema (COD_SCHEMA y descripción) de un fichero del CSV, o null si no tiene. */
  schemaOf(file: string | undefined): DemoCsvSchema | null {
    const code = file ? this.schemaByFile[file] : undefined;
    if (!code) {
      return null;
    }
    return this.csvSchemas[code] ?? { code, description: '(no está en el bloque de esquemas del CSV)', schema: null };
  }

  /** Errores de esquema de un fichero. */
  schemaIssuesOf(file: string | undefined): DemoSchemaIssue[] {
    return file ? this.schemaIssues.filter((issue) => issue.file === file) : [];
  }

  /** Punteros con error de esquema de un fichero, para [errorPointers] del visor (el mismo Set mientras no cambie). */
  schemaErrorsOf(file: string | undefined): Set<string> {
    return (file && this.schemaErrorPointers.get(file)) || this.noErrors;
  }

  /** Herramientas → Validar con esquemas: al pulsar un error, abre el fichero en el visor y marca la línea. */
  openSchemaIssue(issue: DemoSchemaIssue): void {
    const target = this.tree ? findByFile(this.tree, issue.file) : null;
    if (!target) {
      this.lastAction = `${issue.file}: no está en el mapa`;
      return;
    }
    this.selected = target;
    this.map?.focusNode(target.id);
    this.expanded = 'content';
  }

  /**
   * Valida cada fichero que tiene COD_SCHEMA contra su esquema (con el contenido actual, también lo editado
   * sin guardar). Se repite cada vez que se reconstruye el mapa.
   */
  private validateSchemas(): void {
    const issues: DemoSchemaIssue[] = [];
    const pointers = new Map<string, Set<string>>();
    for (const [file, code] of Object.entries(this.schemaByFile)) {
      if (!(file in this.folderContents)) {
        continue;
      }
      const schema = this.csvSchemas[code];
      if (!schema) {
        issues.push({ file, schema: code, pointer: '#', message: `el esquema ${code} no está en el CSV` });
        continue;
      }
      for (const error of validateAgainstSchema(this.folderContents[file], schema.schema)) {
        issues.push({ file, schema: code, ...error });
        pointers.set(file, (pointers.get(file) ?? new Set<string>()).add(error.pointer));
      }
    }
    this.schemaIssues = issues;
    this.schemaErrorPointers = pointers;
  }

  /** Hijo de un item cuya referencia sale de la línea `pointer` (la misma ruta), o null. */
  private childAtPointer(parent: JmNode, pointer: string): JmNode | null {
    const segments = pointerSegments(pointer);
    return (
      parent.children.find(
        (candidate) =>
          !!candidate.reference &&
          candidate.reference.segments.length === segments.length &&
          candidate.reference.segments.every((segment, index) => String(segment) === segments[index]),
      ) ?? null
    );
  }

  /**
   * Acción de línea en `"visible"`: pasa el valor a booleano. `true` ↔ `false`; un texto `"true"`/`"false"`
   * pasa a su booleano, y cualquier otro valor, a `true`. Se puede deshacer.
   */
  toggleBoolean(event: JvLineActionEvent): void {
    const node = this.selected;
    if (!node || event.key !== 'visible') {
      this.lastAction = `${event.path}: esta acción solo cambia la propiedad "visible"`;
      return;
    }
    const current = event.value;
    const next = typeof current === 'boolean' ? !current : current === 'false' ? false : true;
    const updated = setAtPointer(structuredClone(node.content), event.pointer, next);
    this.pushUndo(`visible → ${next} en ${node.file}`);
    this.writeContent(node.file, !!node.internal, updated);
    this.lastAction = `${node.file}: ${event.path} = ${next} (sin guardar: Ctrl/⌘ + S)`;
  }

  /**
   * Acción "Traer aquí el contenido": lo contrario de sacar a fichero. En la línea `"x": "prop:hijo.json"`,
   * sustituye el valor por el contenido de hijo.json. Si después ningún otro fichero lo nombra, el hijo se
   * quita del CSV al guardar.
   */
  inlineReference(event: JvLineActionEvent): void {
    const parent = this.selected;
    const parentPointerSegments = pointerSegments(event.pointer);
    const child = parent?.children.find(
      (candidate) =>
        !!candidate.reference &&
        candidate.reference.segments.length === parentPointerSegments.length &&
        candidate.reference.segments.every((segment, index) => String(segment) === parentPointerSegments[index]),
    );
    if (!parent || !child?.reference) {
      this.lastAction = `${event.path}: esta línea no apunta a ningún fichero`;
      return;
    }
    if (this.jsonDocName !== null) {
      this.inlineInternalBlock(this.jsonDocName, parent, child, event);
      return;
    }
    if (child.internal || !(child.file in this.folderContents)) {
      this.lastAction = `${child.file}: no está en el CSV, no se puede traer`;
      return;
    }
    const merge = !!child.reference.merge;
    if (merge && !isPlainObject(this.folderContents[child.file])) {
      this.lastAction = `${child.file}: no es un objeto, no se puede mezclar con $$extends`;
      return;
    }
    // Con $$extends (herencia) la línea desaparece y las propiedades del fichero se mezclan en ese sitio;
    // las que ya tiene el objeto se quedan. Si no, el valor se sustituye por el contenido del fichero.
    const updatedParent = inlineAtPointer(
      structuredClone(this.folderContents[parent.file]),
      event.pointer,
      structuredClone(this.folderContents[child.file]),
      merge,
    );
    const otherUses = this.countReferencesTo(child.file, { ...this.folderContents, [parent.file]: updatedParent });
    // Antes de tocar nada, se pide confirmación con el diálogo de PrimeNG (p-confirmDialog).
    this.confirmationService.confirm({
      header: 'Traer aquí el contenido',
      icon: 'pi pi-file-import',
      message:
        (merge
          ? `En <b>${escapeHtml(parent.file)}</b>, <code>${escapeHtml(event.path)}</code> desaparece y las propiedades de ` +
            `<b>${escapeHtml(child.file)}</b> se mezclan en su sitio (las que ya tiene el objeto se quedan).<br><br>`
          : `En <b>${escapeHtml(parent.file)}</b>, <code>${escapeHtml(event.path)}</code> dejará de apuntar a ` +
            `<b>${escapeHtml(child.file)}</b> y tendrá su contenido.<br><br>`) +
        (otherUses === 0
          ? `Nadie más usa <b>${escapeHtml(child.file)}</b>, así que <b>se quitará del CSV</b> al guardar.`
          : `<b>${escapeHtml(child.file)}</b> se queda en el CSV: lo usa${otherUses === 1 ? ' 1 sitio' : `n ${otherUses} sitios`} más.`) +
        '<br><br>Se puede deshacer con Editar → Deshacer.',
      acceptLabel: 'Traer',
      rejectLabel: 'Cancelar',
      // Sin acceptIcon/rejectIcon: PrimeNG 15.4 pinta el icono que se le da dos veces (pButton + <i>);
      // sin ellos usa los suyos (✓ y ✕), una sola vez.
      defaultFocus: 'reject',
      accept: () => this.inlineConfirmed(parent.file, child.file, updatedParent, otherUses),
    });
  }

  /** Traer el contenido, ya confirmado: guarda el paso para deshacer, quita el hijo si toca y actualiza el padre. */
  private inlineConfirmed(parentFile: string, childFile: string, updatedParent: unknown, otherUses: number): void {
    this.pushUndo(`Traer ${childFile} a ${parentFile}`);
    if (otherUses === 0) {
      this.removeFile(childFile);
    }
    this.applyContentChange(parentFile, updatedParent);
    this.lastAction =
      otherUses === 0
        ? `${childFile} traído a ${parentFile} y quitado del CSV (nadie más lo usaba). Sin guardar: Ctrl/⌘ + S`
        : `${childFile} traído a ${parentFile}; se queda en el CSV porque lo usan ${otherUses} sitio(s) más. Sin guardar: Ctrl/⌘ + S`;
  }

  /**
   * Herramientas → Renombrar propiedades…: aplica las reglas con `renameTo` de rules.json a todos los
   * ficheros abiertos (carpeta, CSV o JSON). Primero cuenta qué cambiaría y pide confirmación; al aceptar,
   * cambia los ficheros (sin guardar hasta Ctrl/⌘ + S) y se puede deshacer.
   */
  renameProperties(): void {
    const renameRules = this.rules.filter((rule) => rule.renameTo !== undefined);
    if (renameRules.length === 0) {
      this.confirmationService.confirm({
        header: 'Renombrar propiedades',
        icon: 'pi pi-info-circle',
        message: 'No hay reglas de renombrado. Añade en Herramientas → Reglas una regla con <code>renameTo</code>, por ejemplo:<br><br>' +
          '<code>{ "id": "rename-ohconfprop", "keyPattern": "^(actions|columns|filters)OhconfProp$", "valuePattern": "^(?:prop:\\s*)?(.+\\.json)$", "renameTo": "$1", "valueTo": "prop:$1" }</code>',
        acceptLabel: 'Entendido',
        rejectVisible: false,
      });
      return;
    }
    const updatedFiles: Record<string, unknown> = {};
    const changesByFile: Record<string, JmRenameChange[]> = {};
    let conflictCount = 0;
    for (const [fileName, content] of Object.entries(this.folderContents)) {
      const result = renameKeys(content, renameRules);
      conflictCount += result.conflicts.length;
      if (result.changes.length) {
        updatedFiles[fileName] = result.value;
        changesByFile[fileName] = result.changes;
      }
    }
    const allChanges = Object.values(changesByFile).flat();
    if (allChanges.length === 0) {
      this.lastAction = `Renombrar propiedades: nada que cambiar${conflictCount ? ` (${conflictCount} no se renombran porque el nombre nuevo ya existe)` : ''}`;
      return;
    }
    // Resumen por regla: "actionsOhconfProp → actions: 12".
    const byRename = new Map<string, number>();
    for (const change of allChanges) {
      const label = `${change.from} → ${change.to}`;
      byRename.set(label, (byRename.get(label) ?? 0) + 1);
    }
    const valueChanges = allChanges.filter((change) => change.fromValue !== change.toValue).length;
    const fileNames = Object.keys(changesByFile);
    this.confirmationService.confirm({
      header: 'Renombrar propiedades',
      icon: 'pi pi-pencil',
      message:
        `Se renombran <b>${allChanges.length}</b> propiedad${allChanges.length === 1 ? '' : 'es'} en <b>${fileNames.length}</b> fichero${fileNames.length === 1 ? '' : 's'}.` +
        (valueChanges ? ` En ${valueChanges} también cambia el valor (p. ej. <code>${escapeHtml(allChanges.find((change) => change.fromValue !== change.toValue)?.fromValue ?? '')}</code> → <code>${escapeHtml(allChanges.find((change) => change.fromValue !== change.toValue)?.toValue ?? '')}</code>).` : '') +
        '<br><br>' +
        [...byRename].map(([label, count]) => `<code>${escapeHtml(label)}</code>: ${count}`).join('<br>') +
        `<br><br>Ficheros: ${fileNames.slice(0, 8).map(escapeHtml).join(', ')}${fileNames.length > 8 ? ` y ${fileNames.length - 8} más` : ''}.` +
        (conflictCount ? `<br><br>${conflictCount} no se renombran porque en su objeto ya existe el nombre nuevo.` : '') +
        '<br><br>Queda sin guardar hasta Ctrl/⌘ + S. Se puede deshacer con Editar → Deshacer.',
      acceptLabel: 'Renombrar',
      rejectLabel: 'Cancelar',
      defaultFocus: 'reject',
      accept: () => {
        this.pushUndo(`Renombrar ${allChanges.length} propiedades`);
        this.applyManyContentChanges(updatedFiles);
        this.lastAction = `Renombradas ${allChanges.length} propiedades en ${fileNames.length} fichero(s). Sin guardar: Ctrl/⌘ + S`;
      },
    });
  }

  /** Cambia varios ficheros de golpe y reconstruye el mapa una sola vez. */
  private applyManyContentChanges(updatedFiles: Record<string, unknown>): void {
    this.folderContents = { ...this.folderContents, ...updatedFiles };
    if (this.csvText !== null) {
      this.csvChanges = { ...this.csvChanges, ...updatedFiles };
    }
    this.desktop?.setCsvDirty(this.csvChangeCount > 0);
    this.refocusFile = this.selected?.file ?? null;
    this.reload();
  }

  /** Cuántas referencias hay a un fichero en todos los ficheros, con las reglas actuales. */
  private countReferencesTo(file: string, documents: Record<string, unknown>): number {
    const compiledRules = compileRules(this.rules);
    return Object.entries(documents).reduce(
      (total, [documentName, content]) =>
        documentName === file
          ? total
          : total + findReferences(content, compiledRules).filter((reference) => reference.file === file).length,
      0,
    );
  }

  /** Quita un fichero de la carpeta/CSV: si era nuevo y sin guardar, desaparece; si no, se borra su fila al guardar. */
  private removeFile(file: string): void {
    const { [file]: _removed, ...remainingContents } = this.folderContents;
    this.folderContents = remainingContents;
    const { [file]: _removedChange, ...remainingChanges } = this.csvChanges;
    this.csvChanges = remainingChanges;
    if (this.csvNewFiles.some((newFile) => newFile.name === file)) {
      this.csvNewFiles = this.csvNewFiles.filter((newFile) => newFile.name !== file);
    } else if (this.csvText !== null) {
      this.csvDeletedFiles = [...this.csvDeletedFiles, file];
    }
    this.folderFiles = Object.keys(this.folderContents).sort();
    this.folderOptions = this.folderFiles.map((fileName) => ({ label: fileName, value: fileName }));
  }

  /**
   * Guarda el contenido de un item. Un bloque interno del JSON abierto no es un fichero: se escribe en
   * su propiedad de primer nivel del JSON, y es el JSON el que cambia.
   */
  private writeContent(file: string, internal: boolean, value: unknown): void {
    if (this.jsonDocName === null || !internal) {
      this.applyContentChange(file, value);
      return;
    }
    const container = this.jsonDocContainer();
    container[file] = value;
    this.applyContentChange(this.jsonDocName, container);
    this.refocusFile = file;
  }

  /** Copia del JSON abierto como objeto, para cambiar sus bloques de primer nivel. */
  private jsonDocContainer(): Record<string, unknown> {
    const content = this.jsonDocName === null ? null : this.folderContents[this.jsonDocName];
    return content && typeof content === 'object' && !Array.isArray(content)
      ? structuredClone(content as Record<string, unknown>)
      : {};
  }

  /**
   * Formulario Nuevo bloque interno (con un JSON abierto): crea la propiedad de primer nivel `nombre` en el
   * JSON. Sacando un bloque, lleva su contenido y en su sitio queda `"prop:nombre"`, como con el CSV.
   */
  private createInternalBlock(docName: string): void {
    const blockName = this.newFileForm.name.trim();
    const container = this.jsonDocContainer();
    this.newFileError = !blockName
      ? 'Escribe el nombre del bloque.'
      : /\s/.test(blockName)
        ? 'El nombre no puede tener espacios.'
        : blockName === docName || blockName in container
          ? `Ya existe ${blockName} en ${docName}.`
          : null;
    if (this.newFileError) {
      return;
    }
    const extractTarget = this.extractTarget;
    this.extractTarget = null;
    this.expanded = null;
    this.pushUndo(extractTarget ? `Sacar bloque a ${blockName}` : `Nuevo bloque ${blockName}`);
    container[blockName] = extractTarget ? structuredClone(extractTarget.value) : {};
    if (!extractTarget) {
      this.applyContentChange(docName, container);
      this.lastAction = `${docName} → bloque interno ${blockName} creado (sin guardar: Ctrl/⌘ + S)`;
      return;
    }
    // El bloque se sustituye por la referencia en su padre: el propio JSON o uno de sus bloques internos.
    const reference = `prop:${blockName}`;
    if (extractTarget.internal) {
      container[extractTarget.file] = setAtPointer(container[extractTarget.file], extractTarget.pointer, reference);
      this.applyContentChange(docName, container);
    } else {
      this.applyContentChange(docName, setAtPointer(container, extractTarget.pointer, reference));
    }
    this.refocusFile = extractTarget.file;
    this.lastAction = `${extractTarget.file} → bloque sacado a ${blockName}, interno de ${docName} (sin guardar: Ctrl/⌘ + S)`;
  }

  /**
   * "Traer aquí el contenido" con un JSON abierto: la línea `"x": "prop:bloque"` pasa a tener el contenido
   * del bloque interno. Si después nadie más lo nombra, el bloque se quita del JSON.
   */
  private inlineInternalBlock(docName: string, parent: JmNode, child: JmNode, event: JvLineActionEvent): void {
    if (!child.internal) {
      this.lastAction = `${child.file}: no es un bloque interno de ${docName}, no se puede traer`;
      return;
    }
    const container = this.jsonDocContainer();
    const blockContent = structuredClone(container[child.file]);
    const merge = !!child.reference?.merge;
    if (merge && !isPlainObject(blockContent)) {
      this.lastAction = `${child.file}: no es un objeto, no se puede mezclar con $$extends`;
      return;
    }
    // inlineAtPointer cambia el objeto en su sitio, así que vale también para la raíz del JSON.
    inlineAtPointer(parent.internal ? container[parent.file] : container, event.pointer, blockContent, merge);
    // Se cuentan las referencias que quedan al bloque en todo el JSON, quitando el propio bloque.
    const { [child.file]: _block, ...withoutBlock } = container;
    const otherUses = this.countReferencesTo(child.file, { [docName]: withoutBlock });
    this.confirmationService.confirm({
      header: 'Traer aquí el contenido',
      icon: 'pi pi-file-import',
      message:
        `En <b>${escapeHtml(parent.file)}</b>, <code>${escapeHtml(event.path)}</code> dejará de apuntar al bloque interno ` +
        `<b>${escapeHtml(child.file)}</b> y tendrá su contenido.<br><br>` +
        (otherUses === 0
          ? `Nadie más usa <b>${escapeHtml(child.file)}</b>, así que <b>se quitará de ${escapeHtml(docName)}</b>.`
          : `<b>${escapeHtml(child.file)}</b> se queda en ${escapeHtml(docName)}: lo usa${otherUses === 1 ? ' 1 sitio' : `n ${otherUses} sitios`} más.`) +
        '<br><br>Se puede deshacer con Editar → Deshacer.',
      acceptLabel: 'Traer',
      rejectLabel: 'Cancelar',
      defaultFocus: 'reject',
      accept: () => {
        this.pushUndo(`Traer ${child.file} a ${parent.file}`);
        this.applyContentChange(docName, otherUses === 0 ? withoutBlock : container);
        this.refocusFile = parent.file;
        this.lastAction =
          otherUses === 0
            ? `${child.file} traído a ${parent.file} y quitado de ${docName} (nadie más lo usaba). Sin guardar: Ctrl/⌘ + S`
            : `${child.file} traído a ${parent.file}; se queda en ${docName} porque lo usan ${otherUses} sitio(s) más. Sin guardar: Ctrl/⌘ + S`;
      },
    });
  }

  /** Carga un JSON suelto: es la única "carpeta" y su raíz; sus bloques internos salen colgando de él. */
  private loadJsonText(text: string, name: string, path: string | null): void {
    let content: unknown;
    try {
      content = JSON.parse(text);
    } catch (error: unknown) {
      this.setError(new Error(`${name} no es un JSON válido: ${(error as Error).message}`));
      return;
    }
    this.clearCsv();
    this.jsonDocName = name;
    this.jsonDocPath = path;
    this.jsonDocSavedText = JSON.stringify(content, null, 2);
    this.folderContents = { [name]: content };
    this.folderFiles = [name];
    this.folderOptions = [{ label: name, value: name }];
    this.rootFile = name;
    this.source = 'folder';
    this.loadFromFolder();
  }

  /** El JSON abierto como texto, con 2 espacios de sangría. */
  private jsonDocText(): string {
    return this.jsonDocName === null ? '' : `${JSON.stringify(this.folderContents[this.jsonDocName], null, 2)}\n`;
  }

  private afterJsonSaved(text: string, name: string, path: string | null): void {
    const content = this.jsonDocName === null ? undefined : this.folderContents[this.jsonDocName];
    if (this.jsonDocName !== null && name !== this.jsonDocName) {
      // Guardado con otro nombre: el JSON pasa a llamarse así (es la raíz del mapa).
      const { [this.jsonDocName]: _old, ...rest } = this.folderContents;
      this.folderContents = { ...rest, [name]: content };
      this.folderFiles = [name];
      this.folderOptions = [{ label: name, value: name }];
      this.rootFile = name;
      this.reload();
    }
    this.jsonDocName = name;
    this.jsonDocPath = path;
    this.jsonDocSavedText = text.replace(/\n$/, '');
    this.desktop?.setCsvDirty(false);
    this.lastAction = `JSON guardado: ${name}`;
  }

  /** Cambia el contenido de un fichero en todos los sitios (mapa, carpeta/CSV, cambios sin guardar). */
  /** Guarda el estado actual de los ficheros para poder deshacer el cambio que viene. Máximo 50 pasos. */
  private pushUndo(label: string): void {
    // Solo con carpeta o CSV: con la carga por URL los ficheros no se guardan aquí y no hay qué restaurar.
    if (this.source !== 'folder') {
      return;
    }
    this.undoSteps = [
      ...this.undoSteps.slice(-49),
      {
        label,
        folderContents: { ...this.folderContents },
        csvChanges: { ...this.csvChanges },
        csvNewFiles: [...this.csvNewFiles],
        csvDeletedFiles: [...this.csvDeletedFiles],
      },
    ];
  }

  private applyContentChange(file: string, value: unknown): void {
    if (this.selected?.file === file) {
      this.selected.content = value;
    }
    // El mismo fichero puede salir en varios sitios del mapa: todos muestran el contenido nuevo.
    this.replaceContent(file, value);
    if (this.source === 'folder' && file in this.folderContents) {
      this.folderContents[file] = value;
    }
    if (this.csvText !== null) {
      this.csvChanges = { ...this.csvChanges, [file]: value };
      this.desktop?.setCsvDirty(true);
    }
    if (this.jsonDocName !== null) {
      this.desktop?.setCsvDirty(this.jsonDocDirty);
    }
    if (this.selected) {
      this.selected = { ...this.selected };
    }
    // Con una carpeta o un CSV se vuelve a construir el mapa al momento, para que se vean las referencias
    // que se hayan añadido o quitado al editar; después se vuelve a seleccionar y centrar este fichero.
    if (this.source === 'folder') {
      this.refocusFile = file;
      this.reload();
    }
    this.lastAction =
      this.csvText !== null
        ? `edit → ${file} (sin guardar: Archivo → Guardar CSV o Ctrl/⌘ + S)`
        : this.jsonDocName !== null
          ? `edit → ${file} (sin guardar: Archivo → Guardar JSON o Ctrl/⌘ + S)`
          : `edit → ${file} (cambiado en memoria)`;
    console.log('[json-map demo] JSON editado', file, value);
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
      compileRenames(value as JmReferenceRule[]);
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

  /** Carga un CSV: sus ficheros pasan a ser la carpeta y se muestran todos con la raíz "#". */
  private loadCsvText(text: string, name: string, path: string | null): void {
    const contents = csvToDocuments(text, this.documentNameKey, this.documentValueKey);
    if (Object.keys(contents).length === 0) {
      this.setError(new Error(`El CSV ${name} no tiene ficheros que se puedan leer (mira la consola).`));
      return;
    }
    this.clearCsv();
    this.csvText = text;
    this.csvName = name;
    this.csvPath = path;
    this.csvSchemas = serverCsvSchemas(text);
    this.schemaByFile = serverCsvSchemaByFile(text);
    this.desktop?.setCsvDirty(false);
    this.folderContents = contents;
    this.folderFiles = Object.keys(contents).sort();
    this.folderOptions = this.folderFiles.map((fileName) => ({ label: fileName, value: fileName }));
    this.rootFile = this.folderFiles.includes(this.rootFile) ? this.rootFile : this.folderFiles[0];
    this.source = 'folder';
    this.loadAll();
  }

  /** El CSV con los cambios escritos y los ficheros nuevos al final, sin tocar nada más (ver updateCsvText). */
  private buildCsvText(): string {
    const newFileNames = new Set(this.csvNewFiles.map((newFile) => newFile.name));
    const changesToExisting = Object.fromEntries(
      Object.entries(this.csvChanges).filter(([fileName]) => !newFileNames.has(fileName)),
    );
    return updateCsvText(
      this.csvText ?? '',
      changesToExisting,
      this.folderContents,
      this.documentNameKey,
      this.documentValueKey,
      this.csvNewFiles,
      this.csvDeletedFiles,
    );
  }

  /** Comprueba el formulario Nuevo fichero. Devuelve el error, o null si está bien. */
  private validateNewFile(newFile: DemoNewCsvFile): string | null {
    if (!newFile.name) {
      return 'Escribe el nombre del fichero.';
    }
    if (/[;\r\n<>]/.test(newFile.name) || /\s/.test(newFile.name)) {
      return 'El nombre no puede tener espacios, punto y coma, saltos de línea ni < >.';
    }
    if (newFile.name in this.folderContents) {
      return `Ya existe un fichero llamado ${newFile.name}.`;
    }
    if (this.csvText === null) {
      // Sin CSV (ejemplo o carpeta, en memoria) no hay módulo, sección ni descripción.
      return null;
    }
    if (!newFile.module || !newFile.section || /[;\r\n]/.test(newFile.module + newFile.section)) {
      return 'Indica el módulo y la sección, sin punto y coma.';
    }
    if (/<\/?descProp>/i.test(newFile.description)) {
      return 'La descripción no puede contener la etiqueta <descProp>.';
    }
    return null;
  }

  private afterCsvSaved(text: string, name: string, path: string | null): void {
    const count = this.csvChangeCount;
    this.csvText = text;
    this.csvName = name;
    this.csvPath = path;
    this.csvChanges = {};
    this.csvNewFiles = [];
    this.csvDeletedFiles = [];
    this.desktop?.setCsvDirty(false);
    this.lastAction = `CSV guardado: ${name} (${count} fichero${count === 1 ? '' : 's'} cambiado${count === 1 ? '' : 's'})`;
  }

  /** Si hay cambios sin guardar, pregunta antes de perderlos. */
  private confirmDiscardCsvChanges(): boolean {
    return this.csvChangeCount === 0 || window.confirm(`Hay ${this.csvChangeCount} fichero(s) editados sin guardar en ${this.csvName || this.jsonDocName}. ¿Descartar los cambios?`);
  }

  private clearCsv(): void {
    this.csvSchemas = {};
    this.schemaByFile = {};
    this.schemaIssues = [];
    this.schemaErrorPointers = new Map();
    this.jsonDocName = null;
    this.jsonDocPath = null;
    this.jsonDocSavedText = '';
    this.csvText = null;
    this.csvName = '';
    this.csvPath = null;
    this.csvChanges = {};
    this.csvNewFiles = [];
    this.csvDeletedFiles = [];
    this.undoSteps = [];
    this.desktop?.setCsvDirty(false);
  }

  /** Pone el contenido nuevo en todos los items del árbol completo que son ese fichero. */
  private replaceContent(file: string, content: unknown): void {
    const walk = (node: JmNode): void => {
      if (node.file === file && !node.internal) {
        node.content = content;
      }
      node.children.forEach(walk);
    };
    if (this.fullTree) {
      walk(this.fullTree);
    }
  }

  private setTree(tree: JmNode): void {
    // Un árbol nuevo (carga, recarga o edición) siempre se ve en la vista normal.
    this.parentsViewFile = null;
    this.normalViewTree = null;
    this.fullTree = tree;
    const refocusFile = this.refocusFile;
    this.refocusFile = null;
    // Con una carpeta o un CSV se conocen todos los nombres, así que se busca el más parecido a cada uno.
    this.usageByFile = countUsages(tree);
    this.mapFiles = collectFiles(tree);
    this.brokenRefs = findBrokenReferences(tree, this.source === 'folder' ? this.folderFiles : []);
    this.validateSchemas();
    this.applyIsolatedFilter();
    this.loading = false;
    if (refocusFile) {
      this.refocus(refocusFile);
    }
  }

  /** Selecciona en el árbol nuevo el primer item que es ese fichero y lo centra (tras el centrado de la carga). */
  private refocus(file: string): void {
    const found = this.tree ? findByFile(this.tree, file) : null;
    if (!found) {
      return;
    }
    this.selected = found;
    setTimeout(() => this.map?.focusNode(found.id), 50);
  }

  /**
   * Abre el item seleccionado en el visor de edición (acción "edit" o botón Editar de la vista de lectura).
   * Solo los ficheros cargados se pueden editar; los cambios se quedan en memoria.
   */
  startEdit(): void {
    if (this.selected?.status !== 'loaded') {
      return;
    }
    // json-viewer 2 oculta las acciones de línea (sacar, traer, ir al fichero…) mientras se edita. Por eso
    // el diálogo se abre en lectura, con las acciones, y se edita con "Editar" o "Editar texto" de la cabecera.
    this.editViewerEditing = false;
    this.expanded = 'edit';
  }

  /** Botones Editar / Editar texto del diálogo de edición. */
  editSelected(mode: 'visual' | 'text'): void {
    this.editViewer?.edit(mode);
  }

  /** Texto de Repeticiones para la plantilla. */
  usageTextOf(file: string): string {
    return usageText(this.usageByFile.get(file));
  }

  /** Porcentaje entero para la tabla de referencias rotas. */
  percent(value: number | undefined): string {
    return value === undefined ? '' : `${Math.round(value * 100)} %`;
  }

  /** Marca o desmarca Ver → Mostrar ficheros aislados y vuelve a dibujar el mapa. */
  toggleIsolated(): void {
    this.showIsolated = !this.showIsolated;
    if (!this.parentsViewFile) {
      this.applyIsolatedFilter();
    }
  }

  /**
   * Botón junto a "Repeticiones": vista inversa del fichero. El fichero queda como raíz y a su derecha
   * salen los ficheros que lo usan, y quienes usan a estos, hasta los que no usa nadie.
   */
  showParentsView(node: JmNode): void {
    if (!this.fullTree) {
      return;
    }
    this.normalViewTree = this.tree;
    this.parentsViewFile = node.file;
    this.tree = buildParentsTree(this.fullTree, node.file);
    this.selected = this.tree;
    this.lastAction = `vista inversa: quién usa ${node.file}`;
  }

  /** Vuelve de la vista inversa a la vista normal, con el mismo fichero seleccionado y centrado. */
  closeParentsView(): void {
    const file = this.parentsViewFile;
    if (!file) {
      return;
    }
    this.parentsViewFile = null;
    this.tree = this.normalViewTree ?? this.fullTree;
    this.normalViewTree = null;
    this.refocus(file);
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

/**
 * Para cada fichero: cuántas veces sale en el mapa como hijo de otro (`appearances`) y desde cuántos sitios
 * distintos se le nombra (`places`: cada fichero padre + ruta cuenta una vez, aunque ese padre salga varias
 * veces). La raíz virtual "#" no cuenta como padre.
 */
function countUsages(root: JmNode): Map<string, DemoFileUsage> {
  const appearancesByFile = new Map<string, number>();
  const placesByFile = new Map<string, Set<string>>();
  const walk = (node: JmNode): void => {
    for (const child of node.children) {
      if (!node.virtual && child.reference) {
        appearancesByFile.set(child.file, (appearancesByFile.get(child.file) ?? 0) + 1);
        const places = placesByFile.get(child.file) ?? new Set<string>();
        places.add(`${node.file}@${child.reference.path}`);
        placesByFile.set(child.file, places);
      }
      walk(child);
    }
  };
  walk(root);
  return new Map(
    [...appearancesByFile.entries()].map(([file, appearances]) => [
      file,
      { appearances, places: placesByFile.get(file)?.size ?? 0 },
    ]),
  );
}

/** Texto de Repeticiones: "10 apariciones en 5 sitios", "1 aparición en 1 sitio"… */
export function usageText(usage: DemoFileUsage | undefined): string {
  if (!usage || usage.appearances === 0) {
    return 'ninguna: no lo usa ningún otro fichero';
  }
  const appearances = `${usage.appearances} ${usage.appearances === 1 ? 'aparición' : 'apariciones'}`;
  const places = `${usage.places} ${usage.places === 1 ? 'sitio' : 'sitios'}`;
  return `${appearances} en ${places}`;
}

/** Descarga un texto como fichero (navegador). */
function downloadText(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Primer item del árbol (en orden) que es ese fichero, o null. */
/** Ficheros del árbol (sin la raíz virtual ni bloques internos), sin repetir y ordenados. */
function collectFiles(root: JmNode): string[] {
  const files = new Set<string>();
  const walk = (node: JmNode): void => {
    if (!node.virtual && !node.internal) {
      files.add(node.file);
    }
    node.children.forEach(walk);
  };
  walk(root);
  return [...files].sort();
}

function findById(node: JmNode, id: string): JmNode | null {
  if (node.id === id) {
    return node;
  }
  for (const child of node.children) {
    const found = findById(child, id);
    if (found) {
      return found;
    }
  }
  return null;
}

function findByFile(node: JmNode, file: string): JmNode | null {
  if (node.file === file && !node.virtual) {
    return node;
  }
  for (const child of node.children) {
    const found = findByFile(child, file);
    if (found) {
      return found;
    }
  }
  return null;
}

/**
 * Devuelve el JSON con el valor de un JSON Pointer (`#/a/b/0`) sustituido. Cambia el objeto que recibe
 * (pásale una copia). La raíz (`#` o `#/`) no se puede sustituir y se devuelve tal cual.
 */
function setAtPointer(json: unknown, pointer: string, newValue: unknown): unknown {
  const segments = pointer
    .replace(/^#\/?/, '')
    .split('/')
    .filter((segment) => segment !== '')
    .map((segment) => segment.replace(/~1/g, '/').replace(/~0/g, '~'));
  if (segments.length === 0) {
    return json;
  }
  let container = json as Record<string, unknown>;
  for (const segment of segments.slice(0, -1)) {
    container = container[segment] as Record<string, unknown>;
  }
  container[segments[segments.length - 1]] = newValue;
  return json;
}

/**
 * "Traer aquí el contenido": sin `merge`, el valor del puntero pasa a ser `content`. Con `merge` (herencia,
 * `$$extends`), la propiedad del puntero desaparece y en su sitio se meten las propiedades de `content`,
 * salvo las que el objeto ya tiene (prevalecen las suyas, como en composeNode). Cambia `json` en su sitio.
 */
function inlineAtPointer(json: unknown, pointer: string, content: unknown, merge: boolean): unknown {
  if (!merge) {
    return setAtPointer(json, pointer, content);
  }
  const segments = pointerSegments(pointer);
  const extendsKey = segments[segments.length - 1];
  let target = json as Record<string, unknown>;
  for (const segment of segments.slice(0, -1)) {
    target = target[segment] as Record<string, unknown>;
  }
  const inherited = content as Record<string, unknown>;
  const entries: [string, unknown][] = [];
  for (const [key, value] of Object.entries(target)) {
    if (key === extendsKey) {
      entries.push(...Object.entries(inherited).filter(([inheritedKey]) => !(inheritedKey in target)));
    } else {
      entries.push([key, value]);
    }
  }
  // Se rehace el objeto en su sitio para conservar el orden y que valga también si es la raíz.
  for (const key of Object.keys(target)) {
    delete target[key];
  }
  for (const [key, value] of entries) {
    target[key] = value;
  }
  return json;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** Claves de un JSON Pointer (`#/a/b/0` → `['a', 'b', '0']`). */
function pointerSegments(pointer: string): string[] {
  return pointer
    .replace(/^#\/?/, '')
    .split('/')
    .filter((segment) => segment !== '')
    .map((segment) => segment.replace(/~1/g, '/').replace(/~0/g, '~'));
}

/** Escapa un texto para meterlo en el mensaje HTML del diálogo de confirmación. */
function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Ficheros de unos nodos, sin repetir: el mismo puede salir en varios sitios del mapa. */
function uniqueFiles(nodes: JmNode[]): string[] {
  return [...new Set(nodes.map((node) => node.file))];
}
