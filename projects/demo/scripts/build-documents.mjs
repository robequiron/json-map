// Genera projects/demo/src/assets/documents.json con todos los JSON de assets/config,
// en el formato de la respuesta del backend: [{ "prop": "nombre.json", "value": { … } }].
// Lo usa el botón "Todos (#)" de la demo. Se ejecuta solo antes de `npm start` (prestart)
// y a mano con `npm run demo:documents`.
import { readdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const assets = join(dirname(fileURLToPath(import.meta.url)), '../src/assets');
const configDir = join(assets, 'config');
const documents = [];
const skipped = [];

for (const name of readdirSync(configDir).filter((f) => f.endsWith('.json')).sort()) {
  try {
    documents.push({ prop: name, value: JSON.parse(readFileSync(join(configDir, name), 'utf8')) });
  } catch (e) {
    skipped.push(`${name} (${e.message})`);
  }
}

writeFileSync(join(assets, 'documents.json'), JSON.stringify(documents, null, 2) + '\n');
console.log(`documents.json: ${documents.length} JSON`);
if (skipped.length) {
  console.warn(`Sin incluir, no son JSON válidos:\n  ${skipped.join('\n  ')}`);
}
