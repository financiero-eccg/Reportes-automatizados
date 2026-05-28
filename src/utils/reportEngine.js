/**
 * Motor de reportes financieros — sin hardcoding.
 * Toda detección de columnas se hace por contenido; toda clasificación
 * usa los datos reales que vienen del Drive y del schema del usuario.
 */

// ─── Helpers privados ─────────────────────────────────────────────────────

/**
 * Extrae el código limpio (solo dígitos) de una cuenta.
 * "101-01-000" → "1010100"
 */
function cleanCodigo(raw) {
  return String(raw ?? '').replace(/-/g, '').trim()
}

/**
 * Extrae primer dígito para categoría.
 */
function cat1(rawCodigo) {
  return cleanCodigo(rawCodigo).substring(0, 1)
}

/**
 * Extrae primeros 3 dígitos para clasificación.
 */
function clas3(rawCodigo) {
  return cleanCodigo(rawCodigo).substring(0, 3)
}

/**
 * Calcula el saldo correcto según la lógica de clasificación:
 * 1 = Activo      → Deudor - Acreedor
 * 2 = Pasivo      → Acreedor - Deudor
 * 3 = Capital     → Acreedor - Deudor
 * 4 = Ingresos    → Abonos - Cargos
 * default (5,6,7) → Cargos - Abonos
 */
function calcSaldo(row, codigoCol) {
  const codigo = String(row[codigoCol] ?? '').trim()
  const clasificacion = cat1(codigo)
  const keys = Object.keys(row)

  const findCol = (...terms) => keys.find(k =>
    terms.some(t => String(k).toLowerCase().replace(/\s/g, '').includes(t))
  )

  const deudorKey   = findCol('deudor', 'deud')
  const acreedorKey = findCol('acreedor', 'acreed')
  const cargoKey    = findCol('cargo')
  const abonoKey    = findCol('abono')

  const deudor   = parseFloat(String(row[deudorKey]   ?? '0').replace(/,/g, '')) || 0
  const acreedor = parseFloat(String(row[acreedorKey] ?? '0').replace(/,/g, '')) || 0
  const cargo    = parseFloat(String(row[cargoKey]    ?? '0').replace(/,/g, '')) || 0
  const abono    = parseFloat(String(row[abonoKey]    ?? '0').replace(/,/g, '')) || 0

  // Si hay columnas "saldo actual" las preferimos sobre "saldo inicial"
  const deudorActualKey   = findCol('actualdeud', 'actualdeu')
  const acreedorActualKey = findCol('actualacreed')
  const deudorActual   = parseFloat(String(row[deudorActualKey]   ?? row[deudorKey]   ?? '0').replace(/,/g, '')) || 0
  const acreedorActual = parseFloat(String(row[acreedorActualKey] ?? row[acreedorKey] ?? '0').replace(/,/g, '')) || 0

  switch (clasificacion) {
    case '1': return deudorActual - acreedorActual
    case '2': return acreedorActual - deudorActual
    case '3': return acreedorActual - deudorActual
    case '4': return abono - cargo
    default:  return cargo - abono  // 5, 6, 7, 8
  }
}

const MONTH_MAP = {
  ene:1, enero:1, feb:2, febrero:2, mar:3, marzo:3, abr:4, abril:4,
  may:5, mayo:5, jun:6, junio:6, jul:7, julio:7, ago:8, agosto:8,
  sep:9, septiembre:9, oct:10, octubre:10, nov:11, noviembre:11, dic:12, diciembre:12,
}

// ─── Detectores de columnas ────────────────────────────────────────────────

/**
 * Detecta la columna de código de cuenta.
 */
export function detectCodigoCol(balanza) {
  if (!balanza?.length) return null
  const keys = Object.keys(balanza[0])
  // Primero por nombre exacto
  const byName = keys.find(k => /^cuenta$/i.test(k.trim()))
  if (byName) return byName
  // Fallback: por contenido (NNN o NNN-NN-NNN)
  for (const key of keys) {
    const vals = balanza.slice(0, 10).map(r => String(r[key] ?? '').trim())
    const nonEmpty = vals.filter(v => v !== '')
    const count = vals.filter(v => /^\d{1,4}(-\d{2,4})*$/.test(v)).length
    if (nonEmpty.length && count >= nonEmpty.length * 0.6) return key
  }
  return keys[1] ?? keys[0] ?? null
}

/**
 * Detecta la columna de período o mes.
 */
