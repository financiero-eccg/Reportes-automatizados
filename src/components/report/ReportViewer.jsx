import { useState, useMemo, useRef, useEffect, Fragment } from 'react'
import { ArrowLeft, Download, ChevronDown, ChevronRight, Zap } from 'lucide-react'
import {
  LineChart, Line,
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, ReferenceLine,
} from 'recharts'
import { useClientStore } from '../../store/clientStore'
import {
  detectPeriodColumn, detectCodigoCol,
  getUniquePeriods, filterByPeriods, aggregateByCodigo,
  buildEstadoResultados, buildBalance, calcPuntoEquilibrio,
  buildRecomendaciones, periodLabel, classifyErBlocks,
  calcRazonesSchema
} from '../../utils/reportEngine'

const fmt = (n) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n ?? 0)
const pct = (n) => `${(n ?? 0).toFixed(1)}%`
const clr = (n) => n >= 0 ? 'text-emerald-400' : 'text-red-400'

// ── Resumen Ejecutivo ─────────────────────────────────────────────────────
function TabResumen({ er, balance, pe, periodoLabel, historicalData, razonesCalculadas }) {
  const ingresos = er.filter(b => b.esIngreso).reduce((s, b) => s + b.totalPositivo, 0)
  const egresos = er.filter(b => b.esIngreso).reduce((s, b) => s + b.totalNegativo, 0)
    + er.filter(b => b.esGasto).reduce((s, b) => s + Math.abs(b.total), 0)
  const utilidad = er[er.length - 1]?.acumulado ?? 0
  const margenNeto = ingresos ? (utilidad / ingresos) * 100 : 0

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null
    return (
      <div className="bg-navy-900 text-white text-xs font-sans rounded-lg px-3 py-2 shadow-lg min-w-[140px]">
        <p className="font-semibold mb-1.5 text-blue-200">{label}</p>
        {payload.map(p => (
          <p key={p.name} style={{ color: p.color }} className="mb-0.5">
            {p.name}: {fmt(p.value)}
          </p>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-navy-900">Diagnóstico Ejecutivo</h2>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Ingresos Totales', value: fmt(ingresos), color: 'text-white', sub: periodoLabel },
          { label: 'Egresos Totales', value: fmt(egresos), color: 'text-red-400' },
          { label: 'Utilidad Neta', value: fmt(utilidad), color: clr(utilidad) },
          { label: 'Margen Neto', value: pct(margenNeto), color: clr(margenNeto) },
        ].map(k => (
          <div key={k.label} className="bg-navy-900 rounded-xl p-4">
            <span className="text-xs text-blue-300 font-sans uppercase tracking-widest block mb-1">{k.label}</span>
            <span className={`text-xl font-display font-bold ${k.color}`}>{k.value}</span>
            {k.sub && <span className="text-xs text-blue-300 font-sans block mt-1">{k.sub}</span>}
          </div>
        ))}
      </div>

      {/* Tendencia mensual — todos los periodos */}
      {historicalData.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-1 font-sans">Tendencia Mensual</p>
          <p className="text-xs text-gray-300 font-sans mb-4">Todos los períodos disponibles — vista acumulativa</p>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={historicalData} margin={{ top: 10, right: 20, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="mes" tick={{ fontSize: 10, fill: '#9ca3af', fontFamily: 'DM Sans, sans-serif' }} />
              <YAxis
                tickFormatter={v => `$${(Math.abs(v) / 1000).toFixed(0)}k`}
                tick={{ fontSize: 10, fill: '#9ca3af', fontFamily: 'DM Sans, sans-serif' }}
                width={60}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12, fontFamily: 'DM Sans, sans-serif' }} />
              <ReferenceLine y={0} stroke="#e5e7eb" strokeWidth={1} />
              <Line type="monotone" dataKey="Ingresos" stroke="#3b82f6" strokeWidth={2.5} dot={{ r: 4, fill: '#3b82f6' }} activeDot={{ r: 6 }} />
              <Line type="monotone" dataKey="Egresos" stroke="#f87171" strokeWidth={2.5} dot={{ r: 4, fill: '#f87171' }} activeDot={{ r: 6 }} />
              <Line type="monotone" dataKey="Utilidad" stroke="#34d399" strokeWidth={2.5} dot={{ r: 4, fill: '#34d399' }} activeDot={{ r: 6 }} strokeDasharray="5 3" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="border border-red-200 bg-red-50 rounded-xl p-5">
        <p className="text-xs font-semibold text-red-500 tracking-widest uppercase mb-2">Hallazgo Central</p>
        <p className="text-sm text-gray-700 font-sans leading-relaxed">
          Durante {periodoLabel}, la entidad registró {ingresos > 0 ? `ingresos por ${fmt(ingresos)}` : 'sin ingresos operativos'} y egresos operativos por {fmt(egresos)}.
          {utilidad < 0 ? ` Resultado: pérdida neta de ${fmt(Math.abs(utilidad))}.` : ` Resultado: utilidad neta de ${fmt(utilidad)}.`}
          {' '}Punto de equilibrio mínimo: {fmt(pe.pe)}.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border border-green-200 bg-green-50 rounded-xl p-4">
          <p className="text-xs font-semibold text-green-600 tracking-widest uppercase mb-3">✓ Fortalezas</p>
          {balance?.razones?.capitalTrabajo > 0 && <p className="text-sm text-gray-700 font-sans">✓ Capital de trabajo positivo: {fmt(balance.razones.capitalTrabajo)}</p>}
          {balance?.capital?.total > 0 && <p className="text-sm text-gray-700 font-sans mt-1">✓ Capital contable positivo: {fmt(balance.capital.total)}</p>}
          {ingresos > 0 && <p className="text-sm text-gray-700 font-sans mt-1">✓ Ingresos operativos presentes: {fmt(ingresos)}</p>}
          {balance?.razones?.liquidezCorriente >= 1 && <p className="text-sm text-gray-700 font-sans mt-1">✓ Liquidez corriente adecuada: {balance.razones.liquidezCorriente.toFixed(2)}</p>}
          {!balance?.razones?.capitalTrabajo && !balance?.capital?.total && ingresos === 0 && !balance?.razones?.liquidezCorriente && (
            <p className="text-sm text-gray-400 font-sans italic">Sin fortalezas detectadas en el período</p>
          )}
        </div>
        <div className="border border-red-200 bg-red-50 rounded-xl p-4">
          <p className="text-xs font-semibold text-red-500 tracking-widest uppercase mb-3">✗ Vulnerabilidades</p>
          {ingresos === 0 && <p className="text-sm text-gray-700 font-sans">✗ Sin ingresos operativos en el período</p>}
          {utilidad < 0 && <p className="text-sm text-gray-700 font-sans mt-1">✗ Egresos superan ingresos en {fmt(Math.abs(utilidad))}</p>}
          {balance?.razones?.liquidezCorriente > 0 && balance.razones.liquidezCorriente < 1 && <p className="text-sm text-gray-700 font-sans mt-1">✗ Liquidez corriente menor a 1</p>}
          {balance?.razones?.razonDeuda > 0.7 && <p className="text-sm text-gray-700 font-sans mt-1">✗ Alto endeudamiento: {pct(balance.razones.razonDeuda * 100)}</p>}
          {ingresos > 0 && utilidad >= 0 && balance?.razones?.liquidezCorriente >= 1 && (
            <p className="text-sm text-gray-400 font-sans italic">Sin vulnerabilidades críticas detectadas</p>
          )}
        </div>
      </div>

      {balance && (
        <div className="bg-navy-900 rounded-xl p-5">
          <p className="text-xs text-blue-300 font-sans uppercase tracking-widest mb-3">Posición Financiera al Cierre</p>
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div><span className="text-xs text-blue-300 font-sans block">Total Activo</span><span className="text-lg font-display font-bold text-white">{fmt(balance.activo.total)}</span></div>
            <div><span className="text-xs text-blue-300 font-sans block">Total Pasivo</span><span className="text-lg font-display font-bold text-white">{fmt(balance.pasivo.total)}</span></div>
            <div><span className="text-xs text-blue-300 font-sans block">Capital Contable</span><span className="text-lg font-display font-bold text-white">{fmt(balance.capital.total)}</span></div>
          </div>
          {razonesCalculadas?.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-3 pt-3 border-t border-navy-700">
              {razonesCalculadas.map(r => (
                <div key={r.nombre} className="bg-navy-800 rounded-lg p-3">
                  <span className="text-xs text-blue-300 font-sans uppercase tracking-wider block mb-1">{r.nombre}</span>
                  <span className="text-base font-display font-bold text-white">
                    {r.formato === 'moneda' ? fmt(r.resultado) : r.formato === 'porcentaje' ? pct(r.resultado) : r.resultado?.toFixed(2)}
                  </span>
                  {r.descripcion && <span className="text-xs text-blue-400 font-sans block mt-0.5">{r.descripcion}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="bg-navy-900 rounded-xl p-5">
        <p className="text-xs text-blue-300 font-sans uppercase tracking-widest mb-2">Conclusión Ejecutiva</p>
        <p className="text-sm text-blue-100 font-sans leading-relaxed">
          En {periodoLabel}, la entidad registró ingresos por {fmt(ingresos)} y egresos por {fmt(egresos)},
          resultando en una {utilidad >= 0 ? 'utilidad' : 'pérdida'} neta de {fmt(Math.abs(utilidad))} con un margen del {pct(margenNeto)}.
          {utilidad < 0 ? ' El período presenta pérdida neta, lo que requiere atención prioritaria.' : ' El período presenta resultados positivos.'}
        </p>
      </div>
    </div>
  )
}

// ── Ingresos y Gastos ─────────────────────────────────────────────────────
const PIE_COLORS = ['#3b82f6', '#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#0ea5e9', '#ef4444']

// ── Gastos ────────────────────────────────────────────────────────────────
function TabGastos({ er, periodoLabel }) {
  const [expandedRow, setExpandedRow] = useState(null)

  const gastosBlocks = er.filter(b => b.esGasto)
  const totalGastos = gastosBlocks.reduce((s, b) => s + Math.abs(b.total), 0)
  const utilidad = er[er.length - 1]?.acumulado ?? 0

  // Tarjeta 2: clasificación con mayor monto dentro de los gastos
  const todasClasificaciones = gastosBlocks.flatMap(b => b.detalle)
  const clasificacionMayor = todasClasificaciones.length > 0
    ? todasClasificaciones.reduce((a, b) => Math.abs(b.valor) > Math.abs(a.valor) ? b : a)
    : null

  // Pastel general — muestra clasificaciones (3 dígitos), no categorías de bloque
  const pieGeneral = todasClasificaciones
    .filter(d => Math.abs(d.valor) > 0)
    .map((d, i) => ({
      name: d.nombre?.trim() || d.clas3,
      monto: Math.abs(d.valor),
      color: PIE_COLORS[i % PIE_COLORS.length],
    }))

  // Pastel de la clasificación expandida — busca la clas activa en cualquier bloque
  const expandedClas = expandedRow
    ? gastosBlocks.flatMap((b, i) =>
        b.detalle
          .filter(d => `${b.nombre}-${d.clas3}` === expandedRow)
          .map(d => ({
            clasificacion: d,
            bloqueColor: PIE_COLORS[i % PIE_COLORS.length],
            bloqueNombre: b.nombre,
          }))
      )[0]
    : null

  const pieExpandida = expandedClas
    ? (expandedClas.clasificacion.conceptos ?? [])
        .filter(c => c.valor !== 0)
        .map((c, i) => ({
          name: c.nombre,
          monto: Math.abs(c.valor),
          color: PIE_COLORS[i % PIE_COLORS.length],
        }))
    : null

  const pieActivo = (pieExpandida ?? pieGeneral).filter(d => d.monto > 0)
  const pieTitulo = expandedClas
    ? `Composición: ${expandedClas.clasificacion.nombre}`
    : 'Composición general'

  // KPIs dinámicos — sin hardcoding
  const totalIngresos = er.filter(b => b.esIngreso).reduce((s, b) => s + b.totalPositivo, 0)
  const gastosFinancieros = er.filter(b => b.esFinanciero)
  const totalFinanciero = gastosFinancieros.reduce((s, b) => s + b.total, 0)
  const nombreFinanciero = gastosFinancieros.length > 0
    ? gastosFinancieros.map(b => b.nombre).join(' + ')
    : 'Resultado Financiero'

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-navy-900">Análisis de Gastos</h2>

      {/* Tarjetas KPI — siempre 3, dinámicas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">

        {/* Tarjeta 1: Total egresos vs ingresos */}
        <div className="bg-navy-900 rounded-xl p-4 border-l-4 border-red-400">
          <span className="text-xs text-blue-300 font-sans uppercase tracking-widest block mb-1">Total Egresos</span>
          <span className="text-2xl font-display font-bold text-red-400">{fmt(totalGastos)}</span>
          <span className="text-xs font-sans block mt-1" style={{ color: totalGastos > totalIngresos ? '#f87171' : '#34d399' }}>
            {totalIngresos > 0
              ? `${pct((totalGastos / totalIngresos) * 100)} de los ingresos`
              : 'Sin ingresos en el período'}
          </span>
        </div>

        {/* Tarjeta 2: clasificación con mayor monto */}
        <div className="bg-navy-900 rounded-xl p-4 border-l-4 border-blue-400">
          <span className="text-xs text-blue-300 font-sans uppercase tracking-widest block mb-1">
            {clasificacionMayor?.nombre?.trim() || clasificacionMayor?.clas3 || '—'}
          </span>
          <span className="text-xl font-display font-bold text-white">
            {clasificacionMayor ? fmt(Math.abs(clasificacionMayor.valor)) : fmt(0)}
          </span>
          <span className="text-xs text-blue-300 font-sans block mt-1">
            {clasificacionMayor && totalGastos
              ? `${pct((Math.abs(clasificacionMayor.valor) / totalGastos) * 100)} del total de egresos`
              : '—'}
          </span>
        </div>

        {/* Tarjeta 3: Resultado financiero */}
        <div className="bg-navy-900 rounded-xl p-4 border-l-4 border-purple-400">
          <span className="text-xs text-blue-300 font-sans uppercase tracking-widest block mb-1">
            {nombreFinanciero}
          </span>
          <span className={`text-xl font-display font-bold ${clr(totalFinanciero)}`}>
            {fmt(totalFinanciero)}
          </span>
          <span className="text-xs text-blue-300 font-sans block mt-1">
            {gastosFinancieros.length > 0
              ? totalFinanciero >= 0 ? 'Resultado financiero positivo' : 'Resultado financiero negativo'
              : 'Sin resultado financiero en el período'}
          </span>
        </div>

      </div>

      {/* Pastel + Tabla */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">

        {/* Pastel — cambia según la clasificación expandida */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 sticky top-4">
          <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-1 font-sans">
            {pieTitulo}
          </p>
          {expandedClas && (
            <p className="text-xs text-gray-300 font-sans mb-3">
              ← Cierra la categoría para ver composición general
            </p>
          )}
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={pieActivo}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={85}
                dataKey="monto"
                nameKey="name"
                paddingAngle={3}
                label={({ name, percent }) =>
                  percent > 0.05 ? `${(percent * 100).toFixed(0)}%` : ''
                }
                labelLine={false}
              >
                {pieActivo.map((entry, i) => (
                  <Cell key={`cell-${i}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip formatter={(value, name) => [fmt(value), name]} />
              <Legend
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: '11px' }}
                formatter={(value, entry) => entry.payload.name}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Tabla desglose */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm font-sans">
            <thead>
              <tr className="bg-navy-900 text-white">
                <th className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-widest">Categoría</th>
                <th className="px-4 py-3 text-right font-semibold text-xs uppercase tracking-widest">Monto</th>
                <th className="px-4 py-3 text-right font-semibold text-xs uppercase tracking-widest">%</th>
                <th className="px-4 py-3 text-right font-semibold text-xs uppercase tracking-widest w-24">Barra</th>
              </tr>
            </thead>
            <tbody>
              {gastosBlocks.map((bloque, i) => {
                const color = PIE_COLORS[i % PIE_COLORS.length]
                const abs = Math.abs(bloque.total)

                return bloque.detalle.map(clas => {
                  const clasKey = `${bloque.nombre}-${clas.clas3}`
                  const isExpanded = expandedRow === clasKey

                  return (
                    <Fragment key={clasKey}>
                      {/* Fila clasificación */}
                      <tr
                        onClick={() => setExpandedRow(isExpanded ? null : clasKey)}
                        className="border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors"
                      >
                        <td className="px-4 py-2.5 font-medium text-navy-900 font-sans">
                          <div className="flex items-center gap-2">
                            {isExpanded
                              ? <ChevronDown size={13} className="text-gray-400 flex-shrink-0" />
                              : <ChevronRight size={13} className="text-gray-400 flex-shrink-0" />
                            }
                            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
                            {clas.nombre}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold font-sans" style={{ color }}>
                          {fmt(Math.abs(clas.valor))}
                        </td>
                        <td className="px-4 py-2.5 text-right text-gray-500 text-xs font-sans">
                          {abs ? pct((Math.abs(clas.valor) / abs) * 100) : '—'}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="bg-gray-100 rounded-full h-2">
                            <div className="h-2 rounded-full" style={{
                              width: abs ? `${(Math.abs(clas.valor) / abs) * 100}%` : '0%',
                              backgroundColor: color,
                            }} />
                          </div>
                        </td>
                      </tr>

                      {/* Conceptos expandidos */}
                      {isExpanded && (clas.conceptos ?? []).filter(c => c.valor !== 0).map((concepto, ci) => (
                        <tr key={`${clasKey}-${ci}`} className="border-b border-gray-50 bg-blue-50">
                          <td className="pl-12 pr-4 py-1.5 font-sans">
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full flex-shrink-0"
                                style={{ backgroundColor: PIE_COLORS[ci % PIE_COLORS.length] }} />
                              <span className="text-gray-600 text-xs">{concepto.nombre}</span>
                            </div>
                          </td>
                          <td className="px-4 py-1.5 text-right text-gray-600 text-xs font-sans">
                            {fmt(Math.abs(concepto.valor))}
                          </td>
                          <td className="px-4 py-1.5 text-right text-gray-400 text-xs font-sans">
                            {clas.valor ? pct((Math.abs(concepto.valor) / Math.abs(clas.valor)) * 100) : '—'}
                          </td>
                          <td className="px-4 py-1.5">
                            <div className="bg-gray-200 rounded-full h-1.5">
                              <div className="h-1.5 rounded-full" style={{
                                width: clas.valor ? `${(Math.abs(concepto.valor) / Math.abs(clas.valor)) * 100}%` : '0%',
                                backgroundColor: PIE_COLORS[ci % PIE_COLORS.length],
                              }} />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </Fragment>
                  )
                })
              })}

              <tr className="bg-navy-900">
                <td className="px-4 py-3 text-white font-bold text-sm">= Total Gastos</td>
                <td className="px-4 py-3 text-right text-white font-bold text-sm">{fmt(totalGastos)}</td>
                <td className="px-4 py-3 text-right text-white text-sm">100%</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Conclusión */}
      <div className="bg-navy-900 rounded-xl p-5">
        <p className="text-xs text-blue-300 font-sans uppercase tracking-widest mb-2">Conclusión</p>
        <p className="text-sm text-blue-100 font-sans leading-relaxed">
          En {periodoLabel}, los gastos totales fueron {fmt(totalGastos)}.
          {gastosBlocks.length > 0 && (() => {
            const mayor = gastosBlocks.reduce((a, b) => Math.abs(b.total) > Math.abs(a.total) ? b : a)
            return ` El rubro de mayor peso es ${mayor.nombre} con ${fmt(Math.abs(mayor.total))} (${pct((Math.abs(mayor.total) / totalGastos) * 100)} del total).`
          })()}
          {utilidad < 0
            ? ` Los gastos superan los ingresos en ${fmt(Math.abs(utilidad))}.`
            : ` La operación genera utilidad de ${fmt(utilidad)}.`}
        </p>
      </div>
    </div>
  )
}

// ── Estado de Resultados ──────────────────────────────────────────────────
function TabEstadoResultados({ er, periodoLabel }) {
  const [expandedRow, setExpandedRow] = useState(null)
  const ingresos = er.filter(b => b.esIngreso).reduce((s, b) => s + b.totalPositivo, 0)

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-navy-900">Estado de Resultados</h2>
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm font-sans">
          <thead>
            <tr className="bg-navy-900 text-white">
              <th className="px-4 py-3 text-left font-semibold">Concepto</th>
              <th className="px-4 py-3 text-right font-semibold">Monto</th>
              <th className="px-4 py-3 text-right font-semibold">Acumulado</th>
              <th className="px-4 py-3 text-right font-semibold">% Margen</th>
            </tr>
          </thead>
          <tbody>
            {er.map((bloque, i) => (
              <Fragment key={`bloque-${i}`}>
                {bloque.detalle.map(clas => {
                  const clasKey = `${i}-${clas.clas3}`
                  const isExpanded = expandedRow === clasKey
                  const tieneConceptos = (clas.conceptos ?? []).filter(c => c.valor !== 0).length > 0

                  return (
                    <Fragment key={clasKey}>
                      {/* Fila clasificación — expandible si tiene conceptos */}
                      <tr
                        onClick={() => tieneConceptos && setExpandedRow(isExpanded ? null : clasKey)}
                        className={`border-b border-gray-50 transition-colors ${tieneConceptos ? 'cursor-pointer hover:bg-gray-50' : ''}`}
                      >
                        <td className="px-4 py-2 text-gray-500">
                          <div className="flex items-center gap-2">
                            {tieneConceptos
                              ? isExpanded
                                ? <ChevronDown size={13} className="text-gray-400 flex-shrink-0" />
                                : <ChevronRight size={13} className="text-gray-400 flex-shrink-0" />
                              : <span className="w-[13px]" />
                            }
                            <span>{clas.nombre} ({clas.clas3})</span>
                          </div>
                        </td>
                        <td className={`px-4 py-2 text-right ${clr(clas.valor)}`}>
                          {fmt(clas.valor)}
                        </td>
                        <td />
                        <td />
                      </tr>

                      {/* Conceptos expandidos */}
                      {isExpanded && (clas.conceptos ?? []).filter(c => c.valor !== 0).map((concepto, ci) => (
                        <tr key={`${clasKey}-${ci}`} className="border-b border-gray-50 bg-blue-50">
                          <td className="pl-12 pr-4 py-1.5 font-sans">
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full flex-shrink-0"
                                style={{ backgroundColor: PIE_COLORS[ci % PIE_COLORS.length] }} />
                              <span className="text-gray-600 text-xs">{concepto.nombre}</span>
                            </div>
                          </td>
                          <td className={`px-4 py-1.5 text-right text-xs font-sans ${clr(concepto.valor)}`}>
                            {fmt(concepto.valor)}
                          </td>
                          <td />
                          <td />
                        </tr>
                      ))}
                    </Fragment>
                  )
                })}

                {/* Fila resultado del bloque */}
                <tr className="bg-navy-900 border-b border-navy-700">
                  <td className="px-4 py-2.5 text-white font-semibold">
                    = {bloque.resultado || bloque.nombre}
                  </td>
                  <td className={`px-4 py-2.5 text-right font-bold ${clr(bloque.acumulado)}`}>
                    {fmt(bloque.acumulado)}
                  </td>
                  <td className={`px-4 py-2.5 text-right font-bold text-lg ${clr(bloque.acumulado)}`}>
                    {fmt(bloque.acumulado)}
                  </td>
                  <td className={`px-4 py-2.5 text-right font-bold text-sm ${clr(bloque.acumulado)}`}>
                    {ingresos === 0 ? '—' : `${((bloque.acumulado / ingresos) * 100).toFixed(1)}%`}
                  </td>
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* Conclusión */}
      <div className="bg-navy-900 rounded-xl p-5">
        <p className="text-xs text-blue-300 font-sans uppercase tracking-widest mb-2">Conclusión — Estado de Resultados</p>
        <p className="text-sm text-blue-100 font-sans leading-relaxed">
          {(() => {
            const utilidad = er[er.length - 1]?.acumulado ?? 0
            const ingresos = er.filter(b => b.esIngreso).reduce((s, b) => s + b.totalPositivo, 0)
            const gastos = er.filter(b => b.esGasto).reduce((s, b) => s + Math.abs(b.total), 0)
            const margen = ingresos ? ((utilidad / ingresos) * 100).toFixed(1) : null
            return `En ${periodoLabel}, la entidad reportó ${ingresos > 0 ? `ingresos por ${fmt(ingresos)} y gastos por ${fmt(gastos)}` : `gastos por ${fmt(gastos)} sin ingresos registrados`}. ${utilidad >= 0 ? `Utilidad neta de ${fmt(utilidad)}${margen ? ` (margen ${margen}%)` : ''}.` : `Pérdida neta de ${fmt(Math.abs(utilidad))}${margen ? ` (margen negativo)` : ''}. Se recomienda revisar la estructura de costos.`}`
          })()}
        </p>
      </div>
    </div>
  )
}

// ── Balance General ───────────────────────────────────────────────────────
function TabBalance({ balance, razonesCalculadas }) {
  const { activo, pasivo, capital } = balance

  const RazonCard = ({ label, value, sub, bad }) => (
    <div className={`bg-navy-900 rounded-xl p-4 border ${bad ? 'border-red-500' : 'border-navy-700'}`}>
      <span className="text-xs text-blue-300 font-sans uppercase tracking-widest block mb-1">{label}</span>
      <span className={`text-xl font-display font-bold ${bad ? 'text-red-400' : 'text-white'}`}>{value}</span>
      {sub && <span className="text-xs text-blue-300 font-sans block mt-1">{sub}</span>}
    </div>
  )

  const Section = ({ title, data }) => (
    <div>
      <div className="bg-navy-900 text-white px-4 py-2 font-semibold text-sm">{title}</div>
      <table className="w-full text-sm font-sans">
        <tbody>
          {data.bloques.map(b =>
            b.detalle
              .filter(d => d.valor !== 0)
              .map(d => (
                <tr key={d.clas3} className="border-b border-gray-100">
                  <td className="px-4 py-2 text-gray-600">{d.nombre}</td>
                  <td className="px-4 py-2 text-right text-gray-700">{fmt(d.valor)}</td>
                </tr>
              ))
          )}
          <tr className="bg-navy-900">
            <td className="px-4 py-2.5 text-white font-bold">TOTAL {title.toUpperCase()}</td>
            <td className="px-4 py-2.5 text-right text-white font-bold">{fmt(data.total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  )

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-navy-900">Balance General</h2>

      <div>
        <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-3 font-sans">Razones Financieras</p>
        {!razonesCalculadas?.length ? (
          <div className="border border-dashed border-gray-200 rounded-xl p-6 text-center">
            <p className="text-sm text-gray-400 font-sans">Configura las razones en el Schema</p>
            <p className="text-xs text-gray-300 font-sans mt-1">Ve a Configurar Schema → Razones Financieras</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {razonesCalculadas.map(r => (
              <RazonCard
                key={r.nombre}
                label={r.nombre}
                value={r.formato === 'moneda' ? fmt(r.resultado) : r.formato === 'porcentaje' ? pct(r.resultado) : r.resultado?.toFixed(2)}
                sub={r.descripcion || undefined}
              />
            ))}
          </div>
        )}
      </div>

      {/* Balance — dos columnas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <Section title="Activo" data={activo} />
        </div>
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <Section title="Pasivo" data={pasivo} />
          <Section title="Capital" data={capital} />

          {/* Total Pasivo + Capital — suma dinámica */}
          <table className="w-full text-sm font-sans">
            <tbody>
              <tr className="bg-blue-700">
                <td className="px-4 py-3 text-white font-bold text-sm uppercase tracking-wide">
                  Total{pasivo.bloques.length > 0 ? ' Pasivo' : ''}{pasivo.bloques.length > 0 && capital.bloques.length > 0 ? ' +' : ''}{capital.bloques.length > 0 ? ' Capital' : ''}
                </td>
                <td className="px-4 py-3 text-right text-white font-bold text-sm">
                  {fmt(pasivo.total + capital.total)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-navy-900 rounded-xl p-5">
        <p className="text-xs text-blue-300 font-sans uppercase tracking-widest mb-2">Conclusión — Balance General</p>
        <p className="text-sm text-blue-100 font-sans leading-relaxed">
          Total activo: {fmt(activo.total)}. Total pasivo: {fmt(pasivo.total)}. Capital contable: {fmt(capital.total)}.
          {!razonesCalculadas?.length && ' Configura las razones financieras en el Schema para obtener indicadores.'}
        </p>
      </div>
    </div>
  )
}

// ── Flujo de Efectivo ─────────────────────────────────────────────────────
function TabFlujo({ er, balance }) {
  // Usa clasificación dinámica, sin hardcoding de IDs
  const entradas = er.filter(b => b.esIngreso || b.esFinanciero).reduce((s, b) => s + b.total, 0)
  const salidas = er.filter(b => b.esGasto).reduce((s, b) => s + Math.abs(b.total), 0)
  const flujoNeto = entradas - salidas

  // Detectar saldo de bancos dinámicamente buscando en el nombre
  const saldoBancos = balance?.activo?.bloques
    ?.flatMap(b => b.detalle)
    ?.find(d => /banco|bank|efectivo|caja/i.test(d.nombre))?.valor ?? 0

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-navy-900">Flujo de Efectivo</h2>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Entradas', value: fmt(entradas), color: 'text-emerald-400' },
          { label: 'Salidas', value: fmt(salidas), color: 'text-red-400' },
          { label: 'Flujo Neto', value: fmt(flujoNeto), color: clr(flujoNeto) },
          { label: 'Saldo Bancos', value: fmt(saldoBancos), color: 'text-white' },
        ].map(k => (
          <div key={k.label} className="bg-navy-900 rounded-xl p-4">
            <span className="text-xs text-blue-300 font-sans uppercase block mb-1">{k.label}</span>
            <span className={`text-xl font-display font-bold ${k.color}`}>{k.value}</span>
          </div>
        ))}
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="bg-navy-900 text-white px-4 py-3 text-xs font-semibold uppercase tracking-widest">
          Cascada: De Utilidad a Flujo Operativo
        </div>
        <div className="divide-y divide-gray-100">
          {er.map(b => (
            <div key={b.nombre} className="flex justify-between px-4 py-2.5 text-sm font-sans">
              <span className="text-gray-600">{b.resultado || b.nombre}</span>
              <span className={`font-semibold ${clr(b.total)}`}>{fmt(b.total)}</span>
            </div>
          ))}
          <div className="flex justify-between px-4 py-3 bg-navy-900">
            <span className="text-white font-bold text-sm">= Flujo Operativo Neto</span>
            <span className={`font-bold text-sm ${clr(flujoNeto)}`}>{fmt(flujoNeto)}</span>
          </div>
        </div>
      </div>

      <div className="bg-navy-900 rounded-xl p-5">
        <p className="text-xs text-blue-300 font-sans uppercase tracking-widest mb-2">Conclusión — Flujo de Efectivo</p>
        <p className="text-sm text-blue-100 font-sans leading-relaxed">
          {flujoNeto >= 0
            ? `El período generó flujo operativo positivo de ${fmt(flujoNeto)}, indicando capacidad de autofinanciamiento.${saldoBancos > 0 ? ` Saldo en bancos: ${fmt(saldoBancos)}.` : ''}`
            : `El flujo operativo es negativo (${fmt(flujoNeto)}), lo que implica que los egresos superan las entradas de efectivo. ${saldoBancos > 0 ? `El saldo bancario disponible de ${fmt(saldoBancos)} puede cubrir el déficit temporalmente.` : 'Se recomienda revisar la programación de pagos y gestionar el ciclo de cobranza.'}`
          }
        </p>
      </div>
    </div>
  )
}

// ── Punto de Equilibrio ───────────────────────────────────────────────────
function TabPE({ pe, periodoLabel }) {
  const { gastosOperativos, resultadoFinanciero, pe: puntoEq, ingresos } = pe
  const totalCostos = puntoEq

  // Construir datos del gráfico: simula ingresos desde 0 hasta 1.5× el máximo entre PE e ingresos reales
  const maxX = Math.max(puntoEq * 1.5, ingresos * 1.2, 1000)
  const steps = 6
  const chartData = Array.from({ length: steps + 1 }, (_, i) => {
    const x = (maxX / steps) * i
    return {
      name: `$${(x / 1000).toFixed(0)}k`,
      ingresos: x,
      costos: totalCostos,
    }
  })

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null
    return (
      <div className="bg-navy-900 text-white text-xs font-sans rounded-lg px-3 py-2 shadow-lg">
        <p className="font-semibold mb-1">Ingresos: {label}</p>
        {payload.map(p => (
          <p key={p.name} style={{ color: p.color }}>{p.name}: {fmt(p.value)}</p>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-navy-900">Punto de Equilibrio</h2>

      <div className="border border-yellow-200 bg-yellow-50 rounded-xl p-6">
        <p className="text-xs font-semibold text-yellow-600 tracking-widest uppercase mb-2">
          Punto de Equilibrio Operativo{ingresos === 0 ? ' — Período sin ingresos registrados' : ''}
        </p>
        <p className="text-sm text-gray-600 font-sans mb-4">Mínimo a generar para cubrir operación</p>
        <p className="text-4xl font-display font-bold text-navy-900">{fmt(puntoEq)}</p>

        <div className="flex items-center gap-3 mt-6 flex-wrap">
          <div className="bg-red-100 border border-red-200 rounded-lg px-4 py-2 text-center">
            <span className="text-xs text-red-500 font-sans uppercase block">Gastos Operativos</span>
            <span className="font-display font-bold text-red-600">{fmt(gastosOperativos)}</span>
          </div>
          <span className="text-gray-400 font-bold">+</span>
          <div className="bg-yellow-100 border border-yellow-200 rounded-lg px-4 py-2 text-center">
            <span className="text-xs text-yellow-600 font-sans uppercase block">Resultado Financiero Neto</span>
            <span className="font-display font-bold text-yellow-700">{fmt(Math.abs(resultadoFinanciero))}</span>
          </div>
          <span className="text-gray-400 font-bold">=</span>
          <div className="bg-blue-100 border border-blue-200 rounded-lg px-4 py-2 text-center">
            <span className="text-xs text-blue-600 font-sans uppercase block">PE Mínimo</span>
            <span className="font-display font-bold text-blue-700">{fmt(puntoEq)}</span>
          </div>
        </div>
        <p className="text-xs text-gray-500 font-sans mt-4">
          Monto mínimo de ingresos necesario para cubrir todos los egresos sin generar utilidad ni pérdida.
        </p>
      </div>

      {/* Gráfica de punto de equilibrio */}
      <div className="bg-white border border-gray-200 rounded-xl p-5">
        <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-4 font-sans">
          Gráfica de Equilibrio — Ingresos vs Costos Totales
        </p>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
            <defs>
              <linearGradient id="gradIngresos" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradCostos" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6b7280', fontFamily: 'DM Sans, sans-serif' }} />
            <YAxis tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11, fill: '#6b7280', fontFamily: 'DM Sans, sans-serif' }} width={60} />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: 12, fontFamily: 'DM Sans, sans-serif' }} />
            <ReferenceLine x={`$${(puntoEq / 1000).toFixed(0)}k`} stroke="#f59e0b" strokeDasharray="5 5" label={{ value: 'PE', position: 'top', fontSize: 11, fill: '#f59e0b' }} />
            {ingresos > 0 && (
              <ReferenceLine x={`$${(ingresos / 1000).toFixed(0)}k`} stroke="#3b82f6" strokeDasharray="5 5" label={{ value: 'Real', position: 'top', fontSize: 11, fill: '#3b82f6' }} />
            )}
            <Area type="monotone" dataKey="ingresos" stroke="#10b981" strokeWidth={2} fill="url(#gradIngresos)" name="Ingresos" />
            <Area type="monotone" dataKey="costos" stroke="#ef4444" strokeWidth={2} fill="url(#gradCostos)" name="Costos Totales" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-navy-900 rounded-xl p-5">
        <p className="text-xs text-blue-300 font-sans uppercase tracking-widest mb-2">Conclusión — Punto de Equilibrio</p>
        <p className="text-sm text-blue-100 font-sans leading-relaxed">
          {ingresos === 0
            ? `En ${periodoLabel} no se registraron ingresos. El punto de equilibrio mínimo es ${fmt(puntoEq)}, que representa el nivel de ingresos necesario para cubrir todos los costos operativos.`
            : ingresos >= puntoEq
              ? `Los ingresos del período (${fmt(ingresos)}) superan el punto de equilibrio de ${fmt(puntoEq)}, generando un excedente de ${fmt(ingresos - puntoEq)} (${pct(((ingresos - puntoEq) / puntoEq) * 100)} sobre el PE).`
              : `Los ingresos del período (${fmt(ingresos)}) están por debajo del punto de equilibrio de ${fmt(puntoEq)}. El déficit es de ${fmt(puntoEq - ingresos)}, equivalente al ${pct(((puntoEq - ingresos) / puntoEq) * 100)} del PE. Se requiere incrementar ingresos o reducir costos.`
          }
        </p>
      </div>
    </div>
  )
}

// ── Recomendaciones ───────────────────────────────────────────────────────
function TabRecomendaciones({ recs, periodoLabel, er, balance, pe }) {
  const p1 = recs.filter(r => r.prioridad === 1)
  const p2 = recs.filter(r => r.prioridad === 2)
  const p3 = recs.filter(r => r.prioridad === 3)
  const utilidad = er[er.length - 1]?.acumulado ?? 0
  const ingresos = er.filter(b => b.esIngreso).reduce((s, b) => s + b.totalPositivo, 0)

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-navy-900">Recomendaciones Accionables</h2>
      <p className="text-sm text-gray-400 font-sans">
        Análisis de {periodoLabel} · Priorizadas por urgencia e impacto financiero
      </p>

      {p1.length > 0 && (
        <div className="border-l-4 border-red-400 pl-4 space-y-3">
          <p className="text-xs font-semibold text-red-500 tracking-widest uppercase font-sans">
            ● Prioridad 1 — Inmediata
          </p>
          {p1.map((r, i) => (
            <div key={i} className="bg-red-50 border border-red-200 rounded-xl p-4">
              <span className="inline-block bg-red-500 text-white text-xs px-2 py-0.5 rounded font-semibold mb-2 font-sans">
                URGENTE
              </span>
              <p className="font-semibold text-gray-800 text-sm font-sans">{r.titulo}</p>
              <p className="text-sm text-gray-600 font-sans mt-1 leading-relaxed">{r.desc}</p>
            </div>
          ))}
        </div>
      )}

      {p2.length > 0 && (
        <div className="border-l-4 border-yellow-400 pl-4 space-y-3">
          <p className="text-xs font-semibold text-yellow-600 tracking-widest uppercase font-sans">
            ● Prioridad 2 — Corto Plazo
          </p>
          {p2.map((r, i) => (
            <div key={i} className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
              <span className="inline-block bg-yellow-500 text-white text-xs px-2 py-0.5 rounded font-semibold mb-2 font-sans">
                ATENCIÓN
              </span>
              <p className="font-semibold text-gray-800 text-sm font-sans">{r.titulo}</p>
              <p className="text-sm text-gray-600 font-sans mt-1 leading-relaxed">{r.desc}</p>
            </div>
          ))}
        </div>
      )}

      {p3.length > 0 && (
        <div className="border-l-4 border-emerald-400 pl-4 space-y-3">
          <p className="text-xs font-semibold text-emerald-600 tracking-widest uppercase font-sans">
            ● Prioridad 3 — Observaciones
          </p>
          {p3.map((r, i) => (
            <div key={i} className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
              <span className="inline-block bg-emerald-500 text-white text-xs px-2 py-0.5 rounded font-semibold mb-2 font-sans">
                INFO
              </span>
              <p className="font-semibold text-gray-800 text-sm font-sans">{r.titulo}</p>
              <p className="text-sm text-gray-600 font-sans mt-1 leading-relaxed">{r.desc}</p>
            </div>
          ))}
        </div>
      )}

      {p1.length === 0 && p2.length === 0 && p3.length === 0 && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-5 text-center">
          <p className="text-green-600 font-semibold font-sans">Sin alertas en {periodoLabel}</p>
          <p className="text-sm text-gray-500 font-sans mt-1">
            Los indicadores financieros se encuentran dentro de rangos normales.
          </p>
        </div>
      )}

      {/* Posición del sistema */}
      <div className="bg-navy-900 rounded-xl p-5">
        <p className="text-xs text-blue-300 font-sans uppercase tracking-widest mb-2">
          Posición del Sistema — {periodoLabel}
        </p>
        <p className="text-sm text-blue-100 font-sans leading-relaxed">
          En {periodoLabel}, la entidad presenta{' '}
          {utilidad >= 0
            ? `utilidad neta de ${fmt(utilidad)}`
            : `pérdida neta de ${fmt(Math.abs(utilidad))}`}.
          {utilidad < 0 ? ' Requiere revisión inmediata de la estructura de ingresos y costos.' : ''}
          {ingresos > 0 && utilidad >= 0
            ? ` Margen neto: ${((utilidad / ingresos) * 100).toFixed(1)}%.`
            : ''}
          {' '}PE mínimo: {fmt(pe.pe)}. Total activo: {fmt(balance?.activo?.total ?? 0)}.
        </p>
      </div>
    </div>
  )
}

// ── Mapa sección → clave del JSON de comentarios ──────────────────────────
// Debe coincidir con el orden de TABS (definido más abajo).
const TAB_SECTIONS = ['resumen', 'gastos', 'er', 'balance', 'flujo', 'pe', 'recomendaciones']

// ── Caja de comentario del contador ──────────────────────────────────────
function CommentBox({ section, comment, onSave, hasServer, readOnly }) {
  const [draft, setDraft]   = useState(comment ?? '')
  const [status, setStatus] = useState('idle') // idle | saving | saved | error

  // Sincroniza cuando el comentario inicial llega (el fetch es asíncrono)
  useEffect(() => { setDraft(comment ?? '') }, [comment])

  // Modo solo lectura (HTML exportado): muestra el comentario como texto estático
  if (readOnly) {
    if (!comment?.trim()) return null
    return (
      <div className="mt-8 border-t border-gray-100 pt-6">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-2 h-2 rounded-full flex-shrink-0 bg-emerald-400" />
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest font-sans">
            Comentario del Contador
          </span>
        </div>
        <div className="w-full text-sm text-gray-700 font-sans bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 whitespace-pre-wrap">
          {comment}
        </div>
      </div>
    )
  }

  const hasContent = draft.trim().length > 0

  const handleSave = async () => {
    setStatus('saving')
    try {
      await onSave(section, draft)
      setStatus('saved')
      setTimeout(() => setStatus('idle'), 2000)
    } catch {
      setStatus('error')
      setTimeout(() => setStatus('idle'), 3000)
    }
  }

  return (
    <div className="mt-8 border-t border-gray-100 pt-6">
      <div className="flex items-center gap-2 mb-3">
        <span
          className={`w-2 h-2 rounded-full flex-shrink-0 transition-colors ${hasContent ? 'bg-emerald-400' : 'bg-gray-300'}`}
        />
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest font-sans">
          Comentario del Contador
        </span>
      </div>
      <textarea
        value={draft}
        onChange={e => setDraft(e.target.value)}
        placeholder="Sin comentario."
        rows={3}
        className="w-full text-sm text-gray-700 font-sans bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 resize-y focus:outline-none focus:border-blue-300 focus:bg-white transition-colors placeholder:text-gray-300"
      />
      {hasServer && (
        <div className="flex items-center justify-between mt-2">
          <span className={`text-xs font-sans transition-opacity ${
            status === 'saved' ? 'text-emerald-500 opacity-100' :
            status === 'error'  ? 'text-red-400 opacity-100'    : 'opacity-0'
          }`}>
            {status === 'saved' ? '✓ Guardado' : 'Error al guardar'}
          </span>
          <button
            onClick={handleSave}
            disabled={status === 'saving'}
            className="text-xs font-sans font-medium px-3 py-1.5 rounded-lg bg-navy-900 text-white hover:bg-navy-700 disabled:opacity-50 transition-colors"
          >
            {status === 'saving' ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      )}
    </div>
  )
}

// ── Pre-calcular datos de todos los períodos para el standalone ───────────
function buildAllPeriodsData(driveData, periodCol, codigoCol, periods, schema) {
  const single = {}
  const accumulated = {}
  for (let i = 0; i < periods.length; i++) {
    const p = periods[i]
    const pl = periodLabel(p)
    // Single
    const fS = filterByPeriods(driveData.balanza, periodCol, [p])
    const mS = aggregateByCodigo(fS, codigoCol)
    const erRawS = buildEstadoResultados(mS, schema, driveData, driveData?.meta)
    const erS = classifyErBlocks(erRawS, driveData?.categoria, driveData?.meta)
    const balRawS = buildBalance(mS, schema, driveData, driveData?.meta)
    const balS = balRawS ? { ...balRawS, razones: calcRazonesSchema(mS, schema?.razones ?? []) } : null
    const peS = calcPuntoEquilibrio(erS)
    single[p] = { er: erS, balance: balS, pe: peS, recs: buildRecomendaciones(erS, balS, peS, pl), periodoLabel: pl, razonesCalculadas: calcRazonesSchema(mS, schema?.razones ?? []) }
    // Accumulated
    const accPeriods = periods.slice(0, i + 1)
    const fA = filterByPeriods(driveData.balanza, periodCol, accPeriods)
    const mA = aggregateByCodigo(fA, codigoCol)
    const erRawA = buildEstadoResultados(mA, schema, driveData, driveData?.meta)
    const erA = classifyErBlocks(erRawA, driveData?.categoria, driveData?.meta)
    const balRawA = buildBalance(mA, schema, driveData, driveData?.meta)
    const balA = balRawA ? { ...balRawA, razones: calcRazonesSchema(mA, schema?.razones ?? []) } : null
    const peA = calcPuntoEquilibrio(erA)
    const accLabel = accPeriods.length > 1 ? `${periodLabel(accPeriods[0])} – ${pl}` : pl
    accumulated[p] = { er: erA, balance: balA, pe: peA, recs: buildRecomendaciones(erA, balA, peA, accLabel), periodoLabel: accLabel, razonesCalculadas: calcRazonesSchema(mA, schema?.razones ?? []) }
  }
  return { single, acum: accumulated }
}

// ── Exportar reporte en nueva pestaña ─────────────────────────────────────
async function downloadStandaloneReport(client, periodoLabel, er, balance, pe, recs, historicalData, periods, allPeriodsData, comments, razonesCalculadas) {
  const { generateStandaloneHTML } = await import('../../utils/generateStandaloneHTML')
  const html = generateStandaloneHTML({ client, periodoLabel, periods, er, balance, pe, recs, historicalData, allPeriodsData, comments, razonesCalculadas })

  try {
    // Intentar guardar via servidor local
    const res = await fetch(import.meta.env.VITE_REPORT_SERVER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientCode: client.code,
        periodoLabel,
        html,
      })
    })

    if (res.ok) {
      const data = await res.json()
      // Descarga en el navegador + log del path del servidor
      triggerDownload(html, `${client.code}_${periodoLabel.replace(/\s/g, '_')}_reporte.html`)
      console.info(`✅ Reporte guardado en servidor: clientes/${client.code}/${data.filename}`)
    } else {
      throw new Error('Server error')
    }
  } catch (err) {
    // Fallback: solo descarga en navegador si el servidor no está corriendo
    console.warn('Servidor no disponible, descargando solo en navegador:', err)
    triggerDownload(html, `${client.code}_${periodoLabel.replace(/\s/g, '_')}_reporte.html`)
  }
}

function triggerDownload(html, filename) {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// ── Constante de módulo: base del servidor de reportes ───────────────────
// import.meta.env.* es un literal de compilación (Vite lo reemplaza en build).
// No pertenece en un useMemo — es inmutable en toda la vida del proceso.
const SERVER_BASE = (() => {
  const url = import.meta.env.VITE_REPORT_SERVER_URL
  if (!url) return null
  try { return new URL(url).origin } catch { return null }
})()

// ── Componente principal ──────────────────────────────────────────────────
const TABS = [
  '1. Resumen Ejecutivo',
  '2. Gastos',
  '3. Estado de Resultados',
  '4. Balance General',
  '5. Flujo de Efectivo',
  '6. Punto de Equilibrio',
  '7. Recomendaciones',
]

export function ReportViewer({ client, onClose, preloadedData, onGenerate }) {
  const [activeTab, setActiveTab] = useState(0)
  const [mode, setMode] = useState('single')
  const [selectedPeriod, setSelectedPeriod] = useState(null)
  const contentRef = useRef(null)

  const { driveData, schema } = client

  const periodCol = useMemo(() =>
    preloadedData ? '' : detectPeriodColumn(driveData.balanza),
    [driveData, preloadedData]
  )
  const codigoCol = useMemo(() =>
    preloadedData ? '' : detectCodigoCol(driveData.balanza),
    [driveData, preloadedData]
  )
  const periods = useMemo(() =>
    preloadedData?.periods ?? getUniquePeriods(driveData.balanza, periodCol),
    [driveData, periodCol, preloadedData]
  )

  const currentPeriod = selectedPeriod ?? periods[periods.length - 1]

  // En modo standalone (preloadedData), busca los datos del periodo/modo seleccionado
  const preloadedPeriodData = useMemo(() => {
    if (!preloadedData?.allPeriodsData || !currentPeriod) return null
    const modeKey = mode === 'single' ? 'single' : 'acum'
    return preloadedData.allPeriodsData[modeKey]?.[currentPeriod] ?? null
  }, [preloadedData, currentPeriod, mode])

  const activePeriods = useMemo(() => {
    if (!currentPeriod) return periods
    if (mode === 'single') return [currentPeriod]
    const idx = periods.indexOf(currentPeriod)
    return periods.slice(0, idx + 1)
  }, [currentPeriod, mode, periods])

  const saldoMap = useMemo(() => {
    if (preloadedData) return {}
    const filtered = filterByPeriods(driveData.balanza, periodCol, activePeriods)
    return aggregateByCodigo(filtered, codigoCol)
  }, [driveData, activePeriods, periodCol, codigoCol, preloadedData])

  const erRaw = useMemo(() =>
    preloadedData ? [] : buildEstadoResultados(saldoMap, schema, driveData, driveData?.meta),
    [saldoMap, schema, driveData, preloadedData]
  )
  const er = useMemo(() =>
    preloadedPeriodData?.er ?? preloadedData?.er ?? classifyErBlocks(erRaw, driveData?.categoria, driveData?.meta),
    [erRaw, driveData, preloadedData, preloadedPeriodData]
  )

  const balanceRaw = useMemo(() =>
    preloadedData ? null : buildBalance(saldoMap, schema, driveData, driveData?.meta),
    [saldoMap, schema, driveData, preloadedData]
  )
  const balance = useMemo(() => {
    if (preloadedPeriodData?.balance) return preloadedPeriodData.balance
    if (preloadedData?.balance) return preloadedData.balance
    if (!balanceRaw) return null
    const razones = calcRazonesSchema(saldoMap, schema?.razones ?? [])
    return { ...balanceRaw, razones }
  }, [balanceRaw, preloadedData, preloadedPeriodData, saldoMap, schema])

  const pe = useMemo(() =>
    preloadedPeriodData?.pe ?? preloadedData?.pe ?? calcPuntoEquilibrio(er),
    [er, preloadedData, preloadedPeriodData]
  )
  const periodoLabel = preloadedPeriodData?.periodoLabel ?? preloadedData?.periodoLabel ?? periodLabel(currentPeriod ?? '')
  const recs = useMemo(() =>
    preloadedPeriodData?.recs ?? preloadedData?.recs ?? buildRecomendaciones(er, balance, pe, periodoLabel),
    [er, balance, pe, periodoLabel, preloadedData, preloadedPeriodData]
  )

  const razonesCalculadas = useMemo(() =>
    preloadedPeriodData?.razonesCalculadas ?? preloadedData?.razonesCalculadas
      ?? calcRazonesSchema(saldoMap, schema?.razones ?? []),
    [saldoMap, schema, preloadedData, preloadedPeriodData]
  )

  // Datos históricos — usa preloadedData si existe, sino calcula todos los periodos
  const historicalData = useMemo(() => {
    if (preloadedData?.historicalData) return preloadedData.historicalData
    return periods.map(p => {
      const filtered = filterByPeriods(driveData?.balanza, periodCol, [p])
      const sMap = aggregateByCodigo(filtered, codigoCol)
      const erRawP = buildEstadoResultados(sMap, schema, driveData, driveData?.meta)
      const erP = classifyErBlocks(erRawP, driveData?.categoria, driveData?.meta)
      const ing = erP.filter(b => b.esIngreso).reduce((s, b) => s + b.totalPositivo, 0)
      const egr = erP.filter(b => b.esGasto).reduce((s, b) => s + Math.abs(b.total), 0)
      const util = erP[erP.length - 1]?.acumulado ?? 0
      const lbl = periodLabel(p)
      return {
        mes: lbl.split(' ')[0].substring(0, 3) + ' ' + lbl.split(' ')[1],
        Ingresos: ing,
        Egresos: egr,
        Utilidad: util,
      }
    })
  }, [driveData, periods, periodCol, codigoCol, schema, preloadedData])

  const riesgo = recs.some(r => r.prioridad === 1) ? 'ALTO' : recs.some(r => r.prioridad === 2) ? 'MEDIO' : 'BAJO'
  const riesgoColor = riesgo === 'ALTO' ? 'bg-red-500' : riesgo === 'MEDIO' ? 'bg-yellow-500' : 'bg-emerald-500'

  // ── Comentarios del contador ─────────────────────────────────────────────
  // SERVER_BASE es constante de módulo (definida arriba del componente).
  const [comments,  setComments]  = useState({})
  const [hasServer, setHasServer] = useState(false)

  useEffect(() => {
    // Modo standalone (HTML exportado): carga los comentarios embebidos, sin servidor
    if (preloadedData) {
      setComments(preloadedData?.comments ?? {})
      setHasServer(false)
      return
    }
    if (!SERVER_BASE || !client?.code || !currentPeriod) return
    let cancelled = false
    // Resetear mientras carga el nuevo período para no mostrar datos del anterior
    setComments({})
    fetch(`${SERVER_BASE}/api/comments/${client.code}/${currentPeriod}`)
      .then(r => r.ok ? r.json() : {})
      .then(data => { if (!cancelled) { setComments(data); setHasServer(true) } })
      .catch(() => { if (!cancelled) setHasServer(false) })
    return () => { cancelled = true }
  }, [client?.code, SERVER_BASE, preloadedData, currentPeriod])

  const saveComment = async (section, text) => {
    if (!SERVER_BASE || !currentPeriod) return
    const next = { ...comments, [section]: text }
    const res = await fetch(`${SERVER_BASE}/api/comments/${client.code}/${currentPeriod}`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(next),
    })
    if (!res.ok) throw new Error('Server error')
    setComments(next)
  }

  return (
    <div className="fixed inset-0 bg-white z-50 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="bg-navy-900 px-6 py-4 flex-shrink-0">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button onClick={onClose} className="text-blue-300 hover:text-white transition-colors">
              <ArrowLeft size={18} />
            </button>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold font-display text-white"
              style={{ backgroundColor: client.color }}>
              {client.code.substring(0, 2)}
            </div>
            <div>
              <h1 className="font-display font-bold text-white">{client.name}</h1>
              <p className="text-blue-300 text-xs font-sans">Reporte Financiero Ejecutivo</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {onGenerate && !preloadedData && (
              <button
                onClick={() => onGenerate(periodoLabel)}
                className="flex items-center gap-1.5 bg-navy-800 hover:bg-navy-700 text-white text-xs font-sans font-medium px-3 py-1.5 rounded-lg transition-colors border border-navy-600"
              >
                <Zap size={13} className="text-purple-400" /> Generar reporte
              </button>
            )}
            <button
              onClick={() => {
                const allPeriodsData = driveData?.balanza
                  ? buildAllPeriodsData(driveData, periodCol, codigoCol, periods, schema)
                  : null
                downloadStandaloneReport(client, periodoLabel, er, balance, pe, recs, historicalData, periods, allPeriodsData, comments, razonesCalculadas)
              }}
              className="flex items-center gap-1.5 bg-navy-800 hover:bg-navy-700 text-white text-xs font-sans font-medium px-3 py-1.5 rounded-lg transition-colors border border-navy-600"
            >
              <Download size={13} /> Exportar reporte
            </button>
            <span className={`${riesgoColor} text-white text-xs font-bold px-3 py-1.5 rounded-lg`}>
              RIESGO: {riesgo}
            </span>
            <span className="text-blue-300 text-xs font-sans">
              Generado: {new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })}
            </span>
          </div>
        </div>

        {/* Toggle mensual / acumulado */}
        <div className="flex items-center gap-3 mb-3 flex-wrap">
          <div className="flex bg-navy-800 rounded-lg p-0.5">
            {[['single', 'Mensual'], ['acum', 'Acumulado']].map(([m, label]) => (
              <button key={m} onClick={() => setMode(m)}
                className={`px-3 py-1.5 rounded-md text-xs font-sans font-medium transition-all ${mode === m ? 'bg-white text-navy-900' : 'text-blue-300 hover:text-white'}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="flex gap-1 flex-wrap">
            {periods.map(p => (
              <button key={p} onClick={() => setSelectedPeriod(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-sans font-medium transition-all ${p === currentPeriod ? 'bg-blue-500 text-white' : 'bg-navy-800 text-blue-300 hover:bg-navy-700'}`}>
                {periodLabel(p).split(' ')[0].substring(0, 3)} {periodLabel(p).split(' ')[1]}
              </button>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-0 overflow-x-auto scrollbar-hide">
          {TABS.map((tab, i) => (
            <button key={tab} onClick={() => setActiveTab(i)}
              className={`px-4 py-2.5 text-xs font-sans font-medium whitespace-nowrap border-b-2 transition-colors ${activeTab === i ? 'border-blue-400 text-white' : 'border-transparent text-blue-300 hover:text-white'}`}>
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Contenido */}
      <div className="flex-1 overflow-y-auto bg-gray-50" ref={contentRef}>
        <div className="max-w-5xl mx-auto px-6 py-8">
          {activeTab === 0 && <TabResumen er={er} balance={balance} pe={pe} periodoLabel={periodoLabel} historicalData={historicalData} razonesCalculadas={razonesCalculadas} />}
          {activeTab === 1 && <TabGastos er={er} periodoLabel={periodoLabel} />}
          {activeTab === 2 && <TabEstadoResultados er={er} periodoLabel={periodoLabel} />}
          {activeTab === 3 && balance && <TabBalance balance={balance} razonesCalculadas={razonesCalculadas} />}
          {activeTab === 4 && <TabFlujo er={er} balance={balance} />}
          {activeTab === 5 && <TabPE pe={pe} periodoLabel={periodoLabel} />}
          {activeTab === 6 && <TabRecomendaciones recs={recs} periodoLabel={periodoLabel} er={er} balance={balance} pe={pe} />}
          <CommentBox
            section={TAB_SECTIONS[activeTab]}
            comment={comments[TAB_SECTIONS[activeTab]] ?? ''}
            onSave={saveComment}
            hasServer={hasServer}
            readOnly={!!preloadedData}
          />
        </div>
        <div className="text-center py-4 text-xs text-gray-300 font-sans border-t border-gray-200">
          {client.name} · Reporte Financiero Ejecutivo · Generado automáticamente · {new Date().getFullYear()}
        </div>
      </div>
    </div>
  )
}
