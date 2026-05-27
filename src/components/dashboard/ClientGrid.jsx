import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { ClientCard } from './ClientCard'
import { MappingModal } from './MappingModal'
import { useClientStore } from '../../store/clientStore'

function AddClientModal({ onClose }) {
  const { addClient } = useClientStore()
  const [form, setForm] = useState({ code: '', name: '', sheetId: '', color: '#1a2d45', responsible: '' })
  const [error, setError] = useState('')

  const handleChange = (field, value) => { setForm(f => ({ ...f, [field]: value })); setError('') }

  const handleSubmit = () => {
    if (!form.code || !form.name || !form.sheetId || !form.responsible) { setError('Todos los campos son obligatorios.'); return }
    if (/\s/.test(form.code)) { setError('El ID no puede tener espacios.'); return }
    addClient({ code: form.code.toUpperCase(), name: form.name, sheetId: form.sheetId, color: form.color, responsible: form.responsible, lastReport: '—', lastPeriod: '—', lastUpdate: '—' })
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="bg-navy-900 px-6 py-5">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-display font-semibold text-white text-lg">Agregar nuevo cliente</h2>
              <p className="text-blue-300 text-xs font-sans mt-0.5">Completa los datos para comenzar a generar reportes</p>
            </div>
            <button onClick={onClose} className="text-blue-300 hover:text-white transition-colors mt-0.5"><X size={18} /></button>
          </div>
        </div>
        <div className="px-6 py-5 flex flex-col gap-4">
          {[
            { field: 'code', label: 'ID del Cliente', placeholder: 'Ej: MIEMPRESA', note: 'Sin espacios · Solo mayúsculas, números y guión bajo' },
            { field: 'name', label: 'Nombre Completo', placeholder: 'Nombre de la empresa' },
            { field: 'sheetId', label: 'Google Sheet ID', placeholder: '1BxiMVs0XRA5nFMdKvBdBZjgm...', note: 'URL del Sheet: docs.google.com/spreadsheets/d/ID_AQUÍ/edit' },
            { field: 'responsible', label: 'Responsable del Reporte', placeholder: 'Nombre del responsable' },
          ].map(({ field, label, placeholder, note }) => (
            <div key={field}>
              <label className="text-xs font-semibold text-gray-500 tracking-widest uppercase font-sans block mb-1.5">{label}</label>
              <input className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm font-sans text-navy-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
                placeholder={placeholder} value={form[field]} onChange={e => handleChange(field, e.target.value)} />
              {note && <p className="text-xs text-gray-400 font-sans mt-1">{note}</p>}
            </div>
          ))}
          <div>
            <label className="text-xs font-semibold text-gray-500 tracking-widest uppercase font-sans block mb-1.5">Color Primario</label>
            <div className="flex items-center gap-3">
              <input type="color" className="w-16 h-10 rounded-lg border border-gray-200 cursor-pointer p-0.5" value={form.color} onChange={e => handleChange('color', e.target.value)} />
              <span className="text-sm text-gray-500 font-sans">Color de encabezados en tarjeta y reporte</span>
            </div>
          </div>
          {error && <p className="text-xs text-red-500 font-sans">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={onClose} className="px-5 py-2 rounded-lg text-sm font-sans font-medium text-gray-600 hover:bg-gray-100 transition-colors">Cancelar</button>
            <button onClick={handleSubmit} className="px-5 py-2 rounded-lg text-sm font-sans font-medium bg-navy-800 text-white hover:bg-navy-700 transition-colors">Agregar cliente</button>
          </div>
        </div>
      </div>
    </div>
  )
}

export function ClientGrid() {
  const { clients } = useClientStore()
  const [showModal, setShowModal] = useState(false)

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-navy-900 text-white px-8 py-4 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center text-xs font-bold font-display">RF</div>
        <div>
          <div className="font-display font-semibold text-sm tracking-wide">Reportes Financieros Ejecutivos</div>
          <div className="text-xs text-blue-300 font-sans">PANEL DE CONTROL MULTI-CLIENTE</div>
        </div>
      </header>

      <main className="px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xs font-semibold text-gray-400 tracking-widest uppercase font-sans">Clientes</h2>
          <span className="text-xs text-gray-400 font-sans">{clients.length} clientes</span>
        </div>

        {clients.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
              <Plus size={24} className="text-gray-300" />
            </div>
            <p className="text-gray-400 font-sans text-sm">No hay clientes aún</p>
            <p className="text-gray-300 font-sans text-xs mt-1">Usa el botón + para agregar tu primer cliente</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {clients.map(client => <ClientCard key={client.id} client={client} />)}
          </div>
        )}
      </main>

      <button onClick={() => setShowModal(true)} className="fixed bottom-6 right-6 w-12 h-12 rounded-full bg-navy-800 text-white flex items-center justify-center shadow-lg hover:bg-navy-700 transition-colors">
        <Plus size={20} />
      </button>

      {showModal && <AddClientModal onClose={() => setShowModal(false)} />}
      <MappingModal />
    </div>
  )
}
