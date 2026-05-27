const API_KEY = import.meta.env.VITE_GOOGLE_API_KEY

/**
 * Acepta tanto el ID puro como la URL completa de Google Sheets.
 * https://docs.google.com/spreadsheets/d/SHEET_ID/edit  →  SHEET_ID
 */
function cleanSheetId(input) {
  if (!input) return ''
  const s = String(input).trim()
  const match = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/)
  return match ? match[1] : s
}

async function fetchSheet(sheetId, sheetName) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(sheetName)}?key=${API_KEY}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Error leyendo hoja "${sheetName}": ${res.status}`)
  const data = await res.json()
  return data.values ?? []
}

export async function fetchSheetNames(rawSheetId) {
  const sheetId = cleanSheetId(rawSheetId)
  if (!sheetId) throw new Error('Sheet ID vacío. Verifica el campo en la tarjeta del cliente.')
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?key=${API_KEY}`
  const res = await fetch(url)
  if (res.status === 400) throw new Error(`ID inválido (400). Verifica que el Sheet ID sea correcto — solo el fragmento entre /d/ y /edit de la URL, sin espacios ni caracteres extra.`)
  if (res.status === 403) throw new Error(`Acceso denegado (403). El Sheet debe estar en modo "Cualquier persona con el enlace puede ver" y la Google Sheets API debe estar habilitada.`)
  if (res.status === 404) throw new Error(`Spreadsheet no encontrado (404). El Sheet ID no existe o fue eliminado.`)
  if (!res.ok) throw new Error(`Error accediendo al spreadsheet: ${res.status}`)
  const data = await res.json()
  return data.sheets.map(s => s.properties.title)
}

export function rowsToObjects(rows) {
  if (!rows || rows.length < 2) return []
  const headers = rows[0].map(h => String(h).trim())
  return rows.slice(1).map(row => {
    const obj = {}
    headers.forEach((h, i) => { obj[h] = row[i] ?? '' })
    return obj
  })
}

function detectCodigoColumn(objects) {
  if (!objects.length) return null
  const keys = Object.keys(objects[0])
  for (const key of keys) {
    const vals = objects.slice(0, 10).map(o => String(o[key] ?? '').trim())
    const numericCount = vals.filter(v => /^\d{1,8}$/.test(v)).length
    if (numericCount >= vals.length * 0.6) return key
  }
  return keys[0]
}

function detectSaldoColumns(objects) {
  if (!objects.length) return []
  const keys = Object.keys(objects[0])
  return keys.filter(key => {
    const vals = objects.slice(0, 10).map(o => String(o[key] ?? '').replace(/,/g, ''))
    const numericCount = vals.filter(v => !isNaN(parseFloat(v)) && v !== '').length
    return numericCount >= vals.length * 0.5
  })
}

// Carga todas las pestañas con sus encabezados para que el usuario las asigne
export async function fetchSheetPreviews(rawSheetId) {
  const sheetId = cleanSheetId(rawSheetId)
  const sheetNames = await fetchSheetNames(sheetId)
  const previews = []
  for (const name of sheetNames) {
    const rows = await fetchSheet(sheetId, name)
    previews.push({
      name,
      headers: rows[0] ?? [],
      rowCount: rows.length - 1,
    })
  }
  return previews
}

// Carga las 4 tablas ya con la asignación manual del usuario
export async function fetchClientDataWithMapping(rawSheetId, mapping) {
  const sheetId = cleanSheetId(rawSheetId)
  // mapping = { balanza: 'NombrePestaña', categoria: 'NombrePestaña', clasEr: 'NombrePestaña', clasBalance: 'NombrePestaña' }
  const result = { balanza: null, categoria: null, clasEr: null, clasBalance: null, meta: { mapping, columns: {} } }

  for (const [type, sheetName] of Object.entries(mapping)) {
    if (!sheetName) continue
    const rows = await fetchSheet(sheetId, sheetName)
    const objects = rowsToObjects(rows)
    const codigoCol = detectCodigoColumn(objects)
    const saldoCols = detectSaldoColumns(objects)
    result[type] = objects
    result.meta.columns[type] = { codigoCol, saldoCols, allCols: rows[0] ?? [] }
  }

  return result
}
