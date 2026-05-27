import { useState } from 'react'
import { Plus, Trash2, GripVertical } from 'lucide-react'
import { Button } from '../ui/Button'
import { useClientStore } from '../../store/clientStore'

function GroupBlock({ block, groups, onRemoveCat, onUpdateName, onUpdateResult, onDelete, onToggleSign }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <GripVertical size={16} className="text-gray-300 cursor-grab" />
        <input
          className="flex-1 text-sm font-sans font-medium text-navy-900 bg-transparent border-none outline-none"
          value={block.name}
          onChange={e => onUpdateName(e.target.value)}
          placeholder="Nombre del bloque..."
        />
        <button onClick={onDelete} className="p-1.5 hover:bg-red-50 rounded-lg text-gray-300 hover:text-red-400 transition-colors">
          <Trash2 size={14} />
        </button>
      </div>

      <div className="border border-dashed border-gray-200 rounded-lg p-3 flex flex-wrap gap-2 min-h-[48px]">
        {block.categories.map((cat, idx) => (
          <span key={cat.id} className="flex items-center gap-1 text-xs font-sans px-2 py-1 rounded-full border"
            style={{ borderColor: cat.color + '40', backgroundColor: cat.color + '15', color: '#374151' }}>
            {/* Solo la primera cat del primer bloque es + fijo; todo lo demás es toggleable */}
            {(() => { const blockIndex = groups.findIndex(g => g.id === block.id); const isFirstBlockFirstCat = blockIndex === 0 && idx === 0; return isFirstBlockFirstCat })() ? (
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-xs flex-shrink-0">+</span>
            ) : (
              <button
                onClick={() => onToggleSign(cat.id)}
                className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 transition-colors ${
                  cat.sign === '-'
                    ? 'bg-red-100 text-red-600 hover:bg-red-200'
                    : 'bg-emerald-100 text-emerald-600 hover:bg-emerald-200'
                }`}
                title="Clic para cambiar signo"
              >
                {cat.sign === '-' ? '−' : '+'}
              </button>
            )}
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />
            {cat.label}
            <button onClick={() => onRemoveCat(cat.id)} className="ml-0.5 hover:text-red-400 leading-none">×</button>
          </span>
        ))}
        {block.categories.length === 0 && (
          <span className="text-xs text-gray-300 font-sans self-center">Clic en una categoría para agregar</span>
        )}
      </div>

      {/* Preview de la operación — muestra acumulado completo */}
      {block.categories.length > 0 && (
        <div className="text-xs text-gray-400 font-sans bg-gray-50 rounded-lg px-3 py-1.5">
          {/* Resultado del bloque anterior como punto de partida */}
          {(() => {
            const blockIndex = groups.findIndex(g => g.id === block.id)
            const prevBlock = blockIndex > 0 ? groups[blockIndex - 1] : null
            return prevBlock?.result ? (
              <span className="text-gray-500 font-medium">{prevBlock.result} </span>
            ) : null
          })()}

          {/* Categorías del bloque actual con sus signos */}
          {block.categories.map((cat, idx) => {
            const blockIndex = groups.findIndex(g => g.id === block.id)
            const isPrevBlockPresent = blockIndex > 0 && groups[blockIndex - 1]?.result
            const showSign = idx > 0 || isPrevBlockPresent
            return (
              <span key={cat.id}>
                {showSign ? ` ${cat.sign === '-' ? '−' : '+'} ` : ''}
                <span style={{ color: cat.color }}>{cat.label.split('—')[0].trim()}</span>
              </span>
            )
          })}

          {block.result && (
            <span className="text-gray-500"> = <strong className="text-navy-900">{block.result}</strong></span>
          )}
        </div>
      )}

      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-400 font-sans whitespace-nowrap">Resultado →</span>
        <input
          className="flex-1 text-sm font-sans font-semibold text-navy-900 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 outline-none focus:border-blue-300"
          value={block.result}
          onChange={e => onUpdateResult(e.target.value)}
          placeholder="Ej: Margen bruto"
        />
      </div>
    </div>
  )
}

export function IncomeStatementMapper({ client }) {
  const { updateSchema } = useClientStore()
  const categories = client.categories ?? []
  const [groups, setGroups] = useState(client.schema?.er ?? [])

  const save = (newGroups) => {
    setGroups(newGroups)
    updateSchema(client.id, { ...client.schema, er: newGroups })
  }

  const addGroup = () => save([...groups, { id: Date.now().toString(), name: '', categories: [], result: '' }])
  const deleteGroup = (id) => save(groups.filter(b => b.id !== id))
  const updateName   = (id, name)   => save(groups.map(b => b.id === id ? { ...b, name }   : b))
  const updateResult = (id, result) => save(groups.map(b => b.id === id ? { ...b, result } : b))

  const removeCat = (groupId, catId) => save(
    groups.map(b => b.id === groupId
      ? { ...b, categories: b.categories.filter(c => c.id !== catId) }
      : b)
  )

  const toggleSign = (groupId, catId) => save(
    groups.map(b => b.id === groupId
      ? { ...b, categories: b.categories.map(c => c.id === catId ? { ...c, sign: c.sign === '-' ? '+' : '-' } : c) }
      : b)
  )

  const addCatToLastGroup = (cat) => {
    if (groups.length === 0) return
    const lastIndex = groups.length - 1
    const last = groups[lastIndex]
    if (last.categories.find(c => c.id === cat.id)) return
    // Primera cat del primer bloque → + fijo (es el punto de partida)
    // Todo lo demás → − por default (el usuario puede cambiarlo)
    const sign = (lastIndex === 0 && last.categories.length === 0) ? '+' : '-'
    save(groups.map((b, i) =>
      i === lastIndex
        ? { ...b, categories: [...b.categories, { ...cat, sign }] }
        : b
    ))
  }

  if (categories.length === 0) {
    return (
      <div className="flex items-center justify-center py-20 text-center">
        <div>
          <p className="text-gray-400 font-sans text-sm">No hay categorías cargadas</p>
          <p className="text-gray-300 font-sans text-xs mt-1">Presiona "Actualizar datos" en la tarjeta del cliente primero</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex gap-6">
      {/* Sidebar de categorías */}
      <div className="w-52 flex-shrink-0">
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <h3 className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-3 font-sans">Categorías</h3>
          <div className="space-y-1">
            {categories.map(cat => (
              <div key={cat.id} onClick={() => addCatToLastGroup(cat)}
                className="flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-gray-50 cursor-pointer text-sm font-sans text-gray-600 select-none">
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />
                {cat.label}
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-300 font-sans mt-3">Clic → añade al último bloque</p>
        </div>
      </div>

      {/* Bloques */}
      <div className="flex-1 flex flex-col gap-3">
        {groups.map(group => (
          <GroupBlock
            key={group.id}
            block={group}
            groups={groups}
            onRemoveCat={(catId) => removeCat(group.id, catId)}
            onUpdateName={(name) => updateName(group.id, name)}
            onUpdateResult={(result) => updateResult(group.id, result)}
            onDelete={() => deleteGroup(group.id)}
            onToggleSign={(catId) => toggleSign(group.id, catId)}
          />
        ))}
        <Button variant="default" size="md" onClick={addGroup} className="w-fit">
          <Plus size={14} /> Agregar bloque
        </Button>
      </div>
    </div>
  )
}
