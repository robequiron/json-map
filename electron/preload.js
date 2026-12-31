// Puente entre la página (sin acceso a Node) y el proceso principal. Solo expone lo justo para guardar
// las reglas editadas (loadRules / saveRules / resetRules) y abrir y guardar el CSV (openCsv / saveCsv /
// saveCsvAs / setCsvDirty), en window.jsonMapDesktop.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('jsonMapDesktop', {
  /** Reglas guardadas por el usuario, o null si no hay (se usan las originales de assets/rules.json). */
  loadRules: () => ipcRenderer.invoke('rules:load'),
  /** Guarda las reglas editadas. Devuelve la ruta del fichero. */
  saveRules: (rules) => ipcRenderer.invoke('rules:save', rules),
  /** Borra las reglas guardadas, para volver a las originales. */
  resetRules: () => ipcRenderer.invoke('rules:reset'),
  /** Abre el diálogo para elegir un CSV y lo lee. Devuelve { path, name, text } o null si se cancela. */
  openCsv: () => ipcRenderer.invoke('csv:open'),
  /** Sobrescribe el CSV en su ruta. Devuelve { path, name }. */
  saveCsv: (filePath, text) => ipcRenderer.invoke('csv:save', filePath, text),
  /** Pregunta dónde guardar y guarda. Devuelve { path, name } o null si se cancela. */
  saveCsvAs: (suggestedName, text) => ipcRenderer.invoke('csv:saveAs', suggestedName, text),
  /** Abre el diálogo para elegir un JSON y lo lee. Devuelve { path, name, text } o null si se cancela. Se guarda con saveCsv (escribe el texto en la ruta). */
  openJson: () => ipcRenderer.invoke('json:open'),
  /** Pregunta dónde guardar el JSON y lo guarda. Devuelve { path, name } o null si se cancela. */
  saveJsonAs: (suggestedName, text) => ipcRenderer.invoke('json:saveAs', suggestedName, text),
  /** Avisa de si hay cambios sin guardar, para preguntar al cerrar la ventana. */
  setCsvDirty: (isDirty) => ipcRenderer.send('csv:setDirty', isDirty),
  /** Pone en oscuro la barra de título, los menús y los diálogos del sistema, o los deja como el sistema. */
  setDarkMode: (isDark) => ipcRenderer.send('theme:setDark', isDark),
});