export function detectPeriodColumn(balanza) {
  if (!balanza?.length) return null
  const keys = Object.keys(balanza[0])
  for (const key of keys) {
    const vals = balanza.slice(0, 15).map(r => String(r[key] ?? '').trim())
    const nonEmpty = vals.filter(v => v !== '')
    if (!nonEmpty.length) continue
    const hits = vals.filter(v =>
      /^\d{2}\/\d{2}\/\d{4}$/.test(v) ||  // 01/01/2026
      /^\d{4}-\d{2}$/.test(v) ||            // 2026-01
      /^\d{2}\/\d{4}$/.test(v) ||           // 01/2026
      /^(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)/i.test(v)
    ).length
    if (hits >= nonEmpty.length * 0.5) return key
  }
  return keys.find(k => /period|mes|fecha|month|año|year/i.test(k)) ?? null
}

// ─── Normalización de períodos ────────────────────────────────────────────

/**
 * Normaliza un valor de período a YYYY-MM.
 * Soporta: "01/01/2026", "2026-01", "01/2026", "2026/01", "Enero 2026".
 */
export function normalizePeriod(val) {
  const s = String(val ?? '').trim().toLowerCase()
  if (!s) return ''
  // dd/mm/yyyy → yyyy-mm
  const m1 = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (m1) return `${m1[3]}-${m1[2]}`
  // yyyy-mm
  if (/^\d{4}-\d{2}$/.test(s)) return s
  // mm/yyyy
  const m2 = s.match(/^(\d{2})\/(\d{4})$/)
  if (m2) return `${m2[2]}-${m2[1]}`
  // yyyy/mm
  const m3 = s.match(/^(\d{4})\/(\d{2})$/)
  if (m3) return `${m3[1]}-${m3[2]}`
  // nombre de mes
  for (const [name, num] of Object.entries(MONTH_MAP)) {
    if (s.startsWith(name)) {
      const year = s.match(/\d{4}/)?.[0] ?? new Date().getFullYear()
      return `${year}-${String(num).padStart(2, '0')}`
    }
  }
  return s
}

/**
 * Convierte un período normalizado (YYYY-MM) a etiqueta legible en español.
 */
export function periodLabel(normalized) {
  if (!normalized) return '—'
  const parts = String(normalized).split('-')
  const y = parts[0]
  const mIdx = parseInt(parts[1] ?? '0', 10)
  const months = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
  return `${months[mIdx] ?? parts[1]} ${y}`
}

// ─── Operaciones sobre balanza ─────────────────────────────────────────────

/**
 * Devuelve los valores únicos de la columna período, normalizados y ordenados.
 */
export function getUniquePeriods(balanza, periodCol) {
  if (!balanza?.length || !periodCol) return []
  const set = new Set()
  balanza.forEach(row => {
    const p = normalizePeriod(row[periodCol])
    if (p) set.add(p)
  })
  return [...set].sort()
}

/**
 * Filtra filas cuyo período esté en la lista activePeriods (normalizados).
 */
export function filterByPeriods(balanza, periodCol, activePeriods) {
  if (!balanza?.length || !periodCol || !activePeriods?.length) return balanza ?? []
  const set = new Set(activePeriods)
  return balanza.filter(row => set.has(normalizePeriod(row[periodCol])))
}

/**
 * Agrega saldo calculado por código de cuenta usando la lógica financiera
 * del primer dígito. Retorna un objeto plano { codigoLimpio: totalNumérico }.
 */
export function aggregateByCodigo(rows, codigoCol) {
  const map = {}
  const nombres = {} // codigoLimpio → nombre de cuenta

  // Detectar columna de nombre: primera col no numérica y no igual a codigoCol
  const keys = rows?.length ? Object.keys(rows[0]) : []
  const nombreCol = keys.find(k => {
    if (k === codigoCol) return false
    const sample = (rows ?? []).slice(0, 15).map(r => String(r[k] ?? '').trim())
    return sample.some(v => v.length > 3 && isNaN(v) && !/^\d/.test(v))
  })

  ;(rows ?? []).forEach(r => {
    const rawCod = String(r[codigoCol] ?? '').trim()
    if (!rawCod) return
    const cod = cleanCodigo(rawCod)
    if (!cod) return
    const saldo = calcSaldo(r, codigoCol)
    map[cod] = (map[cod] ?? 0) + saldo
    // Guardar el nombre de cuenta para la primera vez que aparece el código
    if (nombreCol && !nombres[cod]) {
      const nombre = String(r[nombreCol] ?? '').trim()
      if (nombre) nombres[cod] = nombre
    }
  })

  map.__nombres__ = nombres
  return map
}

// ─── Construcción del Estado de Resultados ────────────────────────────────

