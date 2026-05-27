import { X, CheckCircle, AlertCircle } from 'lucide-react'
import { detectCodigoCol, detectPeriodColumn, normalizePeriod, getUniquePeriods } from '../../utils/reportEngine'

function Row({ label, value, ok }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 border-b border-gray-50">
      <span className="text-xs text-gray-400 font-sans whitespace-nowrap">{label}</span>
      <span className="flex items-center gap-1.5 text-xs font-mono text-right">
        {ok !== undefined && (
          ok
            ? <CheckCircle size={11} className="text-emerald-500 flex-shrink-0" />
            : <AlertCircle size={11} className="text-red-400 flex-shrink-0" />
        )}
        <span className={ok === false ? 'text-red-500' : 'text-gray-700'}>{String(value ?? '—')}</span>
      </span>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div className="mb-5">
      <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase font-sans mb-2">{title}</p>
      <div className="bg-gray-50 rounded-xl px-4 py-1">{children}</div>
    </div>
  )
}

export function DataDebugModal({ client, onClose }) {
  const { driveData } = client
  if (!driveData) return null

  const balanza = driveData.balanza ?? []
  const codigoCol  = detectCodigoCol(balanza)
  const periodCol  = detectPeriodColumn(balanza)
  const periods    = getUniquePeriods(balanza, periodCol)

  // Muestra las primeras 3 filas de balanza con saldo calculado para diagnóstico
  const sample = balanza.slice(0, 5)

  // Columnas detectadas por tabla
  const meta = driveData.meta?.columns ?? {}

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="bg-navy-900 px-6 py-4 flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="font-display font-semibold text-white text-base">Diagnóstico de datos</h2>
            <p className="text-blue-300 text-xs font-sans mt-0.5">{client.name} · {client.code}</p>
          </div>
          <button onClick={onClose} className="text-blue-300 hover:text-white transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">

          {/* Detección de columnas */}
          <Section title="Columnas detectadas — Balanza">
            <Row label="Columna código"  value={codigoCol}  ok={!!codigoCol} />
            <Row label="Columna período" value={periodCol}  ok={!!periodCol} />
            <Row label="Períodos únicos" value={`${periods.length} (${periods[0] ?? '?'} → ${periods[periods.length - 1] ?? '?'})`} ok={periods.length > 0} />
            <Row label="Total filas balanza" value={balanza.length} ok={balanza.length > 0} />
          </Section>

          {/* Columnas por tabla */}
          <Section title="Columnas detectadas — Tablas auxiliares">
            {['categoria', 'clasEr', 'clasBalance'].map(key => (
              <Row
                key={key}
                label={key}
                value={meta[key]
                  ? `código: ${meta[key].codigoCol ?? '?'} · cols: ${meta[key].allCols?.length ?? 0}`
                  : 'Sin datos'}
                ok={!!meta[key]}
              />
            ))}
          </Section>

          {/* Muestra de balanza */}
          <div className="mb-5">
            <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase font-sans mb-2">
              Muestra de balanza (primeras 5 filas)
            </p>
            {sample.length === 0 ? (
              <p className="text-xs text-red-400 font-sans">Sin filas en balanza</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-200">
                <table className="text-xs font-mono w-full">
                  <thead>
                    <tr className="bg-navy-900 text-white">
                      {Object.keys(sample[0]).slice(0, 8).map(col => (
                        <th key={col} className="px-3 py-2 text-left font-semibold whitespace-nowrap">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sample.map((row, i) => (
                      <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        {Object.values(row).slice(0, 8).map((val, j) => (
                          <td key={j} className="px-3 py-1.5 text-gray-600 whitespace-nowrap max-w-[140px] truncate">{String(val ?? '')}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Períodos detectados */}
          {periods.length > 0 && (
            <div className="mb-5">
              <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase font-sans mb-2">
                Períodos detectados ({periods.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {periods.map(p => (
                  <span key={p} className="bg-blue-50 border border-blue-200 text-blue-700 text-xs font-mono px-2.5 py-1 rounded-lg">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Schema configurado */}
          <Section title="Schema configurado">
            <Row label="Bloques ER"      value={client.schema?.er?.length ?? 0}               ok={(client.schema?.er?.length ?? 0) > 0} />
            <Row label="Bloques Activo"  value={client.schema?.balance?.activo?.length ?? 0}  ok={(client.schema?.balance?.activo?.length ?? 0) > 0} />
            <Row label="Bloques Pasivo"  value={client.schema?.balance?.pasivo?.length ?? 0}  ok={(client.schema?.balance?.pasivo?.length ?? 0) > 0} />
            <Row label="Bloques Capital" value={client.schema?.balance?.capital?.length ?? 0} ok={(client.schema?.balance?.capital?.length ?? 0) > 0} />
          </Section>

        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end flex-shrink-0">
          <button onClick={onClose} className="px-5 py-2 rounded-lg text-sm font-sans font-medium bg-navy-800 text-white hover:bg-navy-700 transition-colors">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
