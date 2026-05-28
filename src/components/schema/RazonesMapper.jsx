import { useState } from 'react'
import { Plus, Trash2, ChevronDown, ChevronRight } from 'lucide-react'
import { Button } from '../ui/Button'
import { useClientStore } from '../../store/clientStore'

function findNameCol(allCols, codigoCol) {
  return allCols?.find(c => {
    const cl = String(c).toLowerCase()
    return cl !== String(codigoCol).toLowerCase() &&
      (cl.includes('nombre') || cl.includes('desc') || cl.includes('concepto') || cl.includes('categ'))
  }) ?? allCols?.find(c => c !== codigoCol) ?? null
}

function extractClasificaciones(driveData) {
  const meta = driveData?.meta?.columns
  const seen = new Map()

  const addFromTable = (rows, codigoCol, nameCol) => {
    ;(rows ?? []).forEach(row => {
      const raw = String(row[codigoCol] ?? '').replace(/-/g, '').trim()
      const id = raw.substring(0, 3)
      if (!id || seen.has(id)) return
      const label = String(row[nameCol] ?? id).trim()
      seen.set(id, { id, label: `${id} — ${label}`, tipo: 'clasificacion' })
    })
  }

  const erCodigoCol  = meta?.clasEr?.codigoCol
  const erNameCol    = findNameCol(meta?.clasEr?.allCols, erCodigoCol)
  const balCodigoCol = meta?.clasBalance?.codigoCol
  const balNameCol   = findNameCol(meta?.clasBalance?.allCols, balCodigoCol)

  addFromTable(driveData?.clasEr,      erCodigoCol,  erNameCol)
  addFromTable(driveData?.clasBalance, balCodigoCol, balNameCol)

  return [...seen.values()].sort((a, b) => a.id.localeCompare(b.id))
}

const FMT_LABELS = { moneda: '$', porcentaje: '%', numero: '#' }
const OP_DISPLAY  = { '+': '+', '-': '−', '*': '×', '/': '÷' }

