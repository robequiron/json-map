/** Una propiedad renombrada por `renameKeys`. */
export interface JmRenameChange {
  /** Ruta de la propiedad con su nombre antiguo. Ej.: `wcList[0][1].actionsOhconfProp`. */
  path: string;
  /** Nombre antiguo. */
  from: string;
  /** Nombre nuevo. */
  to: string;
  /** Valor antes del cambio. */
  fromValue: string;
  /** Valor después (igual que `fromValue` si la regla no tiene `valueTo`). */
  toValue: string;
  /** Id de la regla que lo renombró. */
  ruleId: string;
}

/** Propiedad que cumplía una regla pero no se renombró porque el objeto ya tenía el nombre nuevo. */
export interface JmRenameConflict {
  /** Ruta de la propiedad que no se ha renombrado. */
  path: string;
  /** Nombre nuevo que ya existía en el mismo objeto. */
  to: string;
}

/** Resultado de `renameKeys`. */
export interface JmRenameResult {
  /** JSON con las propiedades renombradas (copia; el original no se toca). */
  value: unknown;
  /** Propiedades renombradas, en orden de aparición. */
  changes: JmRenameChange[];
  /** Propiedades que no se han renombrado por choque de nombres. */
  conflicts: JmRenameConflict[];
}

/** Regla de renombrado con los patrones ya convertidos a RegExp (uso interno de `renameKeys`). */
export interface JmCompiledRename {
  /** Id de la regla original. */
  id: string;
  /** Patrón del nombre de la propiedad. */
  key: RegExp;
  /** Patrón del valor. */
  value: RegExp;
  /** Nombre nuevo (con `$1`, `$2`… de `key`). */
  to: string;
  /** Valor nuevo (con `$1`, `$2`… de `value`), o undefined para dejarlo igual. */
  valueTo?: string;
}

/** Nombre y valor nuevos de una propiedad, y la regla que los dio (uso interno de `renameKeys`). */
export interface JmRenamed {
  /** Nombre nuevo. */
  name: string;
  /** Valor nuevo. */
  value: string;
  /** Regla que se cumplió. */
  rule: JmCompiledRename;
}
