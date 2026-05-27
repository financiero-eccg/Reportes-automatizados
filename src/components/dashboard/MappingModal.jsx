import { useState, useEffect } from 'react'
import { X, Table, CheckCircle } from 'lucide-react'
import { useClientStore } from '../../store/clientStore'

const TABLE_TYPES = [
  { key: 'balanza',     label: 'Balanza',              desc: 'Datos crudos contables con saldos por mes' },
  { key: 'categoria',   label: 'Categoría',             desc: 'Agrupaciones principales (1 dígito)' },
  { key: 'clasEr',      label: 'Clasificación ER',      desc: 'Detalle del Estado de Resultados (3 dígitos)' },
  { key: 'clasBalance', label: 'Clasificación Balance', desc: 'Detalle del Balance General (3 dígitos)' },
]

const EMPTY_MAPPING = { balanza: '', categoria: '', clasEr: '', clasBalance: '' }

export function MappingModal() {
  const { mappingModal, closeMappingModal, confirmMapping } = useClientStore()

  // Hooks siempre al inicio, sin condiciones
  const [mapping, setMapping] = useState(EMPTY_MAPPING)
  const [error, setError] = useState('')

  // Resetear selección cada vez que se abre el modal
  useEffect(() => {
    if (mappingModal) {
      setMapping(EMPTY_MAPPING)
      setError('')
    }
  }, [mappingModal])

  // El condicional va DESPUÉS de todos los hooks
  if (!mappingModal) return null

  const { clientId, previews } = mappingModal
  const allAssigned = Object.values(mapping).every(v => v !== '')

  const handleConfirm = () => {
    if (!allAssigned) { setError('Debes asignar todas las tablas antes de continuar.'); return }
    const vals = Object.values(mapping)
    if (new Set(vals).size !== vals.length) { setError('No puedes asignar la misma pestaña a dos tablas.'); return }
    confirmMapping(clientId, mapping)
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="bg-navy-900 px-6 py-5 flex items-start justify-between flex-shrink-0">
          <div>
            <h2 className="font-display font-semibold text-white text-lg">Asignar pestañas del Sheet</h2>
            <p className="text-blue-300 text-xs font-sans mt-0.5">Indica qué pestaña corresponde a cada tabla</p>
          </div>
          <button onClick={closeMappingModal} className="text-blue-300 hover:text-white transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto flex flex-col gap-5">

          {/* Pestañas detectadas */}
          <div>
            <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase font-sans mb-3">
              Pestañas detectadas en tu Sheet
            </p>
            <div className="flex flex-wrap gap-2">
              {previews.map(p => (
                <div key={p.name} className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5">
                  <Table size={12} className="text-gray-400" />
                  <span className="text-xs font-sans text-gray-600 font-medium">{p.name}</span>
                  <span className="text-xs text-gray-400 font-sans">· {p.rowCount} filas</span>
                  {p.headers.length > 0 && (
                    <span className="text-xs text-gray-300 font-sans ml-1 truncate max-w-[160px]">
                      [{p.headers.slice(0, 3).join(', ')}{p.headers.length > 3 ? '...' : ''}]
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Asignación */}
          <div>
            <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase font-sans mb-3">
              Asigna cada tabla
            </p>
            <div className="flex flex-col gap-3">
              {TABLE_TYPES.map(type => (
                <div key={type.key} className="flex items-center gap-4 bg-gray-50 rounded-xl p-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      {mapping[type.key]
                        ? <CheckCircle size={14} className="text-emerald-500 flex-shrink-0" />
                        : <div className="w-3.5 h-3.5 rounded-full border-2 border-gray-300 flex-shrink-0" />
                      }
                      <span className="text-sm font-sans font-semibold text-navy-900">{type.label}</span>
                    </div>
                    <p className="text-xs text-gray-400 font-sans mt-0.5 ml-5">{type.desc}</p>
                  </div>
                  <select
                    className="border border-gray-200 rounded-lg px-3 py-2 text-sm font-sans text-navy-900 outline-none focus:border-blue-400 bg-white min-w-[180px]"
                    value={mapping[type.key]}
                    onChange={e => { setMapping(m => ({ ...m, [type.key]: e.target.value })); setError('') }}
                  >
                    <option value="">— Seleccionar pestaña —</option>
                    {previews.map(p => (
                      <option key={p.name} value={p.name}>{p.name}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-red-500 font-sans">{error}</p>}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2 flex-shrink-0">
          <button onClick={closeMappingModal} className="px-5 py-2 rounded-lg text-sm font-sans font-medium text-gray-600 hover:bg-gray-100 transition-colors">
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={!allAssigned}
            className="px-5 py-2 rounded-lg text-sm font-sans font-medium bg-navy-800 text-white hover:bg-navy-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Confirmar y cargar datos
          </button>
        </div>

      </div>
    </div>
  )
}
