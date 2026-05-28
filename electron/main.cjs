'use strict'

/**
 * Proceso principal de Electron — Reportes Financieros Ejecutivos
 *
 * Responsabilidades:
 *  - Crear y gestionar la ventana principal
 *  - Arrancar el servidor HTTP de reportes (Express, inline)
 *  - Auto-updater apuntando a GitHub Releases
 *  - IPC para que el renderer solicite instalar actualizaciones
 */

const { app, BrowserWindow, ipcMain } = require('electron')
const { autoUpdater }                 = require('electron-updater')
const path  = require('path')
const fs    = require('fs')
const http  = require('http')
const express = require('express')
const cors    = require('cors')

// ─── Modo desarrollo: app no empaquetada ───────────────────────────────────
const isDev = !app.isPackaged

// ─── Referencias globales ──────────────────────────────────────────────────
let mainWindow  = null
let httpServer  = null   // servidor Express

// ══════════════════════════════════════════════════════════════════════════════
// SERVIDOR DE REPORTES
// Corre en el mismo proceso principal para evitar problemas de empaquetado.
// Puerto: 3001 (mismo que VITE_REPORT_SERVER_URL)
// Directorio de guardado:
//   · Desarrollo  → <proyecto>/clientes/<código>/
//   · Producción  → Documents/Reportes Financieros/<código>/
// ══════════════════════════════════════════════════════════════════════════════

function startReportServer () {
  const reportsDir = isDev
    ? path.join(__dirname, '..', 'clientes')
    : path.join(app.getPath('documents'), 'Reportes Financieros')

  try {
    fs.mkdirSync(reportsDir, { recursive: true })
  } catch (e) {
    console.error('[server] No se pudo crear directorio de reportes:', e.message)
  }

  const api = express()
  api.use(cors())
  api.use(express.json({ limit: '50mb' }))

  // POST /api/save-report — guarda el HTML del reporte en disco
  api.post('/api/save-report', (req, res) => {
    try {
      const { clientCode, periodoLabel, html } = req.body

      if (!clientCode || !html) {
        return res.status(400).json({ error: 'Faltan datos: clientCode y html son requeridos.' })
      }

      // Sanitizar nombre de archivo — sin caracteres inválidos en Windows
      const safePeriodo = (periodoLabel || 'sin-periodo')
        .replace(/[\\/:*?"<>|]/g, '_')
        .replace(/\s+/g, '_')

      const clientDir = path.join(reportsDir, clientCode)
      fs.mkdirSync(clientDir, { recursive: true })

      const filename = `${clientCode}_${safePeriodo}_reporte.html`
      const filepath = path.join(clientDir, filename)
      fs.writeFileSync(filepath, html, 'utf-8')

      console.log('[server] ✅ Reporte guardado:', filepath)
      res.json({ ok: true, filename, path: filepath })
    } catch (err) {
      console.error('[server] Error al guardar:', err.message)
      res.status(500).json({ error: err.message })
    }
  })

  // GET /api/comments/:clientCode/:period — lee comentarios del período
  // Archivo: clientes/{code}/comentarios_{period}.json  (ej. comentarios_2026-01.json)
  api.get('/api/comments/:clientCode/:period', (req, res) => {
    try {
      const { clientCode, period } = req.params
      // Sanitizar: solo alfanuméricos y guiones — previene path traversal
      const safePeriod = period.replace(/[^a-zA-Z0-9-_]/g, '_')
      const filepath = path.join(reportsDir, clientCode, `comentarios_${safePeriod}.json`)
      if (!fs.existsSync(filepath)) return res.json({})
      res.json(JSON.parse(fs.readFileSync(filepath, 'utf-8')))
    } catch (err) {
      console.error('[server] Error leyendo comentarios:', err.message)
      res.json({}) // nunca falla — devuelve vacío si hay error
    }
  })

  // POST /api/comments/:clientCode/:period — guarda comentarios del período
  api.post('/api/comments/:clientCode/:period', (req, res) => {
    try {
      const { clientCode, period } = req.params
      const safePeriod = period.replace(/[^a-zA-Z0-9-_]/g, '_')
      const clientDir = path.join(reportsDir, clientCode)
      fs.mkdirSync(clientDir, { recursive: true })
      const filepath = path.join(clientDir, `comentarios_${safePeriod}.json`)
      fs.writeFileSync(filepath, JSON.stringify(req.body, null, 2), 'utf-8')
      console.log('[server] ✅ Comentarios guardados:', filepath)
      res.json({ ok: true })
    } catch (err) {
      console.error('[server] Error guardando comentarios:', err.message)
      res.status(500).json({ error: err.message })
    }
  })

  // GET /health — para que el renderer pueda verificar que el servidor está activo
  api.get('/health', (_req, res) => res.json({ ok: true, reportsDir }))

  httpServer = http.createServer(api)

  httpServer.listen(3001, '127.0.0.1', () => {
    console.log('✅ Report server corriendo en http://localhost:3001')
    console.log('   Directorio de reportes:', reportsDir)
  })

  httpServer.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.warn('[server] Puerto 3001 ya en uso — otro proceso lo tiene. Continuando sin servidor interno.')
    } else {
      console.error('[server] Error HTTP:', err.message)
    }
  })
}

