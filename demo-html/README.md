# Demo de json-map en un solo HTML

Abre `index.html` con doble clic. No necesita servidor ni Angular.

Es la misma demo que `npm start`, pero en un solo fichero, por si quieres enseñarla o probarla sin arrancar nada.

La demo usa el núcleo real de la librería (`JsonTreeBuilder`, `computeLayout`, `resolveMapConfig`) y pinta el mismo SVG, con las mismas clases y el mismo SCSS, que el componente `<jm-json-map>`.

## Qué se puede probar

| Control | Qué hace |
|---|---|
| **Raíz** | Fichero desde el que empieza el árbol |
| **Abrir carpeta de JSON…** | Carga tus propios JSON desde una carpeta del ordenador. Los ficheros se leen en el navegador y no se envían a ningún sitio |
| **Ejemplo** | Vuelve a los JSON de ejemplo |
| **Tema** | Tres ejemplos del input `config`; a la derecha se ve el objeto que se pasaría |
| **Desplegar** | `initialExpandDepth`: niveles abiertos al cargar |
| **Expandir todo / Restablecer vista** | Lo mismo que `expandAll()` y `resetView()` del componente |
| Clic en un nodo | A la derecha sale lo que emite `nodeSelect`: fichero, propiedad, ruta y `content` |
| Botón `−` / `+` | Pliega o despliega los hijos |
| Rueda / arrastrar el fondo | Zoom y desplazamiento |

## Volver a generarla

Si cambias la librería o `demo-html/src/`, regenera `index.html` desde la raíz del workspace:

```bash
npm run demo:html
```

| Fichero | Contenido |
|---|---|
| `src/demo.ts` | Lógica de la demo |
| `src/sample-data.ts` | JSON de ejemplo |
| `src/index.template.html` | Página; `build.mjs` le mete el CSS del componente y el JS |
| `build.mjs` | Genera `index.html` con esbuild |
