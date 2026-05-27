import { useState } from 'react'
import { Plus, Trash2, GripVertical } from 'lucide-react'
import { Button } from '../ui/Button'
import { useClientStore } from '../../store/clientStore'

const BALANCE_TABS = ['Activo', 'Pasivo', 'Capital']

export function BalanceSheetMapper({ client }) {
  const { updateSchema } = useClientStore()
  const [activeTab, setActiveTab] = useState(0)
  const tabKey = BALANCE_TABS[activeTab].toLowerCase()

  const categories = client.categories ?? []
  const [groups, setGroups] = useState(client.schema?.balance ?? { activo: [], pasivo: [], capital: [] })

  const save = (newGroups) => {
    setGroups(newGroups)
    updateSchema(client.id, { ...client.schema, balance: newGroups })
  }

  const current = groups[tabKey] ?? []
  const update = (newCurrent) => save({ ...groups, [tabKey]: newCurrent })

  const addGroup = () => update([...current, { id: Date.now().toString(), name: '', categories: [], result: '' }])
  const deleteGroup = (id) => update(current.filter(b => b.id !== id))
  const updateField = (id, field, value) => update(current.map(b => b.id === id ? { ...b, [field]: value } : b))
  const removeCat = (groupId, catId) => update(current.map(b => b.id === groupId ? { ...b, categories: b.categories.filter(c => c.id !== catId) } : b))
  const addCatToLast = (cat) => {
    if (current.length === 0) return
    const last = current[current.length - 1]
    if (last.categories.find(c => c.id === cat.id)) return
    update(current.map((b, i) => i === current.length - 1 ? { ...b, categories: [...b.categories, cat] } : b))
  }

  if (categories.length === 0) {
    return (
      <div className="flex items-center justify-center py-20 text-center">
        <p className="text-gray-400 font-sans text-sm">Presiona "Actualizar datos" en la tarjeta del cliente primero</p>
      </div>
    )
  }

  return (
    <div>
      <div className="flex gap-1 mb-6 border-b border-gray-200">
        {BALANCE_TABS.map((tab, i) => (
          <button key={tab} onClick={() => setActiveTab(i)}
            className={`px-5 py-2.5 text-sm font-sans font-medium border-b-2 transition-colors ${
              activeTab === i ? 'border-navy-800 text-navy-900' : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}>
            {tab}
          </button>
        ))}
      </div>

      <div className="flex gap-6">
        <div className="w-52 flex-shrink-0">
          <div className="bg-white border border-gray-200 rounded-xl p-4">
            <h3 className="text-xs font-semibold text-gray-400 tracking-widest uppercase mb-3 font-sans">Categorías</h3>
            <div className="space-y-1">
              {categories.map(cat => (
                <div key={cat.id} onClick={() => addCatToLast(cat)}
                  className="flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-gray-50 cursor-pointer text-sm font-sans text-gray-600 select-none">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />
                  {cat.label}
                </div>
              ))}
            </div>
            <p className="text-xs text-gray-300 font-sans mt-3">Clic → añade al último bloque</p>
          </div>
        </div>

        <div className="flex-1 flex flex-col gap-3">
          {current.map(group => (
            <div key={group.id} className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <GripVertical size={16} className="text-gray-300" />
                <input className="flex-1 text-sm font-sans font-medium text-navy-900 bg-transparent border-none outline-none"
                  value={group.name} onChange={e => updateField(group.id, 'name', e.target.value)} placeholder="Nombre del bloque..." />
                <button onClick={() => deleteGroup(group.id)} className="p-1.5 hover:bg-red-50 rounded-lg text-gray-300 hover:text-red-400">
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="border border-dashed border-gray-200 rounded-lg p-3 flex flex-wrap gap-2 min-h-[48px]">
                {group.categories.map(cat => (
                  <span key={cat.id} className="flex items-center gap-1.5 text-xs font-sans px-2.5 py-1 rounded-full border"
                    style={{ borderColor: cat.color + '40', backgroundColor: cat.color + '15' }}>
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />
                    {cat.label}
                    <button onClick={() => removeCat(group.id, cat.id)}>×</button>
                  </span>
                ))}
                {group.categories.length === 0 && (
                  <span className="text-xs text-gray-300 font-sans self-center">Clic en una categoría para agregar</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 font-sans whitespace-nowrap">Resultado →</span>
                <input className="flex-1 text-sm font-sans font-semibold text-navy-900 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 outline-none"
                  value={group.result} onChange={e => updateField(group.id, 'result', e.target.value)} placeholder="Ej: Total activo" />
              </div>
            </div>
          ))}
          <Button variant="default" size="md" onClick={addGroup} className="w-fit">
            <Plus size={14} /> Agregar bloque
          </Button>
        </div>
      </div>
    </div>
  )
}