// ══════════════════════════════════════════════════════════════════════════════
// VENTANA PRINCIPAL
// ══════════════════════════════════════════════════════════════════════════════

function createWindow () {
  mainWindow = new BrowserWindow({
    width:    1280,
    height:   800,
    minWidth: 1024,
    minHeight: 680,
    title: 'Reportes Financieros Ejecutivos',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,   // seguridad: el renderer no accede a Node
      nodeIntegration: false,   // seguridad: no exponer Node en el renderer
      sandbox: false,           // necesario para que preload funcione con contextBridge
    },
    show: false,  // mostrar solo cuando esté listo (evita flash blanco)
  })

  // ── Cargar URL según entorno ──────────────────────────────────────────────
  if (isDev) {
    // Dev: Vite HMR en puerto 5173
    mainWindow.loadURL('http://localhost:5173')
    // DevTools en ventana separada para no estorbar
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    // Producción: archivo inlinado generado por Vite + viteSingleFile
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  // Mostrar ventana solo cuando está completamente renderizada
  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
    mainWindow.focus()
  })

  mainWindow.on('closed', () => { mainWindow = null })
}

// ══════════════════════════════════════════════════════════════════════════════
// AUTO-UPDATER (solo en producción)
// Requiere configurar "publish.owner" y "publish.repo" en package.json
// ══════════════════════════════════════════════════════════════════════════════

function setupAutoUpdater () {
  autoUpdater.autoDownload      = true   // descargar en segundo plano
  autoUpdater.autoInstallOnAppQuit = true  // instalar al cerrar si ya descargó
  autoUpdater.allowPrerelease   = false

  autoUpdater.on('checking-for-update', () =>
    console.log('[updater] Buscando actualizaciones...')
  )

  autoUpdater.on('update-available', (info) => {
    console.log(`[updater] Nueva versión disponible: v${info.version}`)
    // Notificar al renderer para mostrar banner no-bloqueante
    mainWindow?.webContents.send('update-available', info.version)
  })

  autoUpdater.on('update-not-available', () =>
    console.log('[updater] La app está al día')
  )

  autoUpdater.on('download-progress', (progress) =>
    console.log(`[updater] Descargando... ${progress.percent.toFixed(1)}%`)
  )

  autoUpdater.on('update-downloaded', (info) => {
    console.log(`[updater] v${info.version} descargada y lista para instalar`)
    // Renderer decide cuándo instalar (el usuario elige)
    mainWindow?.webContents.send('update-downloaded', info.version)
  })

  autoUpdater.on('error', (err) =>
    console.error('[updater] Error:', err.message)
  )

  // Revisar 3 s después del inicio para no bloquear el arranque
  setTimeout(() => {
    autoUpdater.checkForUpdatesAndNotify().catch((err) =>
      console.warn('[updater] No se pudo verificar actualizaciones:', err.message)
    )
  }, 3000)
}

// ══════════════════════════════════════════════════════════════════════════════
// IPC — comunicación renderer ↔ main
// ══════════════════════════════════════════════════════════════════════════════

// El usuario confirmó instalar la actualización desde el renderer
ipcMain.on('install-update', () => {
  console.log('[updater] Instalando actualización y reiniciando...')
  autoUpdater.quitAndInstall(
    false,  // isSilent: false → mostrar progreso
    true    // isForceRunAfter: reiniciar inmediatamente
  )
})

// ══════════════════════════════════════════════════════════════════════════════
// CICLO DE VIDA DE LA APP
// ══════════════════════════════════════════════════════════════════════════════

app.whenReady().then(() => {
  startReportServer()
  createWindow()

  if (!isDev) {
    setupAutoUpdater()
  }

  // macOS: recrear ventana si se activa con todas las ventanas cerradas
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Limpiar el servidor HTTP antes de salir
app.on('before-quit', () => {
  if (httpServer) {
    httpServer.close()
    httpServer = null
  }
})

app.on('window-all-closed', () => {
  // En macOS las apps permanecen en el dock hasta Cmd+Q explícito
  if (process.platform !== 'darwin') {
    if (httpServer) {
      httpServer.close()
      httpServer = null
    }
    app.quit()
  }
})