/**
 * Construye el array de bloques del ER respetando el signo por categoría.
 * saldoMap: objeto plano { codigoLimpio: total } de aggregateByCodigo.
 * driveData: objeto con balanza, clasEr, etc.
 */
export function buildEstadoResultados(saldoMap, schema, driveData, meta) {
  const clasErCodigoCol = meta?.columns?.clasEr?.codigoCol
  const clasErAllCols   = meta?.columns?.clasEr?.allCols ?? []
  const clasErNameCol   = _findNameCol(clasErAllCols, clasErCodigoCol)

  // Índice: 3 dígitos limpios → fila de clasEr
  const clasErIdx = {}
  ;(driveData?.clasEr ?? []).forEach(row => {
    const cod = clas3(String(row[clasErCodigoCol] ?? ''))
    if (cod) clasErIdx[cod] = row
  })

  const nombres = saldoMap.__nombres__ ?? {}

  const results = []
  let acumulado = null // null = primer bloque aún no procesado

  ;(schema?.er ?? []).forEach(bloque => {
    let bloqueTotal = 0
    const detalle = []

    ;(bloque.categories ?? []).forEach(cat => {
      const digitoCat = String(cat.id)
      const sign = cat.sign === '-' ? -1 : 1

      // Agrupar cuentas de esta categoría por clasificación (3 dígitos)
      const clasTotals = {}
      Object.entries(saldoMap).forEach(([cod, val]) => {
        if (cod === '__nombres__') return
        if (cat1(cod) !== digitoCat) return
        const c3 = clas3(cod)
        clasTotals[c3] = (clasTotals[c3] ?? 0) + val
      })

      Object.entries(clasTotals).forEach(([c3, val]) => {
        const valorConSigno = val * sign
        if (valorConSigno !== 0) {
          // Conceptos individuales (cuentas de la balanza) dentro de esta clasificación
          const conceptos = Object.entries(saldoMap)
            .filter(([cod]) => cod !== '__nombres__' && clas3(cod) === c3)
            .map(([cod, v]) => ({
              nombre: nombres[cod] || cod,
              valor:  v * sign,
            }))
            .filter(c => c.valor !== 0)

          detalle.push({
            clas3:  c3,
            nombre: _nombreDeClas(clasErIdx[c3], clasErNameCol, c3),
            valor:  valorConSigno,
            cat1:   digitoCat,
            sign:   cat.sign ?? '+',
            conceptos,
          })
        }
        bloqueTotal += valorConSigno
      })
    })

    detalle.sort((a, b) => a.clas3.localeCompare(b.clas3))

    const totalPositivo = detalle.filter(d => d.sign === '+').reduce((s, d) => s + d.valor, 0)
    const totalNegativo = detalle.filter(d => d.sign === '-').reduce((s, d) => s + Math.abs(d.valor), 0)

    acumulado = acumulado === null ? bloqueTotal : acumulado + bloqueTotal

    results.push({
      nombre:     bloque.name,
      resultado:  bloque.result,
      categorias: (bloque.categories ?? []).map(c => ({ id: String(c.id), sign: c.sign ?? '+' })),
      detalle,
      total:      bloqueTotal,
      totalPositivo,
      totalNegativo,
      acumulado,
    })
  })

  return results
}

// ─── Construcción del Balance General ─────────────────────────────────────

/**
 * Construye las tres secciones del Balance (activo, pasivo, capital).
 * saldoMap: objeto plano { codigoLimpio: total }.
 */
export function buildBalance(saldoMap, schema, driveData, meta) {
  const balanceSchema = schema?.balance ?? { activo: [], pasivo: [], capital: [] }
  const clasBalance = driveData?.clasBalance ?? []
  const clasBalCodigoCol = meta?.columns?.clasBalance?.codigoCol
  const clasBalAllCols = meta?.columns?.clasBalance?.allCols ?? []

  const clasBalNameCol = _findNameCol(clasBalAllCols, clasBalCodigoCol)

  const clasBalIdx = {}
  clasBalance.forEach(row => {
    const cod = clas3(String(row[clasBalCodigoCol] ?? ''))
    if (cod) clasBalIdx[cod] = row
  })

  const buildSection = (blocks) => {
    let sectionTotal = 0
    const bloques = (blocks ?? []).map(block => {
      const catIds = new Set((block.categories ?? []).map(c => String(c.id)))

      const matching = new Map()
      Object.entries(saldoMap).forEach(([codigo, valor]) => {
        if (catIds.has(cat1(codigo))) {
          const c3 = clas3(codigo)
          matching.set(c3, (matching.get(c3) ?? 0) + valor)
        }
      })

      const detalle = Array.from(matching.entries())
        .map(([c3, valor]) => ({
          clas3: c3,
          nombre: _nombreDeClas(clasBalIdx[c3], clasBalNameCol, c3),
          valor,
        }))
        .sort((a, b) => a.clas3.localeCompare(b.clas3))

      const total = detalle.reduce((s, d) => s + d.valor, 0)
      sectionTotal += total

      return {
        nombre: block.name,
        resultado: block.result,
        categorias: (block.categories ?? []).map(c => ({ id: String(c.id) })),
        detalle,
        total,
      }
    })
    return { bloques, total: sectionTotal }
  }

  return {
    activo:  buildSection(balanceSchema.activo),
    pasivo:  buildSection(balanceSchema.pasivo),
    capital: buildSection(balanceSchema.capital),
  }
}

