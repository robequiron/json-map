import { JmReferenceRule } from '@robequiron/json-map';

/**
 * Reglas de RESERVA de la demo. No son las que se usan normalmente.
 *
 * Las reglas de verdad se leen de `assets/rules.json` al arrancar (ver loadRulesFile() en
 * app.component.ts). Este fichero existe solo para que la demo siga funcionando si
 * rules.json no existe, no se puede leer o tiene alguna regla mal: en ese caso se avisa en
 * la consola del navegador ("[json-map demo] ...") y en el panel "Reglas", y se usan estas.
 * Sin ellas, un error en rules.json dejaría el mapa sin reglas y no se seguiría ninguna referencia.
 *
 * Conviene que sean las mismas que las de rules.json. Los patrones son expresiones regulares
 * escritas como texto; el grupo ( ) de keyPattern da el nombre limpio de la propiedad y el de
 * valuePattern, el nombre del fichero.
 */
export const DEMO_RULES: JmReferenceRule[] = [
  // "$$extends": "widget.config.ext.json" (con o sin "prop:") → herencia. Va la primera para que
  // no la coja prop-value. Con merge, al componer se mezcla en el objeto en vez de crear la propiedad.
  { id: 'extends', keyPattern: '^\\$\\$(extends?)$', valuePattern: '^(?:prop:\\s*)?(.+\\.json)$', merge: true },

  // "column": "prop:widget.resource.column.json"  → el prefijo va en el valor
  { id: 'prop-value', valuePattern: '^prop:\\s*(.+)$' },

  // "widgetprop": "widget.config.resoruce.json"    → el nombre termina en "prop"
  // "ohConfigprop": "widget.config.json"
  { id: 'prop-key', keyPattern: '^(.+)prop$', valuePattern: '^(.+\\.json)$', ignoreCase: true },

  // Ejemplo de una regla para un nombre concreto que no termina en "prop":
  // "actionFile": "widget.resource.action.json"
  { id: 'action-file', keyPattern: '^(action)File$', valuePattern: '^(.+\\.json)$' },
  // "ohconfi18n": "ohhda.i18n" → ohhda.i18n.es.json y ohhda.i18n.en.json
  { id: 'i18n', keyPattern: '^(ohconfi18n)$', valuePattern: '^(.+)$', files: ['$1.es.json', '$1.en.json'] },
];
