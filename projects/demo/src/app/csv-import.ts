/**
 * Importación de la configuración del servidor desde CSV (PROVISIONAL).
 *
 * Supuestos, a confirmar con un CSV real:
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
