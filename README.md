# @robequiron/json-map

Librería de Angular 15 que lee una configuración repartida en varios ficheros JSON enlazados entre sí y la muestra como un mapa de nodos, al estilo de jsMind.

![Mapa de ejemplo](docs/preview.png)

Tiene dos piezas:

1. **`JsonTreeLoaderService`**: descarga el JSON raíz, encuentra las referencias a otros ficheros, los carga y devuelve el árbol.
2. **`<jm-json-map>`**: pinta ese árbol. Recibe los datos por el input `data` y los estilos por el input `config`, y avisa con `nodeSelect` cuando se hace clic en un nodo.

El árbol se carga fuera del componente y se le pasa por input, así cada pieza hace una sola cosa.

## Desarrollo

Es un workspace de Angular 15 con dos proyectos: la librería (`projects/json-map`) y una app de demo (`projects/demo`).

**Versiones:** el workspace usa **Angular 15.2.10**, la última de Angular 15 (`@angular/*` en `15.2.10`; `@angular/cli` y `@angular-devkit/build-angular` en `15.2.11`; `ng-packagr` 15.2.2 y TypeScript ~4.9.4), pensando en la app de Electron. La librería publicada pide `^15.0.0`, así que sirve en cualquier aplicación Angular 15. Node 14, 16 o 18.

El fichero `.npmrc` lleva `legacy-peer-deps=true` porque `@robequiron/json-viewer` 1.1.0, que solo usa la demo, declara Angular `^15.2.0`. Se puede quitar cuando json-viewer declare `^15.0.0`.

La demo usa también **PrimeNG 15.4.1** (el `p-dropdown` con filtro del desplegable Raíz, con su tema `lara-light-blue`) y `primeicons`. PrimeNG necesita `@angular/router` (15.2.10, como el resto). 15.4.1 es la última versión libre de PrimeNG 15; las 15.4.x-lts posteriores son de pago (LTS con licencia). La librería no depende de PrimeNG.

```bash
npm install
npm start            # arranca la demo en http://localhost:4201
npm run build        # compila la librería en dist/json-map, lista para publicar
```