// ─── Clasificación de bloques ER ──────────────────────────────────────────

export function classifyErBlocks(erResults, categoriaTable, meta) {
  return erResults.map((bloque, idx) => {
    const cats = bloque.categorias ?? []

    // La primera categoría del bloque define su naturaleza
    const primeraCat = cats[0]
    const primerSigno = primeraCat?.sign ?? '+'
    const esPositivo = primerSigno === '+'

    // Bloque 0 con + → ingreso
    if (idx === 0 && esPositivo) {
      return { ...bloque, esIngreso: true, esGasto: false, esFinanciero: false }
    }

    // Bloque N con + → financiero (ej: resultado financiero a favor)
    if (idx > 0 && esPositivo) {
      return { ...bloque, esIngreso: false, esGasto: false, esFinanciero: true }
    }

    // Signo negativo → gasto/costo
    return { ...bloque, esIngreso: false, esGasto: true, esFinanciero: false }
  })
}

// ─── Punto de equilibrio ──────────────────────────────────────────────────

export function calcPuntoEquilibrio(erBlocks) {
  let ingresos = 0, gastosOperativos = 0, resultadoFinanciero = 0
  erBlocks.forEach(b => {
    if (b.esIngreso)        ingresos += b.total
    else if (b.esFinanciero) resultadoFinanciero += b.total
    else if (b.esGasto)     gastosOperativos += Math.abs(b.total)
  })
  const pe = gastosOperativos + Math.abs(resultadoFinanciero)
  return { ingresos, gastosOperativos, resultadoFinanciero, pe }
}

// ─── Razones financieras ──────────────────────────────────────────────────

export function calcRazonesFinancieras(activo, pasivo, capital) {
  const findCirculante = (section) => {
    const bloque = section.bloques.find(b =>
      /circulante|corriente|corto/i.test(b.nombre) || /circulante|corriente/i.test(b.resultado)
    )
    return bloque?.total ?? section.total
  }

  const activoCirc   = findCirculante(activo)
  const pasivoCirc   = findCirculante(pasivo)
  const totalActivo  = activo.total
  const totalPasivo  = pasivo.total
  const totalCapital = capital.total

  return {
    liquidezCorriente: pasivoCirc   ? activoCirc / pasivoCirc : 0,
    pruebaAcida:       pasivoCirc   ? activoCirc / pasivoCirc : 0,
    capitalTrabajo:    activoCirc   - pasivoCirc,
    razonDeuda:        totalActivo  ? totalPasivo / totalActivo : 0,
    apalancamiento:    totalCapital ? totalPasivo / totalCapital : 0,
  }
}

// ─── Recomendaciones ──────────────────────────────────────────────────────

