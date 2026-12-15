# @robequiron/json-map

Librería de Angular 15 que lee una configuración repartida en varios ficheros JSON enlazados entre sí y la muestra como un mapa de nodos, al estilo de jsMind.

![Mapa de ejemplo](docs/preview.png)

Tiene dos piezas:

1. **`JsonTreeLoaderService`**: descarga el JSON raíz, encuentra las referencias a otros ficheros, los carga y devuelve el árbol.
2. **`<jm-json-map>`**: pinta ese árbol. Recibe los datos por el input `data` y los estilos por el input `config`, y avisa con `nodeSelect` cuando se hace clic en un nodo.

El árbol se carga fuera del componente y se le pasa por input, así cada pieza hace una sola cosa.

## Desarrollo

Es un workspace de Angular 15 con dos proyectos: la librería (`projects/json-map`) y una app de demo (`projects/demo`).

**Versiones:** el workspace usa **Angular 15.1.1** fijo (`@angular/*`, `@angular/cli` y `@angular-devkit/build-angular` en `15.1.1`, `ng-packagr` 15.1.2 y TypeScript ~4.9.4). La librería publicada pide `^15.0.0`, así que sirve en cualquier aplicación Angular 15. Node 14, 16 o 18.

El fichero `.npmrc` lleva `legacy-peer-deps=true` porque `@robequiron/json-viewer` 1.1.0, que solo usa la demo, declara Angular `^15.2.0`. Se puede quitar cuando json-viewer declare `^15.0.0`.

