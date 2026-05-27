import { readFileSync, writeFileSync } from 'fs'

const path = './dist-report/report.html'
let html = readFileSync(path, 'utf-8')

// Mantener type="module" — el código Vite usa import.meta que requiere módulo ES.
// Los scripts inline type="module" funcionan correctamente desde file://.
// Solo remover crossorigin (no aplica a scripts inline).
html = html.replace(/ crossorigin/g, '')

// Eliminar import de Google Fonts del CSS inlineado (bloqueado desde file://)
// PostCSS convierte @import url('...') a @import "..." por eso buscamos ambos
html = html.replace(/@import\s+["']https:\/\/fonts\.googleapis\.com[^"']*["'];?\s*/g, '')
html = html.replace(/@import\s+url\(['"]https:\/\/fonts\.googleapis\.com[^)'"]*['"]\)[^;]*;?\s*/g, '')

// Inyectar placeholder de datos justo antes del primer <script>
// Debe ser un script clásico (sin type="module") para ejecutarse ANTES del módulo ES.
// Los scripts clásicos en <head> corren síncronos; los módulos ES son diferidos.
html = html.replace(
  /(<script)/,
  '<script>window.__REPORT_DATA__ = null; /* REPORT_DATA_PLACEHOLDER */</script>\n$1'
)

writeFileSync(path, html)
console.log('✅ dist-report/report.html fixed para file://')

// Exportar el template como módulo JS para que generateStandaloneHTML lo use
const escaped = JSON.stringify(html)
const moduleContent = `// AUTO-GENERADO por fix-report.js — no editar manualmente
// Ejecutar: npm run build:report
export const REPORT_TEMPLATE = ${escaped}
`
writeFileSync('./src/utils/reportTemplate.js', moduleContent, 'utf-8')
console.log('✅ src/utils/reportTemplate.js generado:', (moduleContent.length / 1024).toFixed(0), 'KB')