export function buildRecomendaciones(erBlocks, balance, pe, periodoLabel) {
  const rec = []
  const fmtMXN = n => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n)
  const ingresos = erBlocks.filter(b => b.esIngreso).reduce((s, b) => s + b.total, 0)
  const egresos  = erBlocks.filter(b => b.esGasto).reduce((s, b) => s + Math.abs(b.total), 0)
  const utilidad = erBlocks[erBlocks.length - 1]?.acumulado ?? 0
  const razones  = balance?.razones ?? {}
  const periodo  = periodoLabel ?? '—'

  // ── Prioridad 1 ──────────────────────────────────────────────────────────
  if (ingresos === 0)
    rec.push({
      prioridad: 1, tipo: 'URGENTE',
      titulo: 'Sin ingresos operativos en el período',
      desc: `En ${periodo} no se registraron ingresos operativos. Puede indicar desfase en captura, cierre de operaciones o período sin actividad comercial. Se recomienda verificar el registro de ventas y facturación del mes.`,
    })

  if (utilidad < 0)
    rec.push({
      prioridad: 1, tipo: 'URGENTE',
      titulo: 'Pérdida neta del período',
      desc: `En ${periodo} la pérdida neta fue de ${fmtMXN(Math.abs(utilidad))}. Los egresos superaron los ingresos en ${fmtMXN(Math.abs(utilidad - ingresos))}. Se requiere revisión inmediata de la estructura de costos e ingresos.`,
    })

  if (razones.liquidezCorriente > 0 && razones.liquidezCorriente < 1)
    rec.push({
      prioridad: 1, tipo: 'URGENTE',
      titulo: 'Riesgo de liquidez',
      desc: `En ${periodo} la liquidez corriente fue de ${razones.liquidezCorriente.toFixed(2)}, por debajo del mínimo recomendado de 1.0. La entidad podría no cubrir sus obligaciones de corto plazo. Se recomienda revisar el flujo de efectivo y negociar plazos con proveedores.`,
    })

  // ── Prioridad 2 ──────────────────────────────────────────────────────────
  if (razones.liquidezCorriente > 2)
    rec.push({
      prioridad: 2, tipo: 'ATENCIÓN',
      titulo: 'Exceso de liquidez',
      desc: `En ${periodo} la liquidez corriente fue de ${razones.liquidezCorriente.toFixed(2)}, superior al rango óptimo. Existe capital ocioso que podría generar rendimientos. Considerar inversiones de corto plazo o pago anticipado de pasivos.`,
    })

  if (razones.razonDeuda > 0.7)
    rec.push({
      prioridad: 2, tipo: 'ATENCIÓN',
      titulo: 'Alto nivel de endeudamiento',
      desc: `En ${periodo} la razón de deuda fue del ${(razones.razonDeuda * 100).toFixed(1)}%, superando el umbral del 70%. Se recomienda revisar la estructura de financiamiento y evaluar alternativas para reducir el apalancamiento.`,
    })

  if (ingresos > 0 && egresos > ingresos * 0.9 && utilidad >= 0)
    rec.push({
      prioridad: 2, tipo: 'ATENCIÓN',
      titulo: 'Margen operativo ajustado',
      desc: `En ${periodo} los egresos representaron el ${((egresos / ingresos) * 100).toFixed(1)}% de los ingresos, dejando un margen reducido. Se recomienda identificar oportunidades de optimización de costos.`,
    })

  // ── Prioridad 3 — observaciones positivas ────────────────────────────────
  if (utilidad > 0 && ingresos > 0)
    rec.push({
      prioridad: 3, tipo: 'INFO',
      titulo: 'Resultado positivo',
      desc: `En ${periodo} la entidad generó utilidad neta de ${fmtMXN(utilidad)}, con un margen del ${((utilidad / ingresos) * 100).toFixed(1)}%.`,
    })

  return rec
}

// ─── Razones Financieras configurables ───────────────────────────────────────

export function calcRazonesSchema(saldoMap, razonesSchema) {
  const results = []
  for (const razon of (razonesSchema ?? [])) {
    const { nombre, formula, formato, descripcion } = razon
    if (!formula?.length) continue
    let resultado = null
    let err = false
    for (let i = 0; i < formula.length; i++) {
      const op = formula[i]
      let val = 0
      Object.entries(saldoMap).forEach(([cod, saldo]) => {
        if (cod === '__nombres__') return
        if (op.tipo === 'categoria' && cat1(cod) === String(op.id)) val += saldo
        else if (op.tipo === 'clasificacion' && clas3(cod) === String(op.id)) val += saldo
      })
      if (i === 0) { resultado = val; continue }
      if (op.operador === '+') resultado += val
      else if (op.operador === '-') resultado -= val
      else if (op.operador === '*') resultado *= val
      else if (op.operador === '/') {
        if (val === 0) { err = true; break }
        resultado /= val
      }
    }
    if (!err && resultado !== null) {
      results.push({ nombre, resultado, formato: formato ?? 'numero', descripcion: descripcion ?? '' })
    }
  }
  return results
}

// ─── Helpers internos ─────────────────────────────────────────────────────

function _findNameCol(allCols, codigoCol) {
  return allCols.find(c => {
    const cl = String(c).toLowerCase()
    return cl !== String(codigoCol).toLowerCase() &&
      (cl.includes('nombre') || cl.includes('desc') || cl.includes('concepto') || cl.includes('categ'))
  }) ?? allCols.find(c => c !== codigoCol) ?? null
}

function _nombreDeClas(row, nameCol, fallback) {
  if (!row || !nameCol) return fallback
  return String(row[nameCol] ?? fallback).trim() || fallback
}