```bash
npm install
npm start            # arranca la demo en http://localhost:4200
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

- **baseUrl y Raíz:** de dónde carga los JSON. Por defecto, los de ejemplo de `projects/demo/src/assets/config/`. Si pones la URL de tu servidor, se cargan de ahí, siempre que el servidor lo permita (CORS).
- **Abrir carpeta de JSON…:** carga una carpeta del ordenador. Los ficheros no salen del navegador.
- **Tema y Desplegar:** cambian el input `config`. A la derecha se ve el objeto que se pasa.
- **Acciones:** al pasar el ratón por un nodo salen los botones, definidos en `projects/demo/src/assets/node-actions.json`; la última pulsada se ve arriba del panel derecho.
- **Clic en un nodo:** a la derecha aparece lo que emite `nodeSelect`, con el `content` en [@robequiron/json-viewer](https://www.npmjs.com/package/@robequiron/json-viewer) (buscador, plegado y copiar). La demo usa ese visor, pero la librería json-map no depende de él.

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
| Input | `searchPlaceholder` | `string` | Texto de ayuda del buscador. Por defecto `Buscar fichero` |
| Input | `navigable` | `boolean` | Muestra debajo de cada item los botones "Ver desde aquí" y "Volver a la raíz". Por defecto `true` |
| Output | `nodeSelect` | `JmNode` | Clic en un nodo. Trae el fichero, su `content` y la referencia |
| Output | `nodeToggle` | `JmNodeToggleEvent` | Se ha plegado o desplegado un nodo |
| Output | `nodeAction` | `JmNodeActionEvent` | Se ha pulsado una de las `actions`: `{ action, node }` |
| Output | `rootChange` | `JmNode \| null` | Ha cambiado la raíz mostrada: el item elegido, o `null` al volver al árbol completo |

Qué se puede hacer en el mapa:

- **Clic en un nodo**: lo selecciona (borde naranja) y emite `nodeSelect`.
- **Botón `−` / `+`** a la derecha del nodo: pliega o despliega sus hijos.
- **Rueda del ratón**: zoom, centrado en el puntero.
- **Arrastrar el fondo**: mueve el mapa.
- **Pasar el ratón** por un nodo: muestra la URL completa y, si lo hay, el error, y enseña encima sus acciones.

Cómo se ve cada estado:

| Estado | Aspecto |
|---|---|
| Raíz | Azul, texto en negrita |
| `loaded` | Blanco con borde gris |
| `error` | Rojo, con la línea discontinua en rojo |
| `cycle` / `max-depth` | Gris con borde discontinuo |

Métodos públicos, accesibles con `@ViewChild(JsonMapComponent)`: `resetView()` vuelve al zoom inicial, `expandAll()` despliega todo, `setRoot(nodo)` y `resetRoot()` cambian la raíz mostrada, `search(texto)` busca, `goToMatch(1 | -1)` va al resultado siguiente o anterior y `clearSearch()` borra la búsqueda.

### Navegación: ver desde un item

Al pasar el ratón por un item, debajo aparecen hasta dos botones:

- **→ Ver desde aquí:** ese item pasa a ser la raíz del mapa y solo se ve su rama. Sale en los items que tienen hijos y no son ya la raíz.
- **⌂ Volver a la raíz:** vuelve a mostrar el árbol completo. Sale en todos los items mientras se está viendo una rama.

Cada cambio emite `rootChange`. Desde código: `setRoot(nodo)` y `resetRoot()`. Si cambia `data`, se vuelve a la raíz del árbol. El buscador busca solo en la rama que se está viendo.

### Buscador

En la esquina superior izquierda hay una caja para buscar por nombre de fichero, sin distinguir mayúsculas. Al escribir:

- Los items que coinciden se resaltan en ámbar y el resto se atenúa.
- Se despliegan los nodos que escondían algún resultado.
- El mapa se centra en el primer resultado, y se ve la posición: «2 de 5».

**Enter** va al siguiente, **Mayús + Enter** al anterior y **Esc** borra la búsqueda. Si cambia `data`, la búsqueda se repite sobre el árbol nuevo. Los colores se cambian con `matchBackground` y `matchBorder` del tema.

## Acciones de los nodos (`actions`)

Al pasar el ratón por un item aparecen encima unos botones redondos, **como máximo 4** (`JM_MAX_NODE_ACTIONS`). Si se configuran más, se usan las 4 primeras y se avisa en la consola. Se definen con un array JSON que se pasa al input `actions`; al pulsar uno, el componente no hace nada por sí mismo: emite `nodeAction` con la acción y el nodo, y la aplicación decide qué hacer.

`node-actions.json`

```json
[
  { "name": "view", "icon": "pi pi-eye", "title": "Ver el JSON", "statuses": ["loaded"] },
  { "name": "copy", "icon": "pi pi-copy", "title": "Copiar el nombre del fichero" },
  { "name": "edit", "text": "✎", "title": "Editar" }
]
```

| Campo | Para qué sirve |
|---|---|
| `name` | Nombre de la acción; es lo que se mira en `nodeAction` |
| `icon` | Clases de un icono de fuente, p. ej. PrimeIcons (`pi pi-pencil`). La aplicación tiene que cargar esa fuente |
| `text` | Texto corto o emoji si no hay `icon`. Sin ninguno de los dos, se muestra la primera letra de `name` |
| `title` | Tooltip del botón |
| `statuses` | Estados en los que se muestra (`loaded`, `error`, `cycle`, `max-depth`). Sin valor, en todos |

```html
<jm-json-map
  [data]="tree"
  [actions]="nodeActions"
  (nodeAction)="onNodeAction($event)"
></jm-json-map>
```

```ts
nodeActions: JmNodeAction[] = [];

ngOnInit(): void {
  this.http.get<JmNodeAction[]>('assets/node-actions.json').subscribe((a) => (this.nodeActions = a));
}

