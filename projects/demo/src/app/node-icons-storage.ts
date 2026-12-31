import { JmNodeIcon } from '@robequiron/json-map';

const STORAGE_KEY = 'json-map.node-icons';

/** Iconos puestos a cada fichero, guardados en este navegador (o en la app de escritorio). */
export function loadNodeIcons(): JmNodeIcon[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(stored)
      ? stored.filter((nodeIcon) => typeof nodeIcon?.file === 'string' && typeof nodeIcon?.icon === 'string')
      : [];
  } catch {
    return [];
  }
}

export function storeNodeIcons(nodeIcons: JmNodeIcon[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nodeIcons));
  } catch (error) {
    console.warn('[json-map demo] No se han podido guardar los iconos: durarán hasta cerrar.', error);
  }
}

/** Regla CSS con la fuente de PrimeIcons y sus direcciones completas, para que el PDF dibuje los iconos. */
export function iconFontCss(): string {
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRule[] = [];
    try {
      rules = Array.from(sheet.cssRules);
    } catch {
      // Hoja de estilos de otro servidor: no se puede leer.
    }
    const fontRule = rules.find((rule) => rule instanceof CSSFontFaceRule && rule.cssText.includes('primeicons'));
    if (fontRule) {
      const baseUrl = sheet.href ?? document.baseURI;
      return fontRule.cssText.replace(/url\("?([^")]+)"?\)/g, (_match, url: string) => `url("${new URL(url, baseUrl).href}")`);
    }
  }
  return '';
}
