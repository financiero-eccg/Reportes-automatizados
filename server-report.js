import express from 'express'
import cors from 'cors'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
app.use(cors())
app.use(express.json({ limit: '50mb' }))

app.post('/api/save-report', (req, res) => {
  try {
    const { clientCode, periodoLabel, html } = req.body
    if (!clientCode || !html) {
      return res.status(400).json({ error: 'Faltan datos' })
    }

    // Crear carpeta clientes/CODIGO_CLIENTE si no existe
    const clientDir = path.join(__dirname, 'clientes', clientCode)
    fs.mkdirSync(clientDir, { recursive: true })

    // Nombre del archivo — sanitizar igual que electron/main.cjs
    const safePeriodo = (periodoLabel ?? 'sin-periodo')
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, '_')
    const filename = `${clientCode}_${safePeriodo}_reporte.html`
    const filepath = path.join(clientDir, filename)

    fs.writeFileSync(filepath, html, 'utf-8')

    res.json({ ok: true, path: filepath, filename })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

app.listen(3001, () => {
  console.log('✅ Report server corriendo en http://localhost:3001')
})