onNodeAction({ action, node }: JmNodeActionEvent): void {
  switch (action.name) {
    case 'view':
      // abrir un diálogo con node.content…
      break;
    case 'copy':
      navigator.clipboard.writeText(node.file);
      break;
  }
}
```

Para usar PrimeIcons, instala `primeicons` y añade `node_modules/primeicons/primeicons.css` a `styles` en `angular.json`.

## Configuración del mapa (`config`)

Solo hace falta pasar lo que se quiera cambiar; el resto toma el valor por defecto.

```ts
const mapConfig: JmMapConfig = {
  theme: {
    background: '#ffffff',
    nodeBorder: '#cbd5e1',
    rootBackground: '#7c3aed',
    rootBorder: '#6d28d9',
    lineColor: '#cbd5e1',
    fontSize: 14,
  },
  layout: {
    horizontalGap: 140,       // más sitio para las etiquetas de las líneas
    initialExpandDepth: 1,    // al cargar, solo se ve la raíz y sus hijos directos
  },
  zoom: { min: 0.5, max: 2 },
};
```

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
| `actionBackground` / `actionBorder` / `actionIcon` | `#ffffff` / `#94a3b8` / `#475569` | Botones de acción |
| `actionHoverBackground` / `actionHoverIcon` | `#3b82f6` / `#ffffff` | Botón de acción bajo el ratón |
| `matchBackground` / `matchBorder` | `#fef3c7` / `#f59e0b` | Items que coinciden con la búsqueda |
| `internalBackground` / `internalBorder` | `#f0f9ff` / `#38bdf8` | Items con referencia interna (contenido dentro del mismo fichero) |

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

### Zoom (`zoom`)

| Propiedad | Por defecto | Qué cambia |
|---|---|---|
| `enabled` | `true` | Activa el zoom con la rueda y el arrastre |
| `min` / `max` | `0.3` / `2.5` | Límites del zoom |

## Cargar el árbol (`JsonTreeLoaderService`)

```ts
this.loader.loadTree('widget.summary.json', {
  baseUrl: 'https://mi-servidor/config/',
  rules: JM_DEFAULT_RULES,   // opcional: son las de por defecto
  maxDepth: 20,              // opcional
});
```

Si siempre se usa la misma configuración, se puede dejar fija con `JsonMapModule.forRoot({ baseUrl: '...' })` y llamar solo a `loadTree('widget.summary.json')`.

### Todos los JSON a la vez: raíz virtual `#` (`loadForest`)

Si el backend devuelve todos los JSON en una sola respuesta, `loadForest` monta un "bosque": un item raíz virtual `#` del que cuelgan los ficheros que **ningún otro referencia**, cada uno con sus hijos. No descarga nada más.

```ts
// Respuesta del backend: un array con todos los JSON
// [{ "prop": "widget.config.json", "value": { … } }, { "prop": "widget.condition.column.json", "value": [ … ] }]

this.http.get<unknown>('/api/configuraciones').subscribe((documents) =>
  this.loader
    .loadForest(documents, { rules, nameKey: 'prop', valueKey: 'value' })
    .subscribe((tree) => (this.tree = tree)),
);
```

| Opción | Por defecto | Para qué sirve |
|---|---|---|
| `nameKey` | `prop` | Propiedad de cada elemento con el nombre que identifica el JSON; es el que se usa para resolver referencias como `"prop:widget.condition.column.json"` |
| `valueKey` | `value` | Propiedad con el contenido. Si un elemento no la tiene, se toma el elemento entero |
| `rules`, `maxDepth` | las de siempre | Igual que en `loadTree` |

También acepta un objeto con el nombre como clave: `{ "widget.config.json": { … }, … }`.

Resultado con los JSON de la demo:

```
#                                    (virtual)
├─ widget.config.internal.json
│   └─ widget.config.condition.json  (interno) …
├─ widget.config.json
│   └─ widget.config.condition.json …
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

### Cómo se enlazan los JSON

Un JSON puede apuntar a otro fichero de dos formas. Las dos vienen activadas por defecto:

| Regla | Ejemplo | Fichero que carga |
|---|---|---|
| `prop-value`: el valor empieza por `prop:` | `"columns": "prop:config.columns.json"` | `config.columns.json` |
| `prop-key`: el nombre de la propiedad termina en `prop` | `"ohConfigprop": "widget.config.json"` | `widget.config.json` |

Las referencias se buscan en todo el JSON, a cualquier profundidad y también dentro de arrays.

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
  "wcList": [[{ "widgetprop": "widget.config.condition.json" }]],

  "widget.config.condition.json": {
    "name": "summary-widget",
    "config": { "column": "prop:widget.condition.column.json" }
  },
  "widget.condition.column.json": [{ "fhirpath": "id" }]
}
```

