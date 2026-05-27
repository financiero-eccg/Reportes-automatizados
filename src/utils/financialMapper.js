/**
 * Vincula balanza con categorías y clasificaciones.
 * Todo dinámico — recibe los nombres de columna detectados.
 */
export function buildFinancialTree({ balanza, categoria, clasEr, clasBalance, meta }) {
  const cols = meta.columns

  // Columna código de cada tabla (detectada dinámicamente)
  const balCodigoCol = cols.balanza?.codigoCol
  const catCodigoCol = cols.categoria?.codigoCol
  const clasErCodigoCol = cols.clasEr?.codigoCol
  const clasBalCodigoCol = cols.clasBalance?.codigoCol

  // Indexar categorías por primer dígito
  const catMap = {}
  if (categoria) {
    categoria.forEach(row => {
      const codigo = String(row[catCodigoCol] ?? '').trim()
      if (codigo) catMap[codigo.substring(0, 1)] = row
    })
  }

  // Indexar clasificación ER por primeros 3 dígitos
  const clasErMap = {}
  if (clasEr) {
    clasEr.forEach(row => {
      const codigo = String(row[clasErCodigoCol] ?? '').trim()
      if (codigo) clasErMap[codigo.substring(0, 3)] = row
    })
  }

  // Indexar clasificación Balance por primeros 3 dígitos
  const clasBalMap = {}
  if (clasBalance) {
    clasBalance.forEach(row => {
      const codigo = String(row[clasBalCodigoCol] ?? '').trim()
      if (codigo) clasBalMap[codigo.substring(0, 3)] = row
    })
  }

  // Vincular cada línea de balanza
  return (balanza ?? []).map(linea => {
    const codigo = String(linea[balCodigoCol] ?? '').trim()
    const cat1 = codigo.substring(0, 1)
    const clas3 = codigo.substring(0, 3)

    return {
      _raw: linea,
      codigo,
      categoria: catMap[cat1] ?? null,
      clasificacionEr: clasErMap[clas3] ?? null,
      clasificacionBalance: clasBalMap[clas3] ?? null,
    }
  }).filter(l => l.codigo !== '')
}

/**
 * Extrae categorías únicas del árbol vinculado.
 * Retorna lista para mostrar en el sidebar del mapper — sin hardcodeo.
 */
export function extractUniqueCategories(tree) {
  const seen = new Set()
  const cats = []
  tree.forEach(linea => {
    if (!linea.categoria) return
    const key = linea.codigo.substring(0, 1)
    if (!seen.has(key)) {
      seen.add(key)
      cats.push({ id: key, raw: linea.categoria })
    }
  })
  return cats.sort((a, b) => a.id.localeCompare(b.id))
}

const COLORS = ['#818cf8', '#34d399', '#60a5fa', '#f87171', '#fbbf24', '#f472b6', '#a78bfa', '#2dd4bf']

export function categoriesToPills(uniqueCats, meta) {
  // Detectar columna de nombre/descripción de categoría dinámicamente
  const catCols = meta.columns.categoria?.allCols ?? []
  const codigoCol = meta.columns.categoria?.codigoCol
  const labelCol = catCols.find(c => {
    const cl = String(c).toLowerCase()
    return cl !== String(codigoCol).toLowerCase() && (cl.includes('nombre') || cl.includes('desc') || cl.includes('categ') || cl.includes('tipo'))
  }) ?? catCols.find(c => c !== codigoCol)

  return uniqueCats.map((cat, i) => ({
    id: cat.id,
    label: `${cat.id} — ${String(cat.raw[labelCol] ?? cat.id).trim()}`,
    color: COLORS[i % COLORS.length],
  }))
}
