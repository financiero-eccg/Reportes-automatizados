import { REPORT_TEMPLATE } from './reportTemplate.js'

/**
 * Genera un HTML standalone usando el template construido con Vite+Tailwind.
 * El template (reportTemplate.js) se genera con: npm run build:report
 *
 * El data se inyecta via encodeURIComponent para evitar problemas de escape.
 * window.__REPORT_DATA__ es leído por reportEntry.jsx → ReportViewer (preloadedData)
 */
export function generateStandaloneHTML({ client, periodoLabel, periods, er, balance, pe, recs, historicalData, allPeriodsData, comments, razonesCalculadas }) {
  const DATA = JSON.stringify({
    client, periodoLabel, periods, er, balance, pe, recs, historicalData, allPeriodsData, comments: comments ?? {}, razonesCalculadas: razonesCalculadas ?? []
  })
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')

  const encoded = encodeURIComponent(DATA)

  // Reemplazar el placeholder con la inyección real de datos
  let html = REPORT_TEMPLATE.replace(
    'window.__REPORT_DATA__ = null; /* REPORT_DATA_PLACEHOLDER */',
    `window.__REPORT_DATA__ = JSON.parse(decodeURIComponent("${encoded}"));`
  )

  // Actualizar el título con el nombre del cliente y periodo
  html = html.replace(
    /<title>[^<]*<\/title>/,
    `<title>${client.name} — Reporte Financiero — ${periodoLabel}</title>`
  )

  return html
}
