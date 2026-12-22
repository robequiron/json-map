import { JmReferenceRule } from '../models/reference-rule.model';
import { JmCompiledRename, JmRenamed, JmRenameChange, JmRenameConflict, JmRenameResult } from '../models/rename.model';

/**
 * Renombra las propiedades de un JSON según las reglas con `renameTo` (las demás se ignoran). Recorre
 * el JSON entero; una propiedad se renombra si su nombre cumple `keyPattern` y su valor (texto) cumple
 * `valuePattern`. Se conserva el orden de las propiedades. El valor no cambia, salvo que la regla
 * tenga `valueTo`. Si el objeto ya tiene
 * una propiedad con el nombre nuevo, no se toca y se avisa en `conflicts`.
 *
 * ```ts
 * renameKeys({ actionsOhconfProp: 'prop:acciones.json' }, [
 *   { id: 'acciones', keyPattern: '^actionsOhconfProp$', valuePattern: '^prop:', renameTo: 'actions' },
 * ]).value; // { actions: 'prop:acciones.json' }
 * ```
 */
export function renameKeys(json: unknown, rules: JmReferenceRule[]): JmRenameResult {
  const compiled = compileRenames(rules);
  const changes: JmRenameChange[] = [];
  const conflicts: JmRenameConflict[] = [];
  const value = compiled.length ? walk(json, '', compiled, changes, conflicts) : structuredClone(json);
  return { value, changes, conflicts };
}

/** Convierte las reglas con `renameTo` a RegExp. Lanza un error claro si un patrón no es válido. */
export function compileRenames(rules: JmReferenceRule[]): JmCompiledRename[] {
  return rules
    .filter((rule) => rule.renameTo !== undefined)
    .map((rule) => {
      if (!rule.keyPattern) {
        throw new Error(`json-map: la regla de renombrado "${rule.id}" necesita "keyPattern"`);
      }
      const flags = rule.ignoreCase ? 'i' : '';
      try {
        return { id: rule.id, key: new RegExp(rule.keyPattern, flags), value: new RegExp(rule.valuePattern, flags), to: rule.renameTo as string, valueTo: rule.valueTo };
      } catch (error) {
        throw new Error(`json-map: la regla "${rule.id}" tiene un patrón no válido (${(error as Error).message})`);
      }
    });
}

function walk(
  json: unknown,
  path: string,
  rules: JmCompiledRename[],
  changes: JmRenameChange[],
  conflicts: JmRenameConflict[],
): unknown {
  if (Array.isArray(json)) {
    return json.map((item, index) => walk(item, `${path}[${index}]`, rules, changes, conflicts));
  }
  if (!json || typeof json !== 'object') {
    return json;
  }
  const source = json as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(source)) {
    const childPath = path ? `${path}.${key}` : key;
    const renamed = typeof child === 'string' ? newName(key, child, rules) : null;
    if (!renamed || (renamed.name === key && renamed.value === child)) {
      result[key] = walk(child, childPath, rules, changes, conflicts);
      continue;
    }
    if (renamed.name !== key && (renamed.name in source || renamed.name in result)) {
      conflicts.push({ path: childPath, to: renamed.name });
      result[key] = child;
      continue;
    }
    result[renamed.name] = renamed.value;
    changes.push({ path: childPath, from: key, to: renamed.name, fromValue: child as string, toValue: renamed.value, ruleId: renamed.rule.id });
  }
  return result;
}

/** Nombre nuevo de una propiedad según la primera regla que se cumple, o null. */
function newName(key: string, value: string, rules: JmCompiledRename[]): JmRenamed | null {
  for (const rule of rules) {
    const keyMatch = key.match(rule.key);
    const valueMatch = keyMatch ? value.match(rule.value) : null;
    if (keyMatch && valueMatch) {
      return {
        name: fillTemplate(rule.to, keyMatch),
        value: rule.valueTo === undefined ? value : fillTemplate(rule.valueTo, valueMatch),
        rule,
      };
    }
  }
  return null;
}

/** Sustituye `$0`, `$1`… de la plantilla por los grupos capturados. */
function fillTemplate(template: string, match: RegExpMatchArray): string {
  return template.replace(/\$(\d)/g, (_all, group: string) => match[Number(group)] ?? '');
}