function RazonBlock({ razon, isLast, onDelete, onUpdateNombre, onUpdateFormato, onUpdateDescripcion, onRemoveOp, onUpdateOp }) {
  return (
    <div className={`bg-white border rounded-xl p-4 flex flex-col gap-3 ${isLast ? 'border-blue-300 shadow-sm' : 'border-gray-200'}`}>
      <div className="flex items-center gap-2">
        <input
          className="flex-1 text-sm font-sans font-medium text-navy-900 bg-transparent border-none outline-none"
          value={razon.nombre}
          onChange={e => onUpdateNombre(e.target.value)}
          placeholder="Nombre de la razón..."
        />
        <div className="flex gap-0.5 bg-gray-100 rounded-lg p-0.5">
          {['moneda', 'porcentaje', 'numero'].map(f => (
            <button
              key={f}
              onClick={() => onUpdateFormato(f)}
              className={`px-2 py-1 rounded-md text-xs font-sans font-medium transition-all ${
                razon.formato === f ? 'bg-white text-navy-900 shadow-sm' : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              {FMT_LABELS[f]}
            </button>
          ))}
        </div>
        <button onClick={onDelete} className="p-1.5 hover:bg-red-50 rounded-lg text-gray-300 hover:text-red-400 transition-colors">
          <Trash2 size={14} />
        </button>
      </div>

      <div className="border border-dashed border-gray-200 rounded-lg p-3 flex flex-wrap items-center gap-2 min-h-[48px]">
        {razon.formula.length === 0 && (
          <span className="text-xs text-gray-300 font-sans">Clic en categoría o clasificación para agregar operandos</span>
        )}
        {razon.formula.map((op, i) => (
          <span key={i} className="flex items-center gap-1.5">
            {i > 0 && (
              <select
                value={op.operador ?? '/'}
                onChange={e => onUpdateOp(i, e.target.value)}
                className="text-xs font-sans font-bold text-gray-600 bg-gray-100 border-none rounded px-1.5 py-1 cursor-pointer"
              >
                {['+', '-', '*', '/'].map(o => (
                  <option key={o} value={o}>{OP_DISPLAY[o]}</option>
                ))}
              </select>
            )}
            <span className={`flex items-center gap-1 text-xs font-sans px-2 py-1 rounded-full ${
              op.tipo === 'categoria'
                ? 'bg-blue-50 border border-blue-200 text-blue-700'
                : 'bg-emerald-50 border border-emerald-200 text-emerald-700'
            }`}>
              <span className="max-w-[120px] truncate">{op.label}</span>
              <button onClick={() => onRemoveOp(i)} className="ml-0.5 opacity-60 hover:opacity-100 hover:text-red-400 leading-none">×</button>
            </span>
          </span>
        ))}
      </div>

      {razon.formula.length > 0 && (
        <div className="text-xs text-gray-400 font-sans bg-gray-50 rounded-lg px-3 py-1.5">
          {razon.formula.map((op, i) => (
            <span key={i}>
              {i > 0 && <span className="mx-1 text-gray-300">{OP_DISPLAY[op.operador] ?? op.operador}</span>}
              <span className={op.tipo === 'categoria' ? 'text-blue-600' : 'text-emerald-600'}>
                {op.label.split('—')[0].trim()}
              </span>
            </span>
          ))}
          {razon.nombre && (
            <span className="text-gray-400"> = <strong className="text-navy-900">{razon.nombre}</strong></span>
          )}
        </div>
      )}

      <input
        className="text-xs font-sans text-gray-400 bg-transparent border-none outline-none"
        value={razon.descripcion}
        onChange={e => onUpdateDescripcion(e.target.value)}
        placeholder="Descripción opcional (ej: Activo Circ. / Pasivo Circ.)"
      />
    </div>
  )
}

export function RazonesMapper({ client }) {
  const { updateSchema } = useClientStore()
  const categories      = client.categories ?? []
  const clasificaciones = extractClasificaciones(client.driveData)

  const [razones, setRazones] = useState(client.schema?.razones ?? [])
  const [catOpen,  setCatOpen]  = useState(true)
  const [clasOpen, setClasOpen] = useState(true)

  const save = (next) => {
    setRazones(next)
    updateSchema(client.id, { ...client.schema, razones: next })
  }

  const addRazon = () => save([...razones, {
    id: Date.now().toString(),
    nombre: '',
    formula: [],
    formato: 'numero',
    descripcion: '',
  }])

  const deleteRazon  = (id) => save(razones.filter(r => r.id !== id))
  const updateField  = (id, field, value) => save(razones.map(r => r.id === id ? { ...r, [field]: value } : r))

  const addOperando = (item) => {
    if (razones.length === 0) return
    const last = razones[razones.length - 1]
    const operador = last.formula.length === 0 ? null : '/'
    save(razones.map((r, i) =>
      i === razones.length - 1
        ? { ...r, formula: [...r.formula, { ...item, operador }] }
        : r
    ))
  }

  const removeOperando = (razonId, opIdx) =>
    save(razones.map(r => r.id === razonId
      ? { ...r, formula: r.formula.filter((_, i) => i !== opIdx) }
      : r
    ))

  const updateOperador = (razonId, opIdx, operador) =>
    save(razones.map(r => r.id === razonId
      ? { ...r, formula: r.formula.map((op, i) => i === opIdx ? { ...op, operador } : op) }
      : r
    ))

  if (categories.length === 0 && clasificaciones.length === 0) {
    return (
      <div className="flex items-center justify-center py-20 text-center">
        <div>
          <p className="text-gray-400 font-sans text-sm">No hay datos cargados</p>
          <p className="text-gray-300 font-sans text-xs mt-1">Presiona "Actualizar datos" en la tarjeta del cliente primero</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex gap-6">
      <div className="w-56 flex-shrink-0 space-y-3">
        {categories.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <button
              onClick={() => setCatOpen(o => !o)}
              className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-gray-400 tracking-widest uppercase hover:bg-gray-50"
            >
              Categorías
              {catOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>
            {catOpen && (
              <div className="px-2 pb-3 space-y-0.5">
                {categories.map(cat => (
                  <div
                    key={cat.id}
                    onClick={() => addOperando({ tipo: 'categoria', id: cat.id, label: cat.label })}
                    className="flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-blue-50 cursor-pointer select-none"
                    title={razones.length === 0 ? 'Primero agrega una razón' : `Agregar ${cat.label}`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />
                    <span className="text-xs font-sans text-gray-600 truncate">{cat.label}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {clasificaciones.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <button
              onClick={() => setClasOpen(o => !o)}
              className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-gray-400 tracking-widest uppercase hover:bg-gray-50"
            >
              Clasificaciones
              {clasOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>
            {clasOpen && (
              <div className="px-2 pb-3 space-y-0.5 max-h-64 overflow-y-auto">
                {clasificaciones.map(clas => (
                  <div
                    key={clas.id}
                    onClick={() => addOperando({ tipo: 'clasificacion', id: clas.id, label: clas.label })}
                    className="flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-emerald-50 cursor-pointer select-none"
                    title={razones.length === 0 ? 'Primero agrega una razón' : `Agregar ${clas.label}`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full flex-shrink-0 bg-emerald-400" />
                    <span className="text-xs font-sans text-gray-600 truncate">{clas.label}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <p className="text-xs text-gray-300 font-sans px-1">Clic → agrega a la última razón</p>
      </div>

      <div className="flex-1 flex flex-col gap-3">
        {razones.map((razon, idx) => (
          <RazonBlock
            key={razon.id}
            razon={razon}
            isLast={idx === razones.length - 1}
            onDelete={() => deleteRazon(razon.id)}
            onUpdateNombre={v => updateField(razon.id, 'nombre', v)}
            onUpdateFormato={v => updateField(razon.id, 'formato', v)}
            onUpdateDescripcion={v => updateField(razon.id, 'descripcion', v)}
            onRemoveOp={opIdx => removeOperando(razon.id, opIdx)}
            onUpdateOp={(opIdx, op) => updateOperador(razon.id, opIdx, op)}
          />
        ))}
        <Button variant="default" size="md" onClick={addRazon} className="w-fit">
          <Plus size={14} /> Agregar razón
        </Button>
      </div>
    </div>
  )
}
