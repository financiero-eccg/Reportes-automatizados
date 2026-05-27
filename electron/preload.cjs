'use strict'

/**
 * Preload script — bridge seguro entre el main process y el renderer (React).
 *
 * contextBridge.exposeInMainWorld garantiza que el renderer NO tiene acceso
 * directo a Node.js ni a las APIs de Electron — solo lo explícitamente expuesto aquí.
 *
 * Accesible desde React como: window.electronAPI.<método>
 */

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {

  // ── Información de runtime ───────────────────────────────────────────────
  versions: {
    node:     process.versions.node,
    chrome:   process.versions.chrome,
    electron: process.versions.electron,
  },

  /** Plataforma del SO: 'win32' | 'darwin' | 'linux' */
  platform: process.platform,

  // ── Notificaciones de actualización ─────────────────────────────────────

  /**
   * Registra un callback que se invoca cuando hay una nueva versión disponible.
   * El main process la descarga automáticamente en segundo plano.
   *
   * @param   {(version: string) => void} callback
   * @returns {() => void}  función para remover el listener (cleanup)
   *
   * Uso en React:
   *   useEffect(() => {
   *     return window.electronAPI?.onUpdateAvailable((v) => setBanner(`v${v} disponible`))
   *   }, [])
   */
  onUpdateAvailable: (callback) => {
    const listener = (_event, version) => callback(version)
    ipcRenderer.on('update-available', listener)
    return () => ipcRenderer.removeListener('update-available', listener)
  },

  /**
   * Registra un callback que se invoca cuando la actualización ya fue descargada
   * y está lista para instalar. A partir de este momento el usuario puede instalar.
   *
   * @param   {(version: string) => void} callback
   * @returns {() => void}  función para remover el listener
   */
  onUpdateDownloaded: (callback) => {
    const listener = (_event, version) => callback(version)
    ipcRenderer.on('update-downloaded', listener)
    return () => ipcRenderer.removeListener('update-downloaded', listener)
  },

  /**
   * Solicita al main process que instale la actualización descargada y reinicie.
   * Solo llamar cuando el usuario confirma explícitamente (onUpdateDownloaded).
   */
  installUpdate: () => ipcRenderer.send('install-update'),

})
