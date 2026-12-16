/**
 * Importación de la configuración del servidor desde CSV.
 *
 * Se aceptan dos formatos:
 *
 * 1. El CSV del servidor (se reconoce por la cabecera TYPE_PROPERTY). Separado por ";", con bloques
 *    module / section / property, cada uno con su propia cabecera TYPE_... . Solo interesan las filas
 *    property, con este orden de columnas:
 *      property;MODULE_CODE;SECTION_CODE;TYPE_PROP;COD_PROP;<descProp>…</descProp>;<valueProp>…</valueProp>;
 *    COD_PROP es el nombre del fichero y el JSON va sin escapar entre <valueProp> y </valueProp>
 *    (puede llevar ";" dentro, por eso se lee por las etiquetas y no por el separador).
 *    Si TYPE_PROP es JSON se parsea; si no, el valor se queda como texto.
 *
 * 2. Un CSV genérico, una fila por fichero, con estos supuestos:
 * - Primera fila = cabecera con los nombres de columna.
 * - Separador "," o ";" (se detecta en la cabecera). Comillas dobles como en RFC 4180: un campo entre
 *   comillas puede tener separadores y saltos de línea, y "" dentro es una comilla.
 * - Una fila por fichero: la columna `nameKey` es el nombre del fichero y `valueKey` su JSON escapado.
 */

/** Convierte el texto de un CSV en filas de celdas. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? '';
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        cell += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') {
        i++;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += c;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

/**
 * Pasa las filas del CSV a un mapa { nombreDeFichero: json }. Las filas sin nombre o con un JSON que no
 * se puede leer se ignoran con un aviso en la consola.
 */
export function csvToDocuments(text: string, nameKey: string, valueKey: string): Record<string, unknown> {
  if (/^TYPE_PROPERTY;/m.test(text)) {
    return serverCsvToDocuments(text);
  }
  const [header, ...rows] = parseCsv(text);
  if (!header) {
    return {};
  }
  const nameCol = header.findIndex((h) => h.trim() === nameKey);
  const valueCol = header.findIndex((h) => h.trim() === valueKey);
  if (nameCol < 0 || valueCol < 0) {
    console.warn(`[demo] El CSV no tiene las columnas "${nameKey}" y "${valueKey}". Cabecera:`, header);
    return {};
  }
  const documents: Record<string, unknown> = {};
  rows.forEach((r, i) => {
    const name = (r[nameCol] ?? '').trim();
    if (!name) {
      console.warn(`[demo] Fila ${i + 2} del CSV sin "${nameKey}"; se ignora.`);
      return;
    }
    try {
      documents[name] = JSON.parse(r[valueCol] ?? '');
    } catch {
      console.warn(`[demo] Fila ${i + 2} del CSV (${name}): "${valueKey}" no es un JSON válido; se ignora.`);
    }
  });
  return documents;
}

/** Filas property del CSV del servidor. */
const SERVER_PROPERTY_ROW =
  /^property;([^;\r\n]*);([^;\r\n]*);([^;\r\n]*);([^;\r\n]*);<descProp>([\s\S]*?)<\/descProp>;<valueProp>([\s\S]*?)<\/valueProp>;?[ \t]*\r?$/gm;

/** Lee el CSV del servidor (formato 1 de la cabecera de este fichero). */
export function serverCsvToDocuments(text: string): Record<string, unknown> {
  const documents: Record<string, unknown> = {};
  for (const match of text.replace(/^\uFEFF/, '').matchAll(SERVER_PROPERTY_ROW)) {
    const [, module, section, type, name, , value] = match;
    const file = name.trim();
    if (!file) {
      continue;
    }
    if (file in documents) {
      console.warn(`[demo] ${file} aparece más de una vez en el CSV (${module}/${section}); se queda el último.`);
    }
    if (type.trim().toUpperCase() !== 'JSON') {
      documents[file] = value;
      continue;
    }
    try {
      documents[file] = JSON.parse(value);
    } catch {
      console.warn(`[demo] ${file} (${module}/${section}): <valueProp> no es un JSON válido; se ignora.`);
    }
  }
  return documents;
}
