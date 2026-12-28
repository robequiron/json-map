import { DemoCsvDefaults, DemoNewCsvFile, DemoCsvSchema } from './models/csv-file.model';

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

/** Filas property del CSV del servidor. El último grupo es COD_SCHEMA (opcional): el esquema que cumple. */
const SERVER_PROPERTY_ROW =
  /^property;([^;\r\n]*);([^;\r\n]*);([^;\r\n]*);([^;\r\n]*);<descProp>([\s\S]*?)<\/descProp>;<valueProp>([\s\S]*?)<\/valueProp>(?:;([^;\r\n]*))?;?[ \t]*\r?$/gm;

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

/**
 * Devuelve el CSV con los ficheros cambiados ya escritos, para guardarlo. Todo lo demás se queda igual,
 * carácter a carácter: las filas module y section, las descripciones, el orden y los ficheros sin tocar.
 *
 * - CSV del servidor: las filas property de `deletedFiles` se quitan; los ficheros nuevos se añaden al final;
 *   en cada fila property cuyo COD_PROP está en `changes`, solo se sustituye lo que hay
 *   entre <valueProp> y </valueProp>. Un JSON se escribe en una sola línea, como en el original.
 * - CSV genérico: se vuelve a escribir entero (cabecera `nameKey`,`valueKey` y una fila por fichero).
 *
 * `documents` son todos los ficheros (hacen falta para el formato genérico).
 */
export function updateCsvText(
  originalText: string,
  changes: Record<string, unknown>,
  documents: Record<string, unknown>,
  nameKey: string,
  valueKey: string,
  newFiles: DemoNewCsvFile[] = [],
  deletedFiles: string[] = [],
): string {
  if (!/^TYPE_PROPERTY;/m.test(originalText)) {
    return documentsToCsv(documents, nameKey, valueKey);
  }
  const deleted = new Set(deletedFiles);
  // Marca que se pone en lugar de una fila borrada; después se quita con su salto de línea.
  const deletedRowMark = '\u0000JM_DELETED_ROW\u0000';
  const updatedText = originalText.replace(SERVER_PROPERTY_ROW, (row: string, ...groups: string[]) => {
    const file = groups[3].trim();
    if (deleted.has(file)) {
      return deletedRowMark;
    }
    if (!(file in changes)) {
      return row;
    }
    const newValue = changes[file];
    const valueText = typeof newValue === 'string' ? newValue : JSON.stringify(newValue);
    const valueStart = row.lastIndexOf('<valueProp>') + '<valueProp>'.length;
    const valueEnd = row.lastIndexOf('</valueProp>');
    return row.slice(0, valueStart) + valueText + row.slice(valueEnd);
  });
  const withoutDeleted = updatedText.replace(new RegExp(`${deletedRowMark}(\r?\n)?`, 'g'), '');
  return appendPropertyRows(withoutDeleted, newFiles, documents);
}

/**
 * Añade al final del CSV del servidor una fila property por cada fichero nuevo, con el mismo formato que
 * las demás: `property;MÓDULO;SECCIÓN;JSON;nombre;<descProp>…</descProp>;<valueProp>…</valueProp>;`.
 * Usa el mismo salto de línea que el fichero.
 */
function appendPropertyRows(text: string, newFiles: DemoNewCsvFile[], documents: Record<string, unknown>): string {
  if (newFiles.length === 0) {
    return text;
  }
  const lineBreak = text.includes('\r\n') ? '\r\n' : '\n';
  const rows = newFiles.map((newFile) => {
    const content = documents[newFile.name] ?? {};
    const valueText = typeof content === 'string' ? content : JSON.stringify(content);
    const description = newFile.description.replace(/[\r\n]+/g, ' ');
    return (
      `property;${newFile.module};${newFile.section};JSON;${newFile.name};` +
      `<descProp>${description}</descProp>;<valueProp>${valueText}</valueProp>;`
    );
  });
  const base = text.endsWith(lineBreak) || text === '' ? text : text + lineBreak;
  return base + rows.join(lineBreak) + lineBreak;
}

/** Módulo y sección más usados en las filas property del CSV del servidor (APP / GENERAL si no hay). */
export function serverCsvDefaults(text: string): DemoCsvDefaults {
  const countByPair = new Map<string, number>();
  for (const match of text.matchAll(SERVER_PROPERTY_ROW)) {
    const pair = `${match[1]};${match[2]}`;
    countByPair.set(pair, (countByPair.get(pair) ?? 0) + 1);
  }
  const [mostUsed] = [...countByPair.entries()].sort((first, second) => second[1] - first[1]);
  const [module, section] = (mostUsed?.[0] ?? 'APP;GENERAL').split(';');
  return { module, section, detected: !!mostUsed };
}

/** Escribe un CSV genérico: cabecera y una fila por fichero, con el JSON entre comillas (RFC 4180). */
function documentsToCsv(documents: Record<string, unknown>, nameKey: string, valueKey: string): string {
  const quote = (cellText: string): string => `"${cellText.replace(/"/g, '""')}"`;
  const rows = Object.entries(documents).map(
    ([file, content]) => `${quote(file)},${quote(typeof content === 'string' ? content : JSON.stringify(content))}`,
  );
  return [`${nameKey},${valueKey}`, ...rows].join('\r\n') + '\r\n';
}

/** Filas schema del CSV del servidor: `schema;COD_SCHEMA;<descSchema>…</descSchema>;<valueSchema>{…}</valueSchema>`. */
const SERVER_SCHEMA_ROW =
  /^schema;([^;\r\n]*);<descSchema>([\s\S]*?)<\/descSchema>;<valueSchema>([\s\S]*?)<\/valueSchema>;?[ \t]*\r?$/gm;

/** Esquemas del CSV del servidor (bloque TYPE_SCHEMA), por COD_SCHEMA. Los que no son JSON válido se avisan y se ignoran. */
export function serverCsvSchemas(text: string): Record<string, DemoCsvSchema> {
  const schemas: Record<string, DemoCsvSchema> = {};
  for (const match of text.replace(/^\uFEFF/, '').matchAll(SERVER_SCHEMA_ROW)) {
    const [, code, description, value] = match;
    try {
      schemas[code.trim()] = { code: code.trim(), description: description.trim(), schema: JSON.parse(value) };
    } catch {
      console.warn(`[demo] El esquema ${code} del CSV no es un JSON válido; se ignora.`);
    }
  }
  return schemas;
}

/** COD_SCHEMA de cada fichero (última columna de las filas property), solo de los que tienen uno. */
export function serverCsvSchemaByFile(text: string): Record<string, string> {
  const byFile: Record<string, string> = {};
  for (const match of text.replace(/^\uFEFF/, '').matchAll(SERVER_PROPERTY_ROW)) {
    const file = match[4].trim();
    const code = (match[7] ?? '').trim();
    if (file && code) {
      byFile[file] = code;
    }
  }
  return byFile;
}
