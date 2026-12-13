// Genera demo-html/index.html: un solo fichero que se abre con doble clic.
// Uso: npm run demo:html
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const js = await build({
  entryPoints: [join(here, 'src/demo.ts')],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  write: false,
});

// El SCSS del componente usa anidado nativo de CSS; solo hay que quitar los comentarios // y separar :host.
const scss = readFileSync(join(root, 'projects/json-map/src/lib/components/json-map/json-map.component.scss'), 'utf8')
  .replace(/^\s*\/\/.*$/gm, '');
const hostMatch = scss.match(/:host\s*\{([^}]*)\}/);
const componentCss = scss.replace(/:host\s*\{[^}]*\}/, '').replace(/^\s*\n/gm, '');

const html = readFileSync(join(here, 'src/index.template.html'), 'utf8')
  .replace('/*COMPONENT_HOST*/', hostMatch ? hostMatch[1].trim() : '')
  .replace('/*COMPONENT_CSS*/', () => componentCss)
  .replace('/*DEMO_JS*/', () => js.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));

writeFileSync(join(here, 'index.html'), html);
console.log('demo-html/index.html generado');
