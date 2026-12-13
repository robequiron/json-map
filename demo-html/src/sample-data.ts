/**
 * JSON de ejemplo de la demo. Son los de demo/config más algunos extra, metidos en el código
 * para que la demo funcione abriendo el HTML con doble clic, sin servidor.
 */
export const SAMPLE_FILES: Record<string, unknown> = {
  'widget.summary.json': {
    name: 'oh-widget-wc-summary',
    visible: true,
    ohConfigprop: 'widget.config.json',
    config: {
      elementsPerPage: 5,
      columns: 'prop:config.columns.json',
      filters: 'prop:config.filters.json',
      actions: 'prop:config.actions.json',
      elementsPerPageShare: 5,
    },
  },
  'widget.config.json': {
    title: 'Resumen',
    parentProp: 'widget.summary.json',
    missing: 'prop:no-existe.json',
  },
  'config.columns.json': [
    {
      fhirpathColumnStyle: 'identifier[1]',
      visible: true,
      order: 'asc',
      isEmpty: false,
      selected: false,
      showComposendColumnLabel: false,
      columnFields: [{ type: 'NORMAL', fhirpath: 'id', visible: true }],
    },
    {
      visible: true,
      order: 'asc',
      isEmpty: false,
      selected: false,
      showComposendColumnLabel: false,
      columnFields: [
        {
          type: 'NORMAL',
          fhirpath: 'name[0].family',
          visible: true,
          tooltipList: 'prop:column.tooltip.json',
        },
      ],
    },
  ],
  'column.tooltip.json': [[{ type: 'NORMAL', fhirpath: 'id', visible: true }]],
  'config.filters.json': [
    { type: 'COMBO', label: 'Estado', optionsprop: 'filter.status.options.json' },
    { type: 'COMBO', label: 'Servicio', optionsprop: 'filter.service.options.json' },
  ],
  'filter.status.options.json': [
    { value: 'in-progress', label: 'En curso' },
    { value: 'finished', label: 'Finalizado' },
  ],
  'filter.service.options.json': [
    { value: 'URG', label: 'Urgencias' },
    { value: 'CAR', label: 'Cardiología' },
  ],
  'config.actions.json': [
    { type: 'VIEW', icon: 'pi pi-eye' },
    { type: 'EDIT', icon: 'pi pi-pencil', formprop: 'action.edit.form.json' },
  ],
  'action.edit.form.json': { fields: [{ key: 'status', type: 'select' }] },
};

export const SAMPLE_ROOT = 'widget.summary.json';