- Funciona con cualquier regla (`prop:`, `widgetprop`, `$$extends`…) y a cualquier profundidad: las referencias de un bloque interno se buscan primero en el mismo fichero.
- Si el nombre no está dentro, se descarga como fichero aparte, así que se pueden mezclar internos y externos.
- En el mapa salen en azul claro (`internalBackground` / `internalBorder` del tema), con `internal: true` en el nodo y una `url` acabada en `#nombre`, por ejemplo `config.json#widget.config.condition.json`.

### Componer el JSON completo (`composeNode`)

`composeNode(nodo)` devuelve el JSON de un item con cada referencia sustituida por el contenido del fichero al que apunta, ya compuesto a su vez, hasta el final del árbol. Es útil para ver o exportar toda la configuración de golpe.

```ts
import { composeNode } from '@robequiron/json-map';

const completo = composeNode(nodo);
// { "config": { "column": "prop:widget.condition.column.json" } }
//   →
// { "config": { "column": [ …contenido de widget.condition.column.json… ] } }
```

- Normalmente se mantiene la clave y solo cambia el valor (`"column": "prop:x.json"` → `"column": [ … ]`).
- Con una regla de herencia (`merge: true`, como `$$extends`) no se crea ninguna propiedad: el contenido del fichero se mezcla en el objeto que la contenía y lo que ya tenía el objeto prevalece. Por ejemplo:

```json
// widget.config.condition.json                 // widget.config.ext.json
{                                               {
  "name": "summary-widget",                       "config": {
  "$$extends": "prop:widget.config.ext.json"        "column": "prop:widget.condition.column.json"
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

En la demo, el cuarto botón de las acciones abre el JSON compuesto del item en otra pestaña.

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

### Reglas propias (patrones)

Cada regla es un objeto con expresiones regulares escritas como texto, así que se puede guardar en un JSON:

| Campo | Para qué sirve |
|---|---|
| `id` | Nombre de la regla |
| `keyPattern` | Opcional. Patrón del nombre de la propiedad. Si tiene un grupo `( )`, ese grupo es el nombre limpio |
| `valuePattern` | Patrón del valor. Si tiene un grupo `( )`, ese grupo es el nombre del fichero |
| `ignoreCase` | `true` para no distinguir mayúsculas |
| `merge` | `true` para referencias de herencia, como `$$extends`. Al componer con `composeNode`, la propiedad desaparece y el contenido del fichero se mezcla en el objeto que la contenía (ver más abajo) |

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
  "keyPattern": "^\\$\\$(extends)$",
  "valuePattern": "^(?:prop:\\s*)?(.+\\.json)$",
  "merge": true
}
```

- `\\$` escapa el `$`, que en una expresión regular es un carácter especial.
- `(?:prop:\\s*)?` hace que el `prop:` del valor sea opcional: vale `"$$extends": "base.json"` y `"$$extends": "prop:base.json"`.
- En el mapa, el fichero heredado sale como hijo con la línea `extends`.

**Otro prefijo en el valor.** Para valores como `"ref:widget.filters.json"`:

```ts
{ id: 'ref-value', valuePattern: '^ref:(.+)$' }
```

**Carpeta en la referencia.** `"columns": "prop:columns/encounter.json"` carga `<baseUrl>/columns/encounter.json` sin hacer nada especial. Si la referencia es una URL absoluta (`https://...`) o empieza por `/`, se usa tal cual.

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
          map-layout.model.ts                 JmLayout, JmLayoutNode, JmLayoutEdge, JmNodeToggleEvent
          node-action.model.ts                JmNodeAction, JmNodeActionEvent
        core/
          reference-finder.ts                 encuentra las referencias dentro de un JSON
          json-tree-builder.ts                construye el árbol
          compose.ts                          composeNode: el JSON completo de un item
          forest.ts                           buildForest / toDocumentMap: todos los JSON bajo #
          map-config.ts                       valores por defecto y variables CSS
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
