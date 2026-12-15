import { JmReference } from '../models/json-node.model';
import { JmCompiledRule, JmReferenceRule } from '../models/reference-rule.model';

/** Reglas por defecto: los dos casos de los JSON de configuración de widgets. */
export const JM_DEFAULT_RULES: JmReferenceRule[] = [
  // "columns": "prop:config.columns.json"
  { id: 'prop-value', valuePattern: '^prop:\\s*(.+)$' },
  // "ohConfigprop": "widget.config.json"
  { id: 'prop-key', keyPattern: '^(.+)prop$', valuePattern: '^(.+\\.json)$', ignoreCase: true },
];

/** Convierte las reglas a RegExp una sola vez. Lanza un error claro si un patrón no es válido. */
export function compileRules(rules: JmReferenceRule[]): JmCompiledRule[] {
  return rules.map((rule) => {
    const flags = rule.ignoreCase ? 'i' : '';
    try {
      return {
        id: rule.id,
        key: rule.keyPattern ? new RegExp(rule.keyPattern, flags) : undefined,
        value: new RegExp(rule.valuePattern, flags),
        merge: rule.merge,
      };
    } catch (e) {
      throw new Error(`json-map: la regla "${rule.id}" tiene un patrón no válido (${(e as Error).message})`);
    }
  });
}

/** Recorre un JSON entero y devuelve todas las referencias a otros ficheros, en orden de aparición. */
export function findReferences(
  json: unknown,
  rules: JmCompiledRule[],
  path = '',
  segments: (string | number)[] = [],
): JmReference[] {
  if (Array.isArray(json)) {
    // Un texto suelto dentro de un array ("lista": ["prop:a.json", ...]) también puede ser una referencia.
    // Como no tiene propiedad propia, se prueban las reglas con la del array (la última con nombre).
    const arrayKey = [...segments].reverse().find((s): s is string => typeof s === 'string') ?? '';
    return json.flatMap((item, i) => {
      const itemPath = `${path}[${i}]`;
      const itemSegments = [...segments, i];
      if (typeof item === 'string') {
        const ref = matchReference(arrayKey, item, itemPath, rules);
        return ref ? [{ ...ref, segments: itemSegments }] : [];
      }
      return findReferences(item, rules, itemPath, itemSegments);
    });
  }
  if (json === null || typeof json !== 'object') {
    return [];
  }

  const refs: JmReference[] = [];
  for (const [key, value] of Object.entries(json)) {
    const currentPath = path ? `${path}.${key}` : key;
    const currentSegments = [...segments, key];
    const ref = typeof value === 'string' ? matchReference(key, value, currentPath, rules) : null;
    if (ref) {
      refs.push({ ...ref, segments: currentSegments });
    } else {
      refs.push(...findReferences(value, rules, currentPath, currentSegments));
    }
  }
  return refs;
}

/** Prueba las reglas en orden sobre una pareja propiedad/valor y devuelve la primera que se cumple. */
function matchReference(
  key: string,
  value: string,
  path: string,
  rules: JmCompiledRule[],
): Omit<JmReference, 'segments'> | null {
  for (const rule of rules) {
    const keyMatch = rule.key ? rule.key.exec(key) : null;
    if (rule.key && !keyMatch) {
      continue;
    }
    const valueMatch = rule.value.exec(value);
    if (!valueMatch) {
      continue;
    }
    return {
      property: keyMatch?.[1] ?? key,
      rawProperty: key,
      file: (valueMatch[1] ?? valueMatch[0]).trim(),
      path,
      ruleId: rule.id,
      ...(rule.merge ? { merge: true } : {}),
    };
  }
  return null;
}