| Script | Qué hace |
|---|---|
| `npm start` | `ng serve demo`. La demo usa el código fuente de la librería, así que los cambios se ven al momento |
| `npm run build` | `ng build json-map` y copia este README a `dist/json-map` |
| `npm run watch` | Compila la librería cada vez que cambia algo |
| `npm run build:demo` | Compila la demo en `dist/demo` |
| `npm run publish:json-map:check` | Compila y hace un ensayo de la publicación (`--dry-run`): enseña qué ficheros se subirían, sin subir nada |
| `npm run publish:json-map` | Compila y publica `@robequiron/json-map` en npm |
| `npm run demo:documents` | Regenera `projects/demo/src/assets/documents.json` (la respuesta de ejemplo del backend para **Todos (#)**) con todos los JSON de `assets/config`. Se ejecuta solo antes de `npm start` |
| `npm run demo:html` | Regenera `demo-html/index.html`, una versión de la demo en un solo fichero que se abre con doble clic |

Para publicar: sube la versión en `projects/json-map/package.json`, prueba con `npm run publish:json-map:check` y publica con `npm run publish:json-map`.

En la demo:

- **baseUrl y Raíz:** de dónde carga los JSON. Por defecto, los de ejemplo de `projects/demo/src/assets/config/`. Si pones la URL de tu servidor, se cargan de ahí, siempre que el servidor lo permita (CORS). Con una carpeta o un CSV cargado, **Volver al ejemplo** restaura la `baseUrl` y la raíz del ejemplo.
- **Abrir carpeta de JSON…:** carga una carpeta del ordenador. Los ficheros no salen del navegador. El desplegable **Raíz** es un `p-dropdown` de PrimeNG con el filtro dentro y una X para limpiarlo (`showClear`): al limpiarlo no queda ningún fichero elegido y se ven todos los JSON con la raíz `#`: al abrirlo, escribes y solo quedan los JSON que contienen ese texto. Las opciones van como `{ label, value }` con `filterBy="label"`: con un array de textos y scroll virtual el filtro de PrimeNG 15.4.1 no mostraba bien los resultados.
- **Barra de menús** (en `menus`, en `app.component.ts`, con la misma forma que la plantilla de menús de Electron, para pasarla tal cual a la barra nativa):
  - **Archivo:** Abrir carpeta de JSON… (todos los JSON de una carpeta), Abrir JSON… (un solo JSON con sus bloques internos), Guardar JSON y Guardar JSON como… (con un JSON abierto), Abrir CSV…, Guardar CSV (Ctrl/⌘ + S) y Guardar CSV como… (estas dos, con un CSV abierto), Todos los JSON (#), Exportar a PDF… y Recargar. **Recargar** vuelve a cargar lo que se está viendo: si es el bosque `#` (Todos los JSON o Abrir CSV), vuelve a `#`, no a un fichero suelto.
  - **Ayuda:** Guía de uso y Acerca de json-map. La **guía de uso** está dentro de la propia app, en un diálogo con índice a la izquierda (abrir JSON, el mapa, el panel, editar y guardar, sacar y traer bloques, JSON internos, CSV, reglas, herramientas y atajos de teclado); no abre ninguna página de fuera. Es el componente `HelpComponent` de la demo (`projects/demo/src/app/help/`): para cambiar la ayuda, se edita `help.component.html`. Las capturas de pantalla de la ayuda están en `projects/demo/src/assets/help/` y se ponen con `<figure class="shot">` (imagen y pie).
  - La barra de menús va a la izquierda, al principio de la barra. El título "json-map" ya no se muestra: está en Ayuda → Acerca de.
  - **Ayuda → Acerca de json-map:** un cuadro de diálogo pequeño, igual que el del generador de JSON Schema, con el icono de la aplicación (`electron/icons/icon.svg`), el nombre, la descripción, la versión y el autor. El nombre, la versión y el autor salen del `package.json` de la raíz (`build.productName`, `version` y `author`): al subir ahí la versión, cambia también aquí. Se cierra con **Cerrar**, con Esc o pulsando fuera.
  - **Archivo → Configuración…:** diálogo con el **tema por defecto**, los **niveles desplegados al cargar** (todo, 1, 2 o 3) y los **iconos de los ficheros**: casilla para mostrarlos u ocultarlos en el mapa, un desplegable con todos los ficheros del mapa y **Poner icono…** (abre el selector de iconos y vuelve a Configuración), y la lista de iconos puestos con **Cambiar** y **Quitar**. Se aplica al momento y se guarda en `localStorage` (`json-map.settings`; los iconos en `json-map.node-icons`), también en la app de escritorio. El tema y los niveles de **Ver** cambian solo la sesión actual.
  - **Editar:** Deshacer (Ctrl/⌘ + Z).
  - **Ver:** Expandir todo, Restablecer vista, niveles desplegados al cargar y tema (estos dos cambian el input `config`). El tema **Oscuro** cambia toda la aplicación, no solo el mapa: barra, menús, panel derecho, visor de JSON, ayuda y diálogos; en la app de escritorio, también la barra de título. Los colores de la demo son las variables `--app-*` de `projects/demo/src/styles.scss`, con su versión oscura en `html.app-dark`.
  - **Ver → Mostrar ficheros aislados (N):** casilla marcada por defecto. Desmarcada, la vista `#` (Todos los JSON o Abrir CSV) deja de dibujar los aislados, los ficheros que ni usa nadie ni apuntan a otros, para que el mapa no se alargue. No se pierden: el informe y el PDF los siguen marcando como aislados, y vuelven al marcar la casilla. N es cuántos hay.
  - **Herramientas:** Input `[config]` (solo en la demo web, como muestra de la librería; en la app de escritorio no aparece) y Reglas a pantalla completa (las reglas se pueden editar en caliente) (en la app de escritorio las reglas editadas se guardan, y el visor tiene **Restaurar original**; ver "App de escritorio"). Si `rules.json` tiene un error, el menú se pone en rojo.
  - **Herramientas → Renombrar propiedades…:** con una carpeta, un CSV o un JSON abierto, cambia el nombre de las propiedades según las reglas con `renameTo` de `rules.json`, en todos los ficheros. Antes pide confirmación con un resumen (cuántas, cuáles y en qué ficheros); queda sin guardar hasta Ctrl/⌘ + S y se puede deshacer. Ver "Renombrar propiedades (`renameKeys`)".
  - **Herramientas → Referencias rotas (N):** lista los ficheros que algún JSON nombra y no se han podido cargar (los que salen en rojo), con quién los usa y con qué propiedad. Con una carpeta o un CSV cargado añade el fichero existente con el nombre más parecido y el porcentaje de parecido: un parecido alto (en naranja, desde el 90 %) suele ser una errata, como `pedido` frente a `pedio`. El menú se pone en rojo si hay alguna.
- **Panel derecho:** está cerrado y el mapa ocupa todo el ancho. Se abre al hacer clic en un item (o con las acciones Ver y Editar) y se cierra con la ✕ o con Esc. La vista de lectura a pantalla completa (acción Ver o Ampliar) tiene un botón **Editar** en la cabecera que pasa directamente al modo edición del mismo fichero (solo si se ha cargado bien; los cambios se quedan en memoria).
- **Repeticiones:** en el panel, p. ej. **10 apariciones en 5 sitios**: las veces que el fichero sale en el mapa completo como hijo de otro, y desde cuántos sitios distintos se le nombra (cada fichero padre + ruta cuenta una vez; un mismo padre puede salir varias veces en el mapa). Los sitios coinciden con los padres de la vista inversa. Dice «ninguna» si es una raíz. Se cuenta sobre el árbol entero, aunque estés en "Ver desde aquí" o con los aislados ocultos.
- **Vista inversa (quién usa un fichero):** junto a **Repeticiones**, el icono de árbol cambia el mapa a una vista especial: el fichero queda como raíz y a su derecha salen los ficheros que lo usan, y quienes usan a estos, hasta los puntos de entrada. Las líneas dicen con qué propiedad lo nombra cada padre. Para que se note que no es la vista normal, el mapa lleva un marco ámbar y un aviso arriba con el botón **Volver a la vista normal** (también en **Ver**); al volver, el fichero queda seleccionado y centrado. Una recarga o una edición vuelven también a la vista normal.
- **Ir al padre:** en el panel, junto a **Ruta en el padre**, el icono ↗ abre el fichero padre en el panel, lo selecciona y centra en el mapa (`focusNode(id)` de la librería) y marca en el visor la línea que nombra al hijo.
- **Acciones:** al pasar el ratón por un nodo salen los botones, definidos en `projects/demo/src/assets/node-actions.json`; la última pulsada se ve arriba del panel derecho.
- **Clic en un nodo:** a la derecha aparece lo que emite `nodeSelect`, con el `content` en [@robequiron/json-viewer](https://www.npmjs.com/package/@robequiron/json-viewer) (buscador, plegado y copiar). La demo usa ese visor, pero la librería json-map no depende de él.

## App de escritorio (Electron)

La demo también se abre como aplicación de escritorio con **Electron 45.7.0**, y **electron-builder 26.18.0** genera el instalador. La librería no cambia: Electron solo envuelve la demo. Lo instala `npm install` como el resto (son dependencias de desarrollo).

| Script | Qué hace |
|---|---|
| `npm run electron:start` | Compila la demo (`dist/demo`) y la abre en Electron, sin servidor |
| `npm run electron:dist` | Compila la demo y genera el instalador `.dmg` de Mac en `release/` |
| `npm run electron:dist:win` | Compila la demo y genera los ejecutables de Windows (64 bits) en `release/`: instalador y portable |

Cómo está montado (`electron/main.js`):

- La demo se sirve con un protocolo propio, `app://demo/`, y no con `file://`, porque con `file://` Chromium bloquea las peticiones a `assets` (`rules.json`, `node-actions.json`, los JSON de ejemplo) y la demo no cargaría nada.
- La ventana usa `contextIsolation`, `sandbox` y sin `nodeIntegration`: la página no tiene acceso a Node.
- Menú nativo mínimo (el de la app en Mac, Edición, Ver y Ventana) para que funcionen Copiar/Pegar, Recargar y las herramientas de desarrollo. Los menús Archivo / Ver / Herramientas siguen siendo los de la barra de la demo; como están definidos como datos (`get menus()`), el siguiente paso es pasarlos al menú nativo.
- Los enlaces `http(s)` externos se abren en el navegador del sistema.
- **Reglas guardadas.** En la app de escritorio, las reglas que editas en **Herramientas → Reglas** (Editar y Ctrl/⌘ + Enter) se guardan al aplicarlas y se usan al volver a abrir la app. El `rules.json` original va dentro de la app y no se toca: las editadas se guardan aparte, en la carpeta de datos de la app (en Mac, `~/Library/Application Support/JSON Map/rules.json`). **Restaurar original** (solo en el visor de reglas) borra las guardadas y vuelve a las de `assets/rules.json`. Si las guardadas no son válidas, se avisa en la consola y se usan las originales. En el navegador los cambios siguen durando solo mientras la página está abierta.
- `electron/preload.js` es el puente entre la página y Electron: solo expone `window.jsonMapDesktop` con `loadRules`, `saveRules` y `resetRules`.
- **Icono.** Está en `electron/icons/`: `icon.icns` para Mac, `icon.ico` para Windows y `icon.png` para el Dock con `electron:start`. Se han sacado de los tres `.svg` de esa carpeta; `icon-small.svg` es la versión con menos trazos para 16, 24 y 32 px. El de la web es `projects/demo/src/assets/favicon.ico`.
- **Nombre.** En Mac, `electron:start` abre una copia de Electron con el nombre y el icono de la aplicación, para que el Dock no ponga «Electron». La hace `scripts/electron-start.js` la primera vez y la guarda en `node_modules/.cache/electron-app`.

### Generar el `.dmg`

```bash
npm install            # la primera vez, o cuando cambien las dependencias
npm run electron:dist  # → release/JSON Map-1.1.0-arm64.dmg en un Mac con Apple Silicon
```

- Se genera para la arquitectura del Mac donde se ejecuta (Apple Silicon → `arm64`, Intel → `x64`). Para los dos a la vez: `npx electron-builder --mac dmg --arm64 --x64` después de `ng build demo`.
- El nombre y la versión salen de `build.productName` y de `version` en el `package.json` de la raíz.
- El `.dmg` **no está firmado** con un certificado de Apple. Al abrir la app la primera vez, macOS avisa de que es de un desarrollador no identificado: clic derecho sobre la app → **Abrir** → **Abrir**. Para distribuirla sin aviso hace falta una cuenta de Apple Developer y firmar y notarizar.
- `release/` está en `.gitignore`.

### Generar el programa para Windows

```bash
npm run electron:dist:win
# → release/JSON Map-Setup-1.1.0.exe     instalador (deja elegir la carpeta de instalación)
# → release/JSON Map-Portable-1.1.0.exe  portable: un solo .exe que se ejecuta sin instalar
```

- Se puede generar desde el Mac: electron-builder descarga lo necesario (NSIS) la primera vez. No hace falta Wine: el `.exe` lleva el icono y los datos de versión, pero no va firmado (`signExecutable: false`).
- Es para Windows de 64 bits (`--x64`), que es lo habitual. Para equipos ARM, `npx electron-builder --win --arm64` después de `ng build demo`.
- Como no va firmado, Windows SmartScreen avisa la primera vez ("Windows protegió su PC"): **Más información** → **Ejecutar de todas formas**. Para distribuirlo sin aviso hace falta un certificado de firma de código.
- Las reglas editadas se guardan en `%APPDATA%\JSON Map\rules.json`.

## Uso rápido

```ts
// app.module.ts
import { JsonMapModule } from '@robequiron/json-map';

@NgModule({
  imports: [JsonMapModule],
})
export class AppModule {}
```

```ts
// config-map.component.ts
import { Component, OnInit } from '@angular/core';
import { JmMapConfig, JmNode, JsonTreeLoaderService } from '@robequiron/json-map';

@Component({
  selector: 'app-config-map',
  templateUrl: './config-map.component.html',
})
export class ConfigMapComponent implements OnInit {
  tree: JmNode | null = null;
  mapConfig: JmMapConfig = {
    theme: { rootBackground: '#0f766e', rootBorder: '#115e59' },
  };

  constructor(private readonly loader: JsonTreeLoaderService) {}

  ngOnInit(): void {
    this.loader
      .loadTree('widget.summary.json', { baseUrl: 'https://mi-servidor/config/' })
      .subscribe((tree) => (this.tree = tree));
  }

  onSelect(node: JmNode): void {
    console.log(node.file, node.content);
  }
}
```

```html
<!-- config-map.component.html -->
<div style="height: 600px">
  <jm-json-map [data]="tree" [config]="mapConfig" (nodeSelect)="onSelect($event)"></jm-json-map>
</div>
```

El componente ocupa el alto y el ancho de su contenedor, con un mínimo de 300 px.

## El componente `<jm-json-map>`

| | Nombre | Tipo | Para qué sirve |
|---|---|---|---|
| Input | `data` | `JmNode` | Árbol que devuelve `loadTree(...)` |
| Input | `config` | `JmMapConfig` | Tema, medidas y zoom. Todo opcional |
| Input | `actions` | `JmNodeAction[]` | Botones que aparecen encima de un item al pasar el ratón |
| Input | `searchable` | `boolean` | Muestra el buscador de ficheros. Por defecto `true` |
| Input | `searchPlaceholder` | `string` | Texto de ayuda del buscador. Por defecto `Buscar fichero, propiedad o valor` |
| Input | `searchScope` | `'all' \| 'name' \| 'content'` | Dónde busca: todo, solo el nombre del fichero o solo el contenido. Por defecto `all` |
| Input | `navigable` | `boolean` | Muestra debajo de cada item los botones "Ver desde aquí" y "Volver a la raíz". Por defecto `true` |
| Input | `centerButton` | `boolean` | Muestra el botón flotante para centrar el nodo principal. Por defecto `true` |
| Input | `centerOnLoad` | `boolean` | Al cargar un árbol nuevo en `data`, o al cambiar `layout.initialExpandDepth` en `config` (p. ej. Ver → Desplegar N niveles), centra el nodo principal (como el botón de la casa), para que no quede debajo del buscador. Por defecto `true` |
| Input | `zoomControls` | `boolean` | Barra de zoom arriba a la izquierda: un carril con una lupa que se arrastra (izquierda aleja, derecha acerca) y el porcentaje debajo ([explicación](#zoom-zoom)). Se oculta con `zoom.enabled: false`. Por defecto `true` |
| Input | `verticalScroll` | `boolean` | Barra fina de desplazamiento vertical en el borde izquierdo, con marcas y un círculo que se arrastra (o se pulsa el carril) para subir o bajar por el mapa. Mismo color que las líneas (`--jm-line-color`), al 30 % de opacidad salvo con el ratón encima, sobre una franja opaca del color del fondo (`--jm-background`) que tapa, hasta el borde izquierdo, los nodos que pasan por debajo, igual que en la barra de zoom; el círculo es igual que el de la barra de zoom: mismo tamaño, atenuado en reposo y del color de los botones con el ratón encima. Se agarra pulsando el círculo o cualquier punto del carril y se sube o baja manteniendo pulsado; el arrastre sigue aunque el cursor se salga de la barra (pointer events con captura), con ratón, trackpad o pantalla táctil. Cursor de mano abierta encima y cerrada al arrastrar. Solo sale si el mapa es más alto que la vista. Por defecto `true` |
| Input | `sortable` | `boolean` | Permite arrastrar un nodo para cambiarlo de orden entre los de su nivel ([explicación](#ordenar-arrastrando-sortable)). Por defecto `false` |
| Input | `nodeIcons` | `JmNodeIcon[]` | Iconos con color delante del nombre de los nodos ([explicación](#iconos-en-los-nodos-nodeicons)). Por defecto, ninguno |
| Input | `multiSelect` | `boolean` | Permite seleccionar varios nodos ([explicación](#selección-múltiple-multiselect)). Por defecto `false` |
| Input | `selectionActions` | `JmNodeAction[]` | Acciones comunes de los nodos seleccionados, en una barra abajo |
| Output | `nodeSelect` | `JmNode` | Clic en un nodo. Trae el fichero, su `content` y la referencia |
| Output | `nodeToggle` | `JmNodeToggleEvent` | Se ha plegado o desplegado un nodo |
| Output | `nodeAction` | `JmNodeActionEvent` | Se ha pulsado una de las `actions`: `{ action, node }` |
| Output | `nodeMove` | `JmNodeMoveEvent` | Con `sortable`, se ha soltado un nodo en otra posición: `{ node, parent, previousIndex, index }` |
| Output | `selectionChange` | `JmNode[]` | Con `multiSelect`, han cambiado los nodos seleccionados. Los trae todos |
| Output | `selectionAction` | `JmSelectionActionEvent` | Se ha pulsado una de las `selectionActions`: `{ action, nodes }` |
| Output | `rootChange` | `JmNode \| null` | Ha cambiado la raíz mostrada: el item elegido, o `null` al volver al árbol completo |
| Output | `searchChange` | `string` | Ha cambiado el texto del buscador |

Qué se puede hacer en el mapa:

- **Clic en un nodo**: lo selecciona (borde naranja) y emite `nodeSelect`.
- **Botón `−` / `+`** a la derecha del nodo: pliega o despliega sus hijos.
- **Rueda del ratón**: zoom, centrado en el puntero.
- **Arrastrar el fondo**: mueve el mapa.
- **Arrastrar un nodo**: mueve el mapa o, con `sortable`, cambia el nodo de orden.
- **Mayús + arrastrar** o **Mayús, Ctrl o ⌘ + clic**, con `multiSelect`: selecciona varios nodos.
- **Pasar el ratón** por un nodo: muestra la URL completa y, si lo hay, el error, y enseña encima sus acciones.

Cómo se ve cada estado:

| Estado | Aspecto |
|---|---|
| Raíz | Azul, texto en negrita |
| `loaded` | Blanco con borde gris |
| `error` | Rojo, con la línea discontinua en rojo |
| `cycle` / `max-depth` | Gris con borde discontinuo |

Métodos públicos, accesibles con `@ViewChild(JsonMapComponent)`: `resetView()` vuelve al zoom inicial, `expandAll()` despliega todo, `setCollapsed(ids, plegado)` pliega o despliega esos nodos, `clearSelection()` quita la selección múltiple, `zoomIn()`, `zoomOut()` y `zoomReset()` cambian el zoom, `setRoot(nodo)` y `resetRoot()` cambian la raíz mostrada, `search(texto)` busca, `goToMatch(1 | -1)` va al resultado siguiente o anterior y `clearSearch()` borra la búsqueda.

### Centrar el nodo principal

Con mapas muy altos, la raíz queda lejos y hay que bajar mucho para llegar a ella. El botón flotante de la esquina inferior izquierda (icono de casa) la centra en pantalla, sin cambiar el zoom. En reposo se ve atenuado, del mismo gris que la lupa de la barra de zoom, y destaca con el ratón encima. Además, por defecto el mapa se centra solo al cargar un árbol nuevo (`[centerOnLoad]="false"` para no hacerlo). Se oculta con `[centerButton]="false"`, y desde código se llama a `centerRoot()`:

```ts
@ViewChild(JsonMapComponent) map?: JsonMapComponent;

centrar(): void {
  this.map?.centerRoot(); // centra la raíz que se está viendo (la de "Ver desde aquí", si la hay)
}
```

En la demo también está en **Ver → Centrar nodo principal**.

Para llevar al usuario a un item concreto, `focusNode(id)` lo selecciona y lo centra (sin emitir `nodeSelect`). Si está en una rama plegada, solo lo marca como seleccionado:

```ts
this.map?.focusNode(padre.id);
```

### Navegación: ver desde un item

Al pasar el ratón por un item, debajo aparecen hasta dos botones:

- **→ Ver desde aquí:** ese item pasa a ser la raíz del mapa y solo se ve su rama. Sale en los items que tienen hijos y no son ya la raíz.
- **⌂ Volver a la raíz:** vuelve a mostrar el árbol completo. Sale en todos los items mientras se está viendo una rama.

Cada cambio emite `rootChange`. Desde código: `setRoot(nodo)` y `resetRoot()`. Si cambia `data`, se vuelve a la raíz del árbol. El buscador busca solo en la rama que se está viendo.

### Ordenar arrastrando (`sortable`)

Viene desactivado, porque al mostrar ficheros JSON el orden no se cambia. Con `[sortable]="true"`, al arrastrar un nodo arriba o abajo el nodo se mueve con su rama y sus líneas, y una marca señala dónde quedaría entre los de su nivel. **Esc** cancela, y cerca del borde el mapa se desplaza solo. Un nodo no se puede pasar a otro padre.

El componente no cambia los datos: al soltar emite `nodeMove`, y la aplicación reordena `parent.children`. Para que se dibuje de nuevo sin perder el zoom ni la selección, se conserva el mismo objeto `data` y se renueva `config`:

```html
<jm-json-map [data]="tree" [config]="config" [sortable]="true" (nodeMove)="onNodeMove($event)"></jm-json-map>
```

```ts
onNodeMove({ parent, previousIndex, index }: JmNodeMoveEvent): void {
  const [movedNode] = parent.children.splice(previousIndex, 1);
  parent.children.splice(index, 0, movedNode);
  this.config = { ...this.config };
}
```

En la demo se activa en **Ver → Ordenar arrastrando**. Solo cambia el orden en el mapa, no en los ficheros.

### Iconos en los nodos (`nodeIcons`)

Cada elemento dice a qué ficheros se les pone un icono y de qué color. A cada nodo se le pone el primero que coincide; los nodos sin ninguno se ven como siempre.

| Propiedad | Para qué sirve |
|---|---|
| `file` | Nombre exacto del fichero |
| `filePattern` | Sin `file`, expresión regular que tiene que cumplir el nombre, sin distinguir mayúsculas |
| `icon` | Clases del icono, por ejemplo de PrimeIcons: `pi pi-filter`. La aplicación tiene que cargar esa fuente |
| `color` | Color CSS. Sin él, el del texto del nodo |

```ts
nodeIcons: JmNodeIcon[] = [
  { file: 'widget.config.json', icon: 'pi pi-home' },
  { filePattern: '\\.filter\\.json$', icon: 'pi pi-filter', color: '#16a34a' },
];
```

```html
<jm-json-map [data]="tree" [nodeIcons]="nodeIcons"></jm-json-map>
```

El nodo se ensancha para que quepa el icono (también por encima de `nodeMaxWidth`), así que el nombre no se corta más que sin él. Sale también en `toSvg()`, pero el documento donde se use ese SVG tiene que cargar la fuente de los iconos.

En la demo se ponen a mano: en el panel derecho, **Icono → Poner icono**, o con varios nodos seleccionados, **Icono** en la barra de abajo. Se elige entre todos los PrimeIcons, con buscador y color, y ahí mismo se quita. El icono es del fichero: sale en todos los sitios del mapa donde aparece. Se recuerdan en el navegador (o en la app de escritorio) por nombre de fichero; no se guardan en los JSON ni en el CSV. El PDF los incluye.

### Selección múltiple (`multiSelect`)

Viene desactivada. Con `[multiSelect]="true"`:

- **Mayús + arrastrar** dibuja un recuadro y selecciona los nodos que toca, además de los que ya lo estaban.
- **Mayús, Ctrl o ⌘ + clic** añade o quita un nodo. Al empezar, entra también el que estaba seleccionado con un clic.
- Un **clic** normal en un nodo, **Esc** o la ✕ de la barra quitan la selección. También se quita al cambiar `data` o la raíz mostrada.

Con algo seleccionado sale abajo una barra con cuántos hay y las `selectionActions`, que tienen la misma forma que `actions`, aunque aquí se ven a la vez `icon` y `text`. Con `statuses`, la acción solo recibe los nodos en esos estados, y no sale si no hay ninguno.

```html
<jm-json-map
  [data]="tree"
  [multiSelect]="true"
  [selectionActions]="[{ name: 'copy', icon: 'pi pi-copy', text: 'Copiar nombres' }]"
  (selectionAction)="onSelectionAction($event)"
></jm-json-map>
```

Si la aplicación usa Esc para cerrar algo suyo, con `event.preventDefault()` el mapa conserva la selección.

En la demo las acciones comunes son **Icono**, **Copiar nombres** (uno por línea, sin repetir), **Plegar** y **Desplegar**.

### Buscador

Arriba a la derecha del mapa solo se ve una **lupa**, para no tapar la raíz, que se dibuja a la izquierda. Es igual que el botón de la casa: atenuada en reposo, destaca con el ratón encima. Al pulsarla se abre la caja de búsqueda con el cursor dentro; la ✕ o Esc borran la búsqueda y la vuelven a dejar en la lupa. Con una búsqueda activa, la caja se queda abierta.

En la esquina superior izquierda hay una caja de búsqueda que busca, sin distinguir mayúsculas:

- **Todo** (por defecto): en el nombre del fichero y dentro del JSON.
- **Nombre**: solo en el nombre del fichero.
- **Contenido**: solo dentro del JSON, en los nombres de las propiedades y en sus valores (textos, números y booleanos), a cualquier profundidad.

Se elige en el desplegable de la propia caja o con el input `searchScope` (`'all' | 'name' | 'content'`). Al escribir:

- Los items que coinciden se resaltan en ámbar y el resto se atenúa.
- Se despliegan los nodos que escondían algún resultado.
- El mapa se centra en el primer resultado y se ve la posición: «2 de 5».

**Enter** va al siguiente, **Mayús + Enter** al anterior y **Esc** borra la búsqueda. Si cambia `data`, la búsqueda se repite sobre el árbol nuevo. Busca solo en la rama que se está viendo. Los colores se cambian con `matchBackground` y `matchBorder` del tema.

Cada cambio del texto emite `searchChange`, para que la aplicación busque lo mismo en otros sitios. En la demo, al abrir un item con una búsqueda activa, el json-viewer del panel busca el mismo texto y marca dónde está dentro del JSON.

Ejemplo: buscando `COMBO` en **Contenido** se resaltan los ficheros de filtros; buscando `path`, los de columnas.

### Tema (`theme`)

Cada propiedad se convierte en una variable CSS del componente: `nodeBackground` pasa a ser `--jm-node-background`. Los números se entienden como píxeles.

| Propiedad | Por defecto | Qué cambia |
|---|---|---|
| `background` | `#f8fafc` | Fondo del lienzo |
| `fontFamily` | `system-ui, …` | Fuente |
| `fontSize` | `13` | Letra de los nodos |
| `nodeBackground` / `nodeBorder` / `nodeText` | `#ffffff` / `#94a3b8` / `#1e293b` | Nodo normal |
| `nodeRadius` | `8` | Redondeo de las esquinas |
| `borderWidth` | `1.5` | Grosor del borde |
| `rootBackground` / `rootBorder` / `rootText` | `#3b82f6` / `#2563eb` / `#ffffff` | Nodo raíz |
| `selectedBorder` | `#f59e0b` | Borde del nodo seleccionado o bajo el ratón |
| `errorBackground` / `errorBorder` | `#fee2e2` / `#ef4444` | Fichero que no se pudo cargar |
| `cycleBackground` / `cycleBorder` | `#f1f5f9` / `#94a3b8` | Fichero repetido en su rama (bucle) |
| `lineColor` / `lineWidth` | `#94a3b8` / `1.5` | Líneas |
| `labelColor` / `labelFontSize` | `#64748b` / `11` | Etiqueta de las líneas |
| `toggleBackground` | `#ffffff` | Botón de plegar |
| `actionBackground` / `actionBorder` / `actionIcon` | `#ffffff` / `#94a3b8` / `#475569` | Botones de acción. En un tema oscuro, cambia los tres: no salen de los colores del nodo |
| `actionHoverBackground` / `actionHoverIcon` | `#3b82f6` / `#ffffff` | Botón de acción bajo el ratón. Si cambias `rootBackground` y no `actionHoverBackground`, este toma el mismo color que la raíz |
| `matchBackground` / `matchBorder` | `#fef3c7` / `#f59e0b` | Items que coinciden con la búsqueda. En un tema oscuro, cambia el fondo para que el texto se lea |
| `internalBackground` / `internalBorder` / `internalText` | `#f0f9ff` / `#38bdf8` / `#0c4a6e` | Items con referencia interna (contenido dentro del mismo fichero). En un tema oscuro, cambia los tres para que el texto se lea |

Las variables también se pueden cambiar solo con CSS, sin tocar `config`:

```scss
jm-json-map {
  --jm-root-background: #0f766e;
}
```

### Disposición (`layout`)

| Propiedad | Por defecto | Qué cambia |
|---|---|---|
| `nodeHeight` | `36` | Alto de los nodos |
| `nodeMinWidth` / `nodeMaxWidth` | `80` / `240` | Ancho mínimo y máximo. Si el nombre no cabe, se corta con "…" |
| `nodePaddingX` | `14` | Margen del texto dentro del nodo |
| `horizontalGap` | `110` | Separación entre niveles (ahí va la etiqueta) |
| `verticalGap` | `16` | Separación entre hermanos |
| `padding` | `40` | Margen alrededor del mapa (deja sitio a las acciones de los nodos de arriba) |
| `initialExpandDepth` | todo | Niveles desplegados al cargar |

### Mapas grandes (rendimiento)

Con cientos de ficheros (un CSV del servidor tiene unos 700) el mapa solo **pinta lo que cae dentro de la vista**, con un margen de media pantalla alrededor: al moverse o hacer zoom, entran los nodos y líneas que se acercan y salen los que se alejan. El arrastre de la vista y la rueda se escuchan **fuera de Angular** (`NgZone.runOutsideAngular`) y solo repintan el mapa, como mucho una vez por frame (`requestAnimationFrame`), sin revisar el resto de la aplicación. No cambia nada en el uso del componente.

### Zoom (`zoom`)

| Propiedad | Por defecto | Qué cambia |
|---|---|---|
| `enabled` | `true` | Activa el zoom con la rueda y el arrastre |
| `min` / `max` | `0.3` / `2.5` | Límites del zoom |

La barra de zoom (`zoomControls`) va de `min` a `max`. Se arrastra la lupa o se pulsa en cualquier punto del carril, y el centro de la vista no se mueve. Cerca del 100 % la lupa se queda en el 100 %, y pulsar el porcentaje vuelve a él. Con la barra enfocada, las flechas acercan y alejan, e Inicio vuelve al 100 %. La rueda del ratón mueve también la lupa. En reposo la barra se ve atenuada, para no distraer del mapa; con el ratón encima, enfocada o al arrastrar, se ve del todo y la lupa toma el color de los botones (`actionHoverBackground`) y crece un poco. En pantallas táctiles se ve siempre.

## Cargar el árbol (`JsonTreeLoaderService`)

```ts
this.loader.loadTree('widget.summary.json', {
  baseUrl: 'https://mi-servidor/config/',
  rules: JM_DEFAULT_RULES,   // opcional: son las de por defecto
  maxDepth: 20,              // opcional
});
```

**Con token:** si el servidor pide autenticación, añade el token con un `HttpInterceptor` en tu aplicación. El servicio usa `HttpClient`, así que el interceptor actúa también sobre sus peticiones.

Si siempre se usa la misma configuración, se puede dejar fija con `JsonMapModule.forRoot({ baseUrl: '...' })` y llamar solo a `loadTree('widget.summary.json')`.

### Todos los JSON a la vez: raíz virtual `#` (`loadForest`)

Si el backend devuelve todos los JSON en una sola respuesta, `loadForest` monta un "bosque": un item raíz virtual `#` del que cuelgan los ficheros que **ningún otro referencia**, cada uno con sus hijos. No descarga nada más.

```ts
// Respuesta del backend: un array con todos los JSON
// [{ "prop": "widget.config.json", "value": { … } }, { "prop": "widget.pedidos.column.json", "value": [ … ] }]

this.http.get<unknown>('/api/configuraciones').subscribe((documents) =>
  this.loader
    .loadForest(documents, { rules, nameKey: 'prop', valueKey: 'value' })
    .subscribe((tree) => (this.tree = tree)),
);
```

| Opción | Por defecto | Para qué sirve |
|---|---|---|
| `nameKey` | `prop` | Propiedad de cada elemento con el nombre que identifica el JSON; es el que se usa para resolver referencias como `"prop:widget.pedidos.column.json"` |
| `valueKey` | `value` | Propiedad con el contenido. Si un elemento no la tiene, se toma el elemento entero |
| `rules`, `maxDepth` | las de siempre | Igual que en `loadTree` |

También acepta un objeto con el nombre como clave: `{ "widget.config.json": { … }, … }`.

Resultado con los JSON de la demo:

```
#                                    (virtual)
├─ widget.config.internal.json
│   └─ widget.config.pedidos.json  (interno) …
├─ widget.config.json
│   └─ widget.config.pedidos.json …
└─ widget.suelto.json                (aislado)
```

- Los ficheros referenciados no cuelgan de `#`: aparecen dentro de su padre, para no repetirlos.
- Los que no tienen referencias ni de entrada ni de salida llevan `isolated: true` y se ven con borde de puntos y texto en cursiva. Nunca se omiten.
- Si un grupo de ficheros solo se referencian entre sí (un bucle sin entrada), el primero también cuelga de `#`, para que no se pierda ninguno.
- El item `#` lleva `virtual: true`; `composeNode` sobre él devuelve un objeto con cada fichero raíz compuesto.
- Los elementos sin `nameKey` de tipo texto se ignoran con un aviso en la consola.

Sin Angular: `buildForest(toDocumentMap(respuesta, { nameKey, valueKey }), { rules })`.

En la demo, el botón **Todos (#)** usa `assets/documents.json` (una respuesta de ejemplo con este formato) o, si has abierto una carpeta, sus ficheros.

`documents.json` se genera a partir de `assets/config` con `projects/demo/scripts/build-documents.mjs`, que se ejecuta solo antes de cada `npm start` o a mano con `npm run demo:documents` si añades o cambias un JSON con la demo arrancada. Los ficheros que no son JSON válidos (por ejemplo, uno vacío) se dejan fuera con un aviso.

### Importar la configuración desde CSV

En la demo, **Archivo → Abrir CSV…** lee un CSV del ordenador (no sale del navegador) y muestra todos sus ficheros con la raíz `#`, igual que **Todos los JSON (#)**. El código está en `projects/demo/src/app/csv-import.ts` y acepta dos formatos.

**Editar y guardar el CSV, como un documento.** Lo que editas en un JSON (acción Editar, Ctrl/⌘ + Enter) se aplica en todos los sitios del mapa donde sale ese fichero, y el panel lo marca como **● sin guardar**. Con una carpeta o un CSV, el mapa **se vuelve a construir al aplicar el cambio**: si al editar añades o quitas una referencia (p. ej. un `"prop:otro.json"`), el hijo aparece o desaparece al momento, y el fichero editado vuelve a quedar seleccionado y centrado. (Con la carga por URL el cambio sigue siendo solo en memoria y no reconstruye el mapa.) **Archivo → Guardar CSV** (o Ctrl/⌘ + S) lo escribe en el CSV:

- En la app de escritorio, el CSV se abre con el diálogo del sistema y **Guardar sobrescribe ese mismo fichero**. **Guardar CSV como…** pregunta dónde. Al cerrar la ventana con cambios sin guardar, pregunta antes.
- En el navegador no se puede escribir en el disco: Guardar descarga el CSV con el mismo nombre, y al cerrar la pestaña con cambios avisa.
- **Solo cambia lo editado.** Los ficheros quitados pierden su fila y los nuevos se añaden al final. En el CSV del servidor se sustituye únicamente lo que hay entre `<valueProp>` y `</valueProp>` de los ficheros editados; las filas `module` y `section`, las descripciones, el orden y el resto de filas quedan igual, carácter a carácter. El JSON editado se escribe en una sola línea y sin espacios (`JSON.stringify`), así que esa fila cambia también en el formato aunque solo hayas tocado un valor. Guardar sin cambios deja el fichero idéntico.
- Con el CSV genérico (`prop`,`value`) el fichero se vuelve a escribir entero.

**Crear ficheros nuevos en el CSV.** Con un CSV abierto, **Herramientas → Nuevo fichero…** pide el nombre (COD_PROP), la descripción y el módulo y la sección (se proponen los más usados en el CSV, p. ej. `APP` / `GENERAL`). El fichero empieza vacío (`{}`), se abre para editarlo y sale en `#` como aislado hasta que otro lo nombre. Al guardar se añade al final del CSV como una fila más, con la misma estructura que las del servidor, para que el servidor la pueda importar:

```csv
property;APP;GENERAL;JSON;app.widget.nuevo.config.json;<descProp>Json que define el widget nuevo</descProp>;<valueProp>{"elementsPerPage":5}</valueProp>;
```

El nombre no puede repetirse ni llevar espacios, `;`, saltos de línea ni `< >`. Mapa tras crearlo: nodos `#` y `app.widget.nuevo.config.json` (aislado); si luego otro fichero lo nombra con `"prop:app.widget.nuevo.config.json"`, al recargar aparece la arista desde ese fichero, cardinalidad 1.

**Traer aquí el contenido de un fichero (lo contrario de sacar a fichero).** En las líneas de valores aparece también el botón **Traer aquí el contenido**. En una línea que apunta a otro fichero, como `"extraInputComponent": "prop:widget.config.pedidos.extraInputComponent.json"`, sustituye ese valor por el contenido del fichero hijo. Si después ningún otro fichero lo nombra (contado con las reglas actuales en todos los ficheros), el hijo **se quita del CSV** al guardar; si lo usa alguien más, se queda. Antes de hacer nada pide confirmación con el diálogo de PrimeNG (`p-confirmDialog`), que avisa de si el hijo se quitará del CSV o se queda porque lo usan otros. En una línea que no apunta a ningún fichero no hace nada y lo dice en el panel. Se puede deshacer.

**Con herencia (`$$extends` / `$$extend`)** la línea desaparece y en su sitio se meten todas las propiedades del fichero; las que el objeto ya tiene se quedan (prevalecen las suyas, igual que con `composeNode`). El fichero tiene que ser un objeto. Si a su vez hereda de otro, su `$$extends` viene con él y se puede traer después.

```json
// Antes, en app.widget.hijo.json
{ "nombre": "hijo", "$$extends": "app.widget.base.json", "elementos": 10 }
// app.widget.base.json
{ "elementos": 5, "orden": "fecha", "filtros": "prop:app.filtros.json" }

// Después, en app.widget.hijo.json (elementos se queda en 10)
{ "nombre": "hijo", "orden": "fecha", "filtros": "prop:app.filtros.json", "elementos": 10 }
```

Mapa: antes, `app.widget.hijo.json → app.widget.base.json` (campo `$$extends`, regla `extends`) y `app.widget.base.json → app.filtros.json`; después, `app.widget.hijo.json → app.filtros.json` (campo `filtros`, regla `prop-value`) y, si nadie más lo usaba, `app.widget.base.json` se quita.

```json
// Antes, en widget.config.pedidos.json
{ "extraInputComponent": "prop:widget.config.pedidos.extraInputComponent.json" }

// Después (y widget.config.pedidos.extraInputComponent.json fuera del CSV, si nadie más lo usaba)
{ "extraInputComponent": { "idWidget": "Pedidos" } }
```

Mapa: desaparece la arista `widget.config.pedidos.json → widget.config.pedidos.extraInputComponent.json` y, si se quitó, también el nodo del hijo.

**Sacar y traer sin CSV.** Con el ejemplo (cargado por URL) o con una carpeta también se puede sacar un bloque a un fichero nuevo y traer el contenido de un fichero. La primera vez, la demo toma los ficheros del árbol ya cargado y pasa a trabajar con ellos **en memoria** (como con una carpeta): el formulario solo pide el nombre del fichero y los cambios no se guardan en ningún sitio. Para guardarlos, abre un CSV o un JSON.

**Acciones de línea y edición (json-viewer 2).** json-viewer 2 oculta las acciones de cada línea (sacar a fichero nuevo, traer aquí, cambiar `visible`, ir al fichero) mientras se edita. Por eso el diálogo **Editar** se abre en lectura, con todas las acciones al pasar el ratón, y se empieza a editar con los botones **Editar** (edición visual, con los controles del esquema si lo hay) o **Editar texto** de su cabecera. Al aplicar o cancelar, las acciones vuelven.

**Ir al fichero.** En cualquier línea que apunta a otro fichero, como `"actions": "prop:widget.actions.json"`, el botón **Ir al fichero** (icono de enlace) selecciona `widget.actions.json`, lo centra en el mapa y lo abre en el visor **solo para verlo** (no en modo edición; para editarlo, el botón Editar). Sale siempre, también sin CSV ni JSON abierto, en el visor del panel, a pantalla completa y en el propio visor de edición (antes de pulsar Editar), así que se puede ir de un fichero a otro. Funciona con cualquier regla (`prop:`, claves que terminan en `prop`, `$$extend`…) y con JSON internos. Si el fichero no existe (referencia rota), lo selecciona y lo dice, sin abrirlo; en una línea que no apunta a nada no hace nada y lo dice.

**Cambiar `visible` a true / false.** Con un CSV o un JSON abierto, en la línea de una propiedad `"visible"` aparece el botón del ojo. Si el valor es booleano lo invierte (`true` ↔ `false`); si es el texto `"true"` o `"false"`, lo convierte en su booleano; cualquier otro valor pasa a `true`. Queda sin guardar hasta Ctrl/⌘ + S y se puede deshacer. Usa la propiedad `keys` de las acciones de línea de `@robequiron/json-viewer` 1.3 (`keys: ['visible']`); con una versión anterior el botón sale en todos los valores, pero solo actúa en `visible`.

```json
// Antes                      // Después
{ "visible": "false" }        { "visible": false }
{ "visible": false }          { "visible": true }
```

No cambia el mapa: `visible` no es una referencia.

**Deshacer.** Con una carpeta o un CSV abierto, **Editar → Deshacer** (o Ctrl/⌘ + Z fuera de un campo de texto) vuelve los ficheros a como estaban antes del último cambio: una edición, un fichero nuevo o un bloque sacado a otro fichero (deshace las dos partes a la vez). Se puede repetir hasta 50 pasos, también después de guardar (entonces los ficheros vuelven a quedar sin guardar). Al abrir otro CSV, una carpeta o el ejemplo, la lista de pasos se vacía.

**Sacar un bloque a un fichero nuevo.** Con un CSV abierto, en el visor del panel y en la vista de lectura, al pasar el ratón por la línea de un objeto o un array aparece, junto a Copiar valor y Copiar ruta, el botón **Sacar a fichero nuevo** (acción de línea de `@robequiron/json-viewer` 1.2). Al pulsarlo:

1. Copia el bloque al portapapeles, como Copiar valor.
2. Pide el nombre del fichero nuevo (propone `padre.propiedad.json`), la descripción, el módulo y la sección.
3. Crea el fichero en el CSV con el contenido del bloque y, en el fichero padre, sustituye el bloque por `"prop:fichero-nuevo.json"`.
4. Reconstruye el mapa: el fichero nuevo cuelga del padre. Los dos quedan **sin guardar** hasta Ctrl/⌘ + S.

Ejemplo, en `widget.config.pedidos.json`:

```json
// Antes
{ "name": "summary-widget", "extraInputComponent": { "idWidget": "Pedidos" } }

// Después, en widget.config.pedidos.json
{ "name": "summary-widget", "extraInputComponent": "prop:widget.config.pedidos.extraInputComponent.json" }

// Fichero nuevo widget.config.pedidos.extraInputComponent.json
{ "idWidget": "Pedidos" }
```

Mapa: arista `widget.config.pedidos.json → widget.config.pedidos.extraInputComponent.json`, campo `extraInputComponent`, regla `prop-value`, cardinalidad 1.

La función es `updateCsvText(textoOriginal, cambios, documentos, nameKey, valueKey)` (con los ficheros nuevos como último parámetro), en `csv-import.ts`. Comprobado con un CSV del servidor de 671 ficheros: al cambiar un valor de un fichero, solo cambia esa línea.

#### 1. CSV del servidor

Se reconoce por la cabecera `TYPE_PROPERTY`. Va separado por `;` y tiene bloques `module`, `section` y `property`, cada uno con su propia cabecera `TYPE_...`. Solo se leen las filas `property`:

```csv
TYPE_MODULE;MODULE_CODE;MODULE_NAME;MANAGE_WORKLIST
module;APP;APP;false
TYPE_SECTION;MODULE_CODE;SECTION_CODE;SECTION_NAME
section;APP;GENERAL;GENERAL
TYPE_PROPERTY;MODULE_CODE;SECTION_CODE;TYPE_PROP;COD_PROP;DESC_PROP;VALUE_PROP;COD_SCHEMA
property;APP;GENERAL;JSON;app.widgets.config.json;<descProp>Json que define los widgets</descProp>;<valueProp>{"wcHeader": {"ohconfProp": "app.widget.resumen.config.json"}, "wcList": [["prop:app.lista.widget.json"]]}</valueProp>;
property;APP;GENERAL;JSON;app.widget.resumen.config.json;<descProp>Resumen</descProp>;<valueProp>{"elementsPerPage": 5}</valueProp>;
```

- `COD_PROP` es el nombre del fichero.
- El JSON va **sin escapar** entre `<valueProp>` y `</valueProp>`. Se lee por esas etiquetas y no por el separador, porque el JSON puede llevar `;` dentro.
- Si `TYPE_PROP` es `JSON`, el valor se parsea. Con otro tipo, se queda como texto.
- `DESC_PROP` (`<descProp>`), `MODULE_CODE` y `SECTION_CODE` no se usan para el mapa. Si un `COD_PROP` se repite, se queda el último, con un aviso.
- Un `<valueProp>` que no es JSON válido se ignora con un aviso en la consola.

Mapa del ejemplo: nodos `#` (virtual), `app.widgets.config.json`, `app.widget.resumen.config.json` y `app.lista.widget.json` (en error, porque no está en el CSV). Aristas `app.widgets.config.json → app.widget.resumen.config.json` (campo `ohconf`, regla `prop-key`, cardinalidad 1) y `→ app.lista.widget.json` (campo `wcList`, regla `prop-value`, cardinalidad 1).

No se enlazan, aunque parezcan referencias:

- `"config": "app.widget.ext.detalle.config.json"`: es un error de configuración, no una referencia.
- `"filtersOhconfProp_": "..."`, porque termina en `_` (desactivada a propósito).

`"ohconfi18n": "app.i18n"` es un caso especial: apunta a un fichero por idioma. Lo enlaza la regla `i18n` de `rules.json`, con `files`:

```json
{ "id": "i18n", "keyPattern": "^(ohconfi18n)$", "valuePattern": "^(.+)$", "files": ["$1.es.json", "$1.en.json"] }
```

Mapa: aristas `app.widgets.config.json → app.i18n.es.json` y `→ app.i18n.en.json`, campo `ohconfi18n`, cardinalidad N. Con `composeNode`, `ohconfi18n` queda como `{ "app.i18n.es.json": {…}, "app.i18n.en.json": {…} }`. Para otro idioma, añade su plantilla a `files`.

**Esquemas (`TYPE_SCHEMA` y `COD_SCHEMA`).** El CSV del servidor puede llevar un bloque de esquemas, entre las secciones y las propiedades, y en cada fila `property` una última columna `COD_SCHEMA` con el esquema que cumple ese fichero:

```csv
TYPE_SCHEMA;COD_SCHEMA;DESC_SCHEMA;VALUE_SCHEMA
schema;APP.CAMPOS_EXTRA_SCHEMA;<descSchema>Campos extra del detalle</descSchema>;<valueSchema>{"$schema":"http://json-schema.org/draft-07/schema#","type":"array","items":{"type":"object","properties":{"path":{"type":"string"},"label":{"type":"string"}},"required":["path","label"]}}</valueSchema>
TYPE_PROPERTY;MODULE_CODE;SECTION_CODE;TYPE_PROP;COD_PROP;DESC_PROP;VALUE_PROP;COD_SCHEMA
property;APP;GENERAL;JSON;app.widget.campos.json;<descProp>Ejemplo</descProp>;<valueProp>[{}]</valueProp>;APP.CAMPOS_EXTRA_SCHEMA
```

- La demo lee los esquemas (`serverCsvSchemas`) y a qué fichero va cada uno (`serverCsvSchemaByFile`), en `csv-import.ts`.
- Valida cada fichero con esquema contra él (`validateAgainstSchema`, en `schema-validate.ts`, sin dependencias): `$ref` internos, `type`, `required`, `properties`, `additionalProperties: false`, `items`, `enum`, `const`, longitudes, mínimos y máximos, `pattern` y `allOf`/`anyOf`/`oneOf`. `format` no se comprueba. Se vuelve a validar cada vez que se reconstruye el mapa, también con lo editado sin guardar.
- **Panel:** en un fichero con esquema sale **Esquema** con su código y descripción, y ✓ si lo cumple o ✗ con los errores. En el visor (panel, pantalla completa y edición) las líneas con error salen marcadas en rojo (`[errorPointers]`).
- **Visor con esquema (json-viewer 1.5.1):** a los visores se les pasa el esquema del fichero (`[schema]`). En **Editar**, si el fichero tiene esquema, el diálogo no entra en modo texto: cada valor tiene su control (casilla para booleanos, lista para `enum`, añadir y quitar elementos de los arrays…) y cada cambio se aplica al momento, sin cerrar el diálogo. **Editar texto** (en la cabecera del diálogo) pasa al modo texto de siempre. Sin esquema, todo sigue igual.
- **Herramientas → Validar con esquemas (N errores):** tabla con fichero, esquema, dónde (puntero) y error. Al pulsar un fichero se abre en el visor. Se pone en rojo si hay alguno; solo sale si el CSV tiene ficheros con esquema.
- **Guardar:** el bloque de esquemas y la columna `COD_SCHEMA` se quedan tal cual. Comprobado con un CSV del servidor: sin cambios sale idéntico, y al editar el fichero con esquema solo cambia su `<valueProp>`.

Con el ejemplo, `app.widget.campos.json` = `[{}]` da dos errores en `#/0`: falta `"path"` y falta `"label"`. El mapa no cambia: el esquema no es una referencia.

#### 2. CSV genérico

Una fila por fichero, con cabecera. El separador es `,` o `;` (se detecta en la cabecera), con comillas dobles como en RFC 4180 (`""` es una comilla). La columna `prop` es el nombre y `value` el JSON escapado (las mismas claves configurables que `nameKey`/`valueKey`).

```csv
prop,value
widget.summary.json,"{""ohConfigprop"": ""widget.config.json""}"
widget.config.json,"{""columns"": []}"
```

### Referencias rotas (`findBrokenReferences`)

`findBrokenReferences(árbol, nombresConocidos?)` devuelve los ficheros en estado `error` que algún JSON nombra, agrupados por fichero, con todos los sitios que los usan. Si le pasas los nombres de los ficheros que sí existen, cada uno lleva el más parecido (`closest`) y cuánto se parece (`similarity`, de 0 a 1, por distancia de Levenshtein). Van ordenados de más a menos parecido.

```ts
import { findBrokenReferences } from '@robequiron/json-map';

const rotas = findBrokenReferences(tree, Object.keys(documentos));
// [{ file: 'a.pedido.json', usedBy: [{ file: 'raiz.json', property: 'ohconfProp', path: 'wcList[0][1].ohconfProp' }],
//    closest: 'a.pedio.json', similarity: 0.94 }]
```

Con `{ "ohconfProp": "a.pedido.json" }` en `raiz.json` y solo `a.pedio.json` disponible, el mapa queda: nodos `raiz.json` y `a.pedido.json` (en error); arista `raiz.json → a.pedido.json`, campo `ohconfProp`, cardinalidad 1. El parecido es una pista, no una relación: la librería no enlaza `a.pedio.json` por su cuenta.

### Quién usa un fichero (`buildParentsTree`)

`buildParentsTree(árbol, fichero)` construye el árbol "al revés" a partir de un árbol ya cargado (normal o el bosque `#`): la raíz es el fichero y sus hijos son los ficheros que lo usan, con `reference` = la propiedad del padre que lo nombra. Un fichero que ya está en la misma rama sale como `cycle`. El resultado se pasa a `[data]` como cualquier árbol.

```ts
import { buildParentsTree } from '@robequiron/json-map';

this.tree = buildParentsTree(this.fullTree, 'app.widget.pedido.acciones.config.json');
```

Con un CSV de ejemplo da:

```text
app.widget.pedido.acciones.config.json
  app.widget.ext.pedido.config.json        ← actionsOhconfProp
    app.widget.cliente.config.json         ← ohconfProp
      app.widgets.config.json              ← ohconfProp
    app.widget.pedido.config.json          ← ohconfProp
      app.widgets.config.json              ← ohconfProp
  app.widget.pedido.config.json            ← actionsOhconfProp
    app.widgets.config.json                ← ohconfProp
```

### Exportar a PDF: dibujo e informe (`toSvg`, `buildMapReport`, `reportToHtml`)

Tres piezas que se combinan:

| Pieza | Qué devuelve |
|---|---|
| `JsonMapComponent.toSvg()` | El dibujo del mapa tal como se ve, como SVG autónomo: estilos copiados en cada elemento, sin zoom ni botones |
| `buildMapReport(arbol)` | El informe: `nodos` `{ id, tipo, origen, estado, aislado }` y `aristas` `{ desde, hacia, campo, cardinalidad, regla }` |
| `reportToHtml(informe, { title, svg })` | Un documento HTML listo para imprimir: el dibujo en la primera página (A4 apaisado) y después las tablas de ficheros, relaciones y aislados |

```ts
@ViewChild(JsonMapComponent) map?: JsonMapComponent;

exportPdf(): void {
  const html = reportToHtml(buildMapReport(this.tree), { title: 'Mapa de widget.config.json', svg: this.map?.toSvg() });
  // Abrirlo en una ventana o iframe e imprimir → "Guardar como PDF". En Electron: webContents.printToPDF.
}
```

Supuestos del informe:

- Cada fichero sale una sola vez aunque aparezca en varias ramas.
- Un bloque interno tiene su propio id, `contenedor#nombre` (p. ej. `widget.config.internal.json#widget.config.pedidos.json`), para no confundirlo con un fichero suelto que se llame igual.
- `cardinalidad` es `1` si el campo apunta a un solo fichero y `N` si el mismo campo (por ejemplo, la misma propiedad dentro de un array como `wcList[][].widgetprop`) apunta a varios.
- Solo recoge las relaciones que están en los datos; no infiere ninguna. Las referencias que cuelgan de la raíz virtual `#` no son relaciones y no salen como aristas.

En la demo: **Archivo → Exportar a PDF…** abre el diálogo de impresión del navegador; elige "Guardar como PDF".

### Cómo se enlazan los JSON

Un JSON puede apuntar a otro fichero de dos formas. Las dos vienen activadas por defecto:

| Regla | Ejemplo | Fichero que carga |
|---|---|---|
| `prop-value`: el valor empieza por `prop:` | `"columns": "prop:config.columns.json"` | `config.columns.json` |
| `prop-key`: el nombre de la propiedad termina en `prop` | `"ohConfigprop": "widget.config.json"` | `widget.config.json` |

Las referencias se buscan en todo el JSON, a cualquier profundidad y también dentro de arrays.

Un texto suelto dentro de un array también es una referencia si cumple una regla. Como no tiene propiedad propia, las reglas lo prueban con el nombre del array, y el item cuelga con ese nombre y su posición:

```json
{ "wcList": [["prop:widget.config.productos.json", "prop:widget.config.pedidos.json"], []] }
```

Mapa: aristas `widget.config.json → widget.config.productos.json` y `→ widget.config.pedidos.json`, campo `wcList` (rutas `wcList[0][0]` y `wcList[0][1]`), cardinalidad N. `composeNode` sustituye cada texto por el JSON de su fichero en la misma posición del array.

### Ejemplo completo

`widget.summary.json`

```json
{
  "name": "oh-widget-wc-summary",
  "visible": true,
  "ohConfigprop": "widget.config.json",
  "config": {
    "elementsPerPage": 5,
    "columns": "prop:config.columns.json",
    "filters": [{ "type": "COMBO" }, { "type": "COMBO" }],
    "elementsPerPageShare": 5
  }
}
```

`config.columns.json` es un array de columnas sin más referencias, y `widget.config.json` vuelve a apuntar al fichero raíz y a uno que no existe. Árbol resultante, que es el de la imagen del principio:

```
widget.summary.json [loaded]
   widget.config.json [loaded]   ← ohConfigprop (regla prop-key)
      widget.summary.json [cycle] ← parentProp   (ya está más arriba: no se vuelve a abrir)
      no-existe.json [error]      ← missing      (el fichero no existe)
   config.columns.json [loaded]  ← config.columns (regla prop-value)
```

Los ficheros de este ejemplo están en `projects/demo/src/assets/config/` (más algunos extra que no salen aquí).

### Toda la configuración en un solo fichero (referencias internas)

Si el fichero que contiene una referencia tiene en su primer nivel una propiedad que se llama igual que el fichero referenciado, se usa ese contenido y no se descarga nada:

```json
{
  "wcList": [[{ "widgetprop": "widget.config.pedidos.json" }]],

  "widget.config.pedidos.json": {
    "name": "summary-widget",
    "config": { "column": "prop:widget.pedidos.column.json" }
  },
  "widget.pedidos.column.json": [{ "path": "id" }]
}
```

- Funciona con cualquier regla (`prop:`, `widgetprop`, `$$extends`…) y a cualquier profundidad: las referencias de un bloque interno se buscan primero en el mismo fichero.
- Si el nombre no está dentro, se descarga como fichero aparte, así que se pueden mezclar internos y externos.
- En el mapa salen en azul claro (`internalBackground` / `internalBorder` del tema), con `internal: true` en el nodo y una `url` acabada en `#nombre`, por ejemplo `config.json#widget.config.pedidos.json`.

### Abrir un solo JSON y editar sus bloques internos (demo)

Hay dos formas de abrir JSON en la demo:

| Menú | Qué abre |
|---|---|
| **Archivo → Abrir carpeta de JSON…** | Todos los JSON de una carpeta; cada fichero es un nodo |
| **Archivo → Abrir JSON…** | Un solo JSON, que es la raíz del mapa; sus bloques internos (propiedades de primer nivel que se llaman como el fichero al que apunta una referencia) salen colgando de él, en azul claro |

Con un JSON abierto se trabaja como con el CSV, pero los "ficheros" son bloques internos del mismo JSON:

- **Sacar a un bloque interno** (acción de línea en objetos y arrays): el bloque pasa a ser una propiedad de primer nivel con el nombre que se elija, y en su sitio queda `"prop:nombre"`. Funciona en la raíz y dentro de otro bloque interno.
- **Traer aquí el contenido** (acción de línea en `"prop:bloque"`): la línea pasa a tener el contenido del bloque, con confirmación. Si nadie más lo nombra, el bloque se quita del JSON.
- **Herramientas → Nuevo bloque interno…**: añade una propiedad de primer nivel vacía (`{}`).
- **Editar un bloque interno** en el visor cambia su propiedad dentro del JSON.
- **Archivo → Guardar JSON** (Ctrl/⌘ + S) y **Guardar JSON como…**: en la app de escritorio, con los diálogos del sistema; en el navegador, se descarga. Se escribe con 2 espacios de sangría. Al cerrar con cambios sin guardar, avisa.
- **Editar → Deshacer** (Ctrl/⌘ + Z) deshace cualquiera de estos pasos.

Ejemplo: al sacar `config.column` de `widget.config.pedidos.json` a un bloque llamado `widget.pedidos.column.json`,

```json
{
  "wcList": [[{ "widgetprop": "widget.config.pedidos.json" }]],
  "widget.config.pedidos.json": { "config": { "column": [{ "path": "id" }] } }
}
```

pasa a ser

```json
{
  "wcList": [[{ "widgetprop": "widget.config.pedidos.json" }]],
  "widget.config.pedidos.json": { "config": { "column": "prop:widget.pedidos.column.json" } },
  "widget.pedidos.column.json": [{ "path": "id" }]
}
```

Mapa resultante:

- Nodos: `{ id: "config.json", tipo: "fichero" }`, `{ id: "config.json#widget.config.pedidos.json", tipo: "interno" }`, `{ id: "config.json#widget.pedidos.column.json", tipo: "interno" }`.
- Aristas: `config.json → widget.config.pedidos.json` (campo `wcList[][].widgetprop`, cardinalidad 1) y `widget.config.pedidos.json → widget.pedidos.column.json` (campo `config.column`, cardinalidad 1).

Supuestos: los bloques internos viven en el primer nivel del JSON abierto (es donde los busca `JsonTreeBuilder`), y su nombre no lleva espacios. Una referencia a un nombre que no está dentro sale como error (no hay carpeta de donde cargarlo), y se puede ver en Herramientas → Referencias rotas.

### Componer el JSON completo (`composeNode`)

`composeNode(nodo)` devuelve el JSON de un item con cada referencia sustituida por el contenido del fichero al que apunta, ya compuesto a su vez, hasta el final del árbol. Es útil para ver o exportar toda la configuración de golpe.

```ts
import { composeNode } from '@robequiron/json-map';

const completo = composeNode(nodo);
// { "config": { "column": "prop:widget.pedidos.column.json" } }
//   →
// { "config": { "column": [ …contenido de widget.pedidos.column.json… ] } }
```

- Normalmente se mantiene la clave y solo cambia el valor (`"column": "prop:x.json"` → `"column": [ … ]`).
- Con una regla de herencia (`merge: true`, como `$$extends`) no se crea ninguna propiedad: el contenido del fichero se mezcla en el objeto que la contenía y lo que ya tenía el objeto prevalece. Por ejemplo:

```json
// widget.config.pedidos.json                 // widget.config.ext.json
{                                               {
  "name": "summary-widget",                       "config": {
  "$$extends": "prop:widget.config.ext.json"        "column": "prop:widget.pedidos.column.json"
}                                                 }
                                                }
// composeNode →
{
  "config": { "column": [ …columnas… ] },
  "name": "summary-widget"
}
```
- Las referencias que no se pudieron resolver (error, bucle o profundidad máxima) se quedan como estaban.
- En un fichero con referencias internas, los bloques de primer nivel que ya se han colocado en su sitio se quitan, para que no salgan dos veces.
- No modifica el árbol: devuelve una copia.

En la demo, el cuarto botón de las acciones abre el JSON compuesto del item en el visor (json-viewer) a pantalla completa, sin abrir otra ventana.

### De qué fichero viene cada tramo del compuesto (`composeRegions`)

`composeRegions(nodo)` dice qué tramos del JSON compuesto (`composeNode`) vienen de otro fichero: `{ pointer, file, nodeId, internal }`. Se pasa al visor como `[regions]` de `@robequiron/json-viewer` 1.4, que pinta esos tramos con **fondo gris** y una **etiqueta** con el nombre del fichero; al pulsarla (`regionSelect`) la demo abre ese fichero en el visor, solo para verlo, y lo centra en el mapa. Los tramos anidados se ven más oscuros.

```ts
import { composeNode, composeRegions } from '@robequiron/json-map';

this.composed = composeNode(node);
this.regions = composeRegions(node).map((tramo) => ({ pointer: tramo.pointer, label: tramo.file, data: tramo.nodeId }));
```

```html
<jv-json-viewer [value]="composed" [regions]="regions" (regionSelect)="abrir($event.data)"></jv-json-viewer>
```

Ejemplo: `widget.reports.json` = `{ "defaultAction": true, "actions": "prop:widget.reports.actions.config.json" }` da el tramo `{ pointer: '#/actions', file: 'widget.reports.actions.config.json' }`. Mapa: arista `widget.reports.json → widget.reports.actions.config.json`, campo `actions`, cardinalidad 1.

- Un valor que apunta a varios ficheros (`files`, como `ohconfi18n`) da un tramo por fichero: `#/ohconfi18n/app.i18n.es.json`.
- Una herencia (`$$extend`) se mezcla en el objeto y no tiene tramo propio; los tramos de lo heredado sí salen.

### Qué trae cada nodo (`JmNode`)

| Campo | Contenido |
|---|---|
| `file` / `url` | Nombre del fichero y URL desde la que se ha cargado |
| `depth` | Nivel en el árbol (la raíz es 0) |
| `content` | El JSON ya cargado; es lo que se pasará al generador de widgets al hacer clic |
| `reference` | De dónde viene: `property` (`columns`, `ohConfig`), `rawProperty` (`ohConfigprop`), `path` (`config.columns`), `segments` (`['config', 'columns']`) y `ruleId` |
| `status` | `loaded`, `error`, `cycle` (bucle) o `max-depth` |
| `internal` | `true` si su contenido estaba dentro del mismo fichero (referencia interna) |
| `virtual` | `true` en la raíz `#` de un bosque |
| `isolated` | `true` si el fichero no tiene referencias de entrada ni de salida (solo en bosques) |
| `children` | Ficheros a los que apunta, en el orden en que aparecen |

Cada fichero se descarga una sola vez aunque aparezca en varias ramas.

### Renombrar propiedades (`renameKeys`)

Una regla con `renameTo` no enlaza ficheros: dice qué propiedades hay que renombrar. Se renombra la propiedad cuyo nombre cumple `keyPattern` y cuyo valor (texto) cumple `valuePattern`.

- `renameTo`: nombre nuevo. Admite `$1`, `$2`… de los grupos de **`keyPattern`**.
- `valueTo` (opcional): valor nuevo. Admite `$1`, `$2`… de los grupos de **`valuePattern`** (`$0` es el valor entero). Sin él, el valor no cambia.
- Si el objeto ya tiene una propiedad con el nombre nuevo, no se toca y se avisa como conflicto.

Las que trae `rules.json`:

```json
{
  "id": "rename-ohconfprop",
  "keyPattern": "^(actions|columns|filters)OhconfProp$",
  "valuePattern": "^(?:prop:\\s*)?(.+\\.json)$",
  "renameTo": "$1",
  "valueTo": "prop:$1"
},
{ "id": "rename-ohconf", "keyPattern": "^ohconfProp$", "valuePattern": "^(?:prop:\\s*)?(.+\\.json)$", "renameTo": "config", "valueTo": "prop:$1" }
```

| Antes | Después |
|---|---|
| `"actionsOhconfProp": "app.acciones.json"` | `"actions": "prop:app.acciones.json"` |
| `"columnsOhconfProp": "app.columnas.json"` | `"columns": "prop:app.columnas.json"` |
| `"filtersOhconfProp": "app.filtros.json"` | `"filters": "prop:app.filtros.json"` |
| `"ohconfProp": "app.detalle.json"` | `"config": "prop:app.detalle.json"` |
| `"config": "prop:app.lista.json"` | sin cambios |

Para otra propiedad del mismo estilo basta con ponerla en el grupo: `^(actions|columns|filters|title)OhconfProp$`. Otros casos, con otra regla en **Herramientas → Reglas**.

```ts
import { renameKeys } from '@robequiron/json-map';

const { value, changes, conflicts } = renameKeys({ actionsOhconfProp: 'app.acciones.json' }, reglas);
// value:   { actions: 'prop:app.acciones.json' }
// changes: [{ path: 'actionsOhconfProp', from: 'actionsOhconfProp', to: 'actions',
//             fromValue: 'app.acciones.json', toValue: 'prop:app.acciones.json', ruleId: 'rename-ohconfprop' }]
```

Mapa antes y después: los mismos nodos y aristas (`raíz → app.acciones.json`, cardinalidad 1); cambian el `campo` (`actionsOhconf` → `actions`) y la regla que la enlaza (`prop-key` → `prop-value`).

Comprobado con un CSV del servidor: 619 propiedades en 206 ficheros, sin conflictos.

En la demo: **Herramientas → Renombrar propiedades…** lo aplica a todos los ficheros abiertos, con confirmación (resumen por regla y ejemplo de valor cambiado), sin guardar hasta Ctrl/⌘ + S y con Deshacer.

### Reglas propias (patrones)

Cada regla es un objeto con expresiones regulares escritas como texto, así que se puede guardar en un JSON:

| Campo | Para qué sirve |
|---|---|
| `id` | Nombre de la regla |
| `keyPattern` | Opcional. Patrón del nombre de la propiedad. Si tiene un grupo `( )`, ese grupo es el nombre limpio |
| `valuePattern` | Patrón del valor. Si tiene un grupo `( )`, ese grupo es el nombre del fichero |
| `ignoreCase` | `true` para no distinguir mayúsculas |
| `merge` | `true` para referencias de herencia, como `$$extends`. Al componer con `composeNode`, la propiedad desaparece y el contenido del fichero se mezcla en el objeto que la contenía (ver más abajo) |
| `files` | Para un valor que apunta a **varios** ficheros: plantillas de nombre, con `$1` = lo capturado por `valuePattern` y `$0` = el valor entero. Ej.: `["$1.es.json", "$1.en.json"]`. Al componer, la propiedad pasa a ser `{ fichero: contenido, … }` |

Las reglas se prueban en orden y gana la primera que se cumple.

**Solo nombres concretos.** Solo `ohConfigprop` y `filterprop` cuentan como referencias por nombre:

```ts
const rules: JmReferenceRule[] = [
  { id: 'prop-value', valuePattern: '^prop:\\s*(.+)$' },
  { id: 'nombres', keyPattern: '^(ohConfig|filter)prop$', valuePattern: '^(.+\\.json)$' },
];
this.loader.loadTree('widget.summary.json', { baseUrl: 'assets/config/', rules });
```

**Herencia con `$$extends`.** El JSON hereda las propiedades de otro fichero. La regla lleva `merge: true` y va la primera de la lista, para que `prop-value` no la coja cuando el valor lleva `prop:` delante:

```json
{
  "id": "extends",
  "keyPattern": "^\\$\\$(extends?)$",
  "valuePattern": "^(?:prop:\\s*)?(.+\\.json)$",
  "merge": true
}
```

- `\\$` escapa el `$`, que en una expresión regular es un carácter especial.
- `extends?` acepta `$$extends` y `$$extend` (sin "s"), que es como viene en la configuración del servidor. Sin la `?`, un fichero base que solo se hereda con `$$extend` no se enlaza y sale colgando de `#` como si nadie lo usara.
- `(?:prop:\\s*)?` hace que el `prop:` del valor sea opcional: vale `"$$extends": "base.json"` y `"$$extends": "prop:base.json"`.
- En el mapa, el fichero heredado sale como hijo con la línea `extends`.

**Otro prefijo en el valor.** Para valores como `"ref:widget.filters.json"`:

```ts
{ id: 'ref-value', valuePattern: '^ref:(.+)$' }
```

**Carpeta en la referencia.** `"columns": "prop:columns/pedido.json"` carga `<baseUrl>/columns/pedido.json` sin hacer nada especial. Si la referencia es una URL absoluta (`https://...`) o empieza por `/`, se usa tal cual.

> La regla por defecto `prop-key` no distingue mayúsculas, así que también acepta `parentProp`. Si alguna propiedad acabada en `prop` no es una referencia, usa una lista de nombres concretos como en el primer ejemplo.

## Usar el núcleo sin Angular

La carga del árbol y el cálculo de posiciones no dependen de Angular:

```ts
import { JsonTreeBuilder, JM_DEFAULT_RULES, computeLayout, resolveMapConfig } from '@robequiron/json-map';
import { readFileSync } from 'fs';

const builder = new JsonTreeBuilder(
  { baseUrl: './projects/demo/src/assets/config/', rules: JM_DEFAULT_RULES },
  async (url) => JSON.parse(readFileSync(url, 'utf8')),
);
const tree = await builder.build('widget.summary.json');
const { layout, theme } = resolveMapConfig();
const map = computeLayout(tree, layout, new Set(), theme.fontSize); // nodos con x, y, ancho y alto
```

## Estructura

```
angular.json, tsconfig.json, package.json     workspace
projects/
  json-map/                                   la librería (@robequiron/json-map)
    package.json, ng-package.json, tsconfig.lib*.json
    src/
      public-api.ts
      lib/
        models/                               interfaces
          json-node.model.ts                  JmNode, JmReference
          reference-rule.model.ts             JmReferenceRule, JmLoaderConfig
          map-config.model.ts                 JmTheme, JmLayoutOptions, JmZoomOptions, JmMapConfig
          map-layout.model.ts                 JmLayout, JmLayoutNode, JmLayoutEdge, JmNodeToggleEvent, JmNodeMoveEvent
          node-action.model.ts                JmNodeAction, JmNodeActionEvent
          node-icon.model.ts                  JmNodeIcon
          selection.model.ts                  JmSelectionActionEvent
        core/
          reference-finder.ts                 encuentra las referencias dentro de un JSON
          json-tree-builder.ts                construye el árbol
          compose.ts                          composeNode: el JSON completo de un item
          forest.ts                           buildForest / toDocumentMap: todos los JSON bajo #
          report.ts                           buildMapReport / reportToHtml: informe y PDF
          map-config.ts                       valores por defecto y variables CSS
          node-icons.ts                       qué icono lleva cada nodo y cómo se dibuja
          tree-layout.ts                      coloca los nodos y las líneas
        services/json-tree-loader.service.ts  carga el árbol con HttpClient
        components/json-map/                  <jm-json-map>
        json-map.config.ts                    token JM_LOADER_CONFIG
        json-map.module.ts                    JsonMapModule
  demo/                                       app de demo (npm start)
    src/app/                                  AppComponent, temas de ejemplo
    src/assets/config/                        JSON de ejemplo
demo-html/                                    la demo en un solo HTML (npm run demo:html)
docs/preview.png                              imagen de este README
```

## Próximos pasos

1. Al hacer clic en un nodo, abrir un `p-dialog` de PrimeNG con el generador de widgets, pasándole el JSON y su schema.
2. Registro de schemas por tipo de fichero, configurable con patrones como las reglas.

## Licencia

MIT
