// Puente entre la página (sin acceso a Node) y el proceso principal. Solo expone lo justo para guardar
// las reglas editadas: window.jsonMapDesktop.loadRules / saveRules / resetRules.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('jsonMapDesktop', {
  /** Reglas guardadas por el usuario, o null si no hay (se usan las originales de assets/rules.json). */
  loadRules: () => ipcRenderer.invoke('rules:load'),
  /** Guarda las reglas editadas. Devuelve la ruta del fichero. */
  saveRules: (rules) => ipcRenderer.invoke('rules:save', rules),
  /** Borra las reglas guardadas, para volver a las originales. */
  resetRules: () => ipcRenderer.invoke('rules:reset'),
});
