import { useState } from 'react'
import { ArrowLeft, ChevronDown } from 'lucide-react'
import { useClientStore } from '../../store/clientStore'
import { IncomeStatementMapper } from './IncomeStatementMapper'
import { BalanceSheetMapper } from './BalanceSheetMapper'
import { RazonesMapper } from './RazonesMapper'

const TABS = ['Estado de Resultados', 'Balance General', 'Razones Financieras']

export function SchemaConfigurator() {
  const { clients, activeClientId, setActiveView } = useClientStore()
  const [activeTab, setActiveTab] = useState(0)
  const client = clients.find(c => c.id === activeClientId)

  if (!client) {
    // Fallback seguro: volver al dashboard en lugar de pantalla en blanco
    setActiveView('dashboard')
    return null
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-navy-900 text-white px-8 py-4 flex items-center gap-3">
        <button
          onClick={() => setActiveView('dashboard')}
          className="hover:bg-navy-700 p-1.5 rounded-lg transition-colors"
        >
          <ArrowLeft size={16} />
        </button>
        <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center text-xs font-bold">RF</div>
        <div>
          <div className="font-display font-semibold text-sm">Configurar Schema</div>
          <div className="text-xs text-blue-300 font-sans">{client.name}</div>
        </div>
      </header>

      <main className="px-8 py-8 max-w-5xl mx-auto">
        {/* Título + selector de cliente */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-display font-semibold text-navy-900">
            {activeTab === 0 ? 'Configurar estado de resultados' : activeTab === 1 ? 'Configurar balance general' : 'Configurar razones financieras'}
          </h2>
          <div className="flex items-center gap-2 text-sm font-sans text-gray-600">
            <span className="text-gray-400">Cliente</span>
            <button className="flex items-center gap-1.5 border border-gray-200 rounded-lg px-3 py-1.5 bg-white font-medium text-navy-900 hover:border-gray-300">
              {client.name} <ChevronDown size={14} />
            </button>
          </div>
        </div>

        {/* Tabs principales */}
        <div className="flex gap-1 mb-6 bg-gray-100 rounded-lg p-1 w-fit">
          {TABS.map((tab, i) => (
            <button
              key={tab}
              onClick={() => setActiveTab(i)}
              className={`px-4 py-2 rounded-md text-sm font-sans font-medium transition-all ${
                activeTab === i
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 0 && <IncomeStatementMapper client={client} />}
        {activeTab === 1 && <BalanceSheetMapper client={client} />}
        {activeTab === 2 && <RazonesMapper client={client} />}
      </main>
    </div>
  )
}
