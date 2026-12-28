import { DemoSchemaError } from './models/csv-file.model';

/**
 * Validación sencilla de un JSON contra un JSON Schema (draft-07 y posteriores), sin dependencias.
 * Cubre lo que usan los esquemas de configuración: `$ref` internos (`#/definitions/…`, `#/$defs/…`),
 * `type`, `required`, `properties`, `additionalProperties: false`, `items`, `enum`, `const`,
 * `minItems`/`maxItems`, `minLength`/`maxLength`, `minimum`/`maximum`, `pattern` y `allOf`/`anyOf`/`oneOf`.
 * Lo que no conoce (p. ej. `format`) no lo comprueba. Devuelve todos los errores, con su puntero.
 */
export function validateAgainstSchema(value: unknown, schema: unknown): DemoSchemaError[] {
  const errors: DemoSchemaError[] = [];
  check(value, schema, '#', schema, errors, 0);
  return errors;
}

type SchemaObject = Record<string, unknown>;

function check(value: unknown, schema: unknown, pointer: string, root: unknown, errors: DemoSchemaError[], depth: number): void {
  if (!isObject(schema) || depth > 50) {
    return;
  }
  if (typeof schema['$ref'] === 'string') {
    const target = resolveRef(root, schema['$ref']);
    if (target === undefined) {
      errors.push({ pointer, message: `el esquema apunta a ${schema['$ref']}, que no existe` });
    } else {
      check(value, target, pointer, root, errors, depth + 1);
    }
  }
  if (schema['type'] !== undefined) {
    const types = Array.isArray(schema['type']) ? (schema['type'] as string[]) : [schema['type'] as string];
    if (!types.some((type) => isType(value, type))) {
      errors.push({ pointer, message: `tiene que ser ${types.join(' o ')} y es ${typeName(value)}` });
      return;
    }
  }
  if (Array.isArray(schema['enum']) && !(schema['enum'] as unknown[]).some((option) => sameJson(option, value))) {
    errors.push({ pointer, message: `tiene que ser uno de: ${(schema['enum'] as unknown[]).map((option) => JSON.stringify(option)).join(', ')}` });
  }
  if ('const' in schema && !sameJson(schema['const'], value)) {
    errors.push({ pointer, message: `tiene que ser ${JSON.stringify(schema['const'])}` });
  }
  if (typeof value === 'string') {
    if (typeof schema['minLength'] === 'number' && value.length < schema['minLength']) {
      errors.push({ pointer, message: `necesita al menos ${schema['minLength']} caracteres` });
    }
    if (typeof schema['maxLength'] === 'number' && value.length > schema['maxLength']) {
      errors.push({ pointer, message: `admite como mucho ${schema['maxLength']} caracteres` });
    }
    if (typeof schema['pattern'] === 'string' && !safeTest(schema['pattern'], value)) {
      errors.push({ pointer, message: `no cumple el patrón ${schema['pattern']}` });
    }
  }
  if (typeof value === 'number') {
    if (typeof schema['minimum'] === 'number' && value < schema['minimum']) {
      errors.push({ pointer, message: `tiene que ser como mínimo ${schema['minimum']}` });
    }
    if (typeof schema['maximum'] === 'number' && value > schema['maximum']) {
      errors.push({ pointer, message: `tiene que ser como mucho ${schema['maximum']}` });
    }
  }
  if (Array.isArray(value)) {
    if (typeof schema['minItems'] === 'number' && value.length < schema['minItems']) {
      errors.push({ pointer, message: `necesita al menos ${schema['minItems']} elementos` });
    }
    if (typeof schema['maxItems'] === 'number' && value.length > schema['maxItems']) {
      errors.push({ pointer, message: `admite como mucho ${schema['maxItems']} elementos` });
    }
    if (isObject(schema['items'])) {
      value.forEach((item, index) => check(item, schema['items'], `${pointer}/${index}`, root, errors, depth + 1));
    }
  }
  if (isObject(value)) {
    const properties = isObject(schema['properties']) ? schema['properties'] : {};
    for (const required of Array.isArray(schema['required']) ? (schema['required'] as string[]) : []) {
      if (!(required in value)) {
        errors.push({ pointer, message: `falta "${required}"` });
      }
    }
    for (const [key, child] of Object.entries(value)) {
      const childPointer = `${pointer}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`;
      if (key in properties) {
        check(child, properties[key], childPointer, root, errors, depth + 1);
      } else if (schema['additionalProperties'] === false) {
        errors.push({ pointer: childPointer, message: `"${key}" no está permitida` });
      } else if (isObject(schema['additionalProperties'])) {
        check(child, schema['additionalProperties'], childPointer, root, errors, depth + 1);
      }
    }
  }
  if (Array.isArray(schema['allOf'])) {
    for (const part of schema['allOf'] as unknown[]) {
      check(value, part, pointer, root, errors, depth + 1);
    }
  }
  const passing = (options: unknown[]): number =>
    options.filter((option) => validateFrom(value, option, root, depth).length === 0).length;
  if (Array.isArray(schema['anyOf']) && passing(schema['anyOf'] as unknown[]) === 0) {
    errors.push({ pointer, message: 'no cumple ninguna de las opciones (anyOf)' });
  }
  if (Array.isArray(schema['oneOf']) && passing(schema['oneOf'] as unknown[]) !== 1) {
    errors.push({ pointer, message: 'tiene que cumplir exactamente una de las opciones (oneOf)' });
  }
}

function validateFrom(value: unknown, schema: unknown, root: unknown, depth: number): DemoSchemaError[] {
  const errors: DemoSchemaError[] = [];
  check(value, schema, '#', root, errors, depth + 1);
  return errors;
}

/** `$ref` interno (`#/definitions/x`). Los externos no se descargan: undefined. */
function resolveRef(root: unknown, ref: string): unknown {
  if (!ref.startsWith('#')) {
    return undefined;
  }
  let current: unknown = root;
  for (const segment of ref.slice(1).split('/').filter(Boolean)) {
    const key = decodeURIComponent(segment).replace(/~1/g, '/').replace(/~0/g, '~');
    if (!isObject(current) && !Array.isArray(current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

function isType(value: unknown, type: string): boolean {
  switch (type) {
    case 'object':
      return isObject(value);
    case 'array':
      return Array.isArray(value);
    case 'string':
      return typeof value === 'string';
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value);
    case 'number':
      return typeof value === 'number';
    case 'boolean':
      return typeof value === 'boolean';
    case 'null':
      return value === null;
    default:
      return true;
  }
}

function typeName(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    return 'array';
  }
  return typeof value;
}

function isObject(value: unknown): value is SchemaObject {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function safeTest(pattern: string, value: string): boolean {
  try {
    return new RegExp(pattern, 'u').test(value);
  } catch {
    return true;
  }
}
