import { useState } from 'react'
import { Database, Eye, Settings, RefreshCw, Trash2, Zap, Loader2, AlertCircle, FlaskConical, X, CheckCircle, FileText } from 'lucide-react'
import { Button } from '../ui/Button'
import { useClientStore } from '../../store/clientStore'
import { DataDebugModal } from './DataDebugModal'
import { ReportViewer } from '../report/ReportViewer'
import { detectPeriodColumn, getUniquePeriods, periodLabel } from '../../utils/reportEngine'

// ── Panel lateral de reportes generados ──────────────────────────────────────
function ReportsPanel({ client, onClose, onOpenReport }) {
  const reports = client.reports ?? []

  return (
    <div className="fixed inset-y-0 right-0 w-80 bg-white shadow-2xl z-50 flex flex-col border-l border-gray-200">
      <div className="bg-navy-900 px-5 py-4 flex items-center justify-between flex-shrink-0">
        <div>
          <h3 className="font-display font-semibold text-white text-sm">Reportes generados</h3>
          <p className="text-blue-300 text-xs font-sans mt-0.5">{client.name}</p>
        </div>
        <button onClick={onClose} className="text-blue-300 hover:text-white transition-colors">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {reports.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <FileText size={32} className="text-gray-200 mb-3" />
            <p className="text-gray-400 font-sans text-sm">Sin reportes aún</p>
            <p className="text-gray-300 font-sans text-xs mt-1">Usa "Generar reporte" para crear uno</p>
          </div>
        ) : (
          <div className="space-y-2">
            {[...reports].reverse().map(r => (
              <button
                key={r.id}
                onClick={() => onOpenReport(r)}
                className="w-full text-left bg-gray-50 hover:bg-blue-50 border border-gray-200 hover:border-blue-200 rounded-xl p-3 transition-all"
              >
                <p className="text-sm font-semibold text-navy-900 font-sans">{r.label}</p>
                <p className="text-xs text-gray-400 font-sans mt-0.5">
                  {new Date(r.generatedAt).toLocaleDateString('es-MX', {
                    day: '2-digit', month: 'short', year: 'numeric',
                    hour: '2-digit', minute: '2-digit',
                  })}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Toast de éxito ────────────────────────────────────────────────────────────
function SuccessToast({ message, onClose }) {
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-lg flex items-center gap-2 z-[60] font-sans text-sm">
      <CheckCircle size={16} />
      {message}
      <button onClick={onClose} className="ml-2 hover:text-emerald-200">
        <X size={14} />
      </button>
    </div>
  )
}

// ── Tarjeta de cliente ────────────────────────────────────────────────────────
export function ClientCard({ client }) {
  const { removeClient, setActiveView, startFetchData, reDetect, generateReport } = useClientStore()
  const [showDebug, setShowDebug]     = useState(false)
  const [showReports, setShowReports] = useState(false)
  const [showReport, setShowReport]   = useState(false)
  const [toast, setToast]             = useState(null)

  const isLoading = client.status === 'loading' || client.status === 'mapping'
  // Generar reporte requiere datos cargados Y al menos un bloque de ER configurado
  const canReport = !!(client.driveData && client.schema?.er?.length > 0)

  const handleGenerate = (pl) => {
    const ok = generateReport(client.id, pl)
    if (ok) {
      setToast('Reporte generado con éxito')
      setTimeout(() => setToast(null), 3000)
    }
  }

  // Deriva el periodo más reciente del driveData para el botón del dashboard
  const handleGenerateFromCard = () => {
    const col  = detectPeriodColumn(client.driveData?.balanza ?? [])
    const ps   = getUniquePeriods(client.driveData?.balanza ?? [], col)
    const last = ps[ps.length - 1]
    handleGenerate(last ? periodLabel(last) : '—')
  }

  return (
    <>
      <div className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col gap-4 hover:shadow-md transition-shadow duration-200">

        {/* Cabecera */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <input type="checkbox" className="w-4 h-4 rounded border-gray-300" />
            <div>
              <h3 className="font-display font-semibold text-navy-900 text-base tracking-tight">{client.name}</h3>
              <span className="text-xs text-gray-400 font-sans">{client.code}</span>
            </div>
          </div>
          {client.status === 'error'
            ? <AlertCircle size={12} className="text-red-400 mt-1 flex-shrink-0" />
            : isLoading
              ? <Loader2 size={12} className="text-blue-400 mt-1 animate-spin flex-shrink-0" />
              : <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 mt-1 flex-shrink-0" />
          }
        </div>

        {/* Metadata */}
        <div className="space-y-1">
          {[
            { label: 'Último reporte',       value: client.lastReport },
            { label: 'Periodo más reciente', value: client.lastPeriod },
            { label: 'Última actualización', value: client.lastUpdate },
          ].map(row => (
            <div key={row.label} className="flex justify-between text-xs">
              <span className="text-gray-400 font-sans">{row.label}</span>
              <span className="text-gray-700 font-sans font-medium">{row.value}</span>
            </div>
          ))}
        </div>

        {/* Error */}
        {client.status === 'error' && (
          <p className="text-xs text-red-400 font-sans bg-red-50 rounded-lg px-3 py-2">{client.errorMsg}</p>
        )}

        {/* Botones principales */}
        <div className="flex flex-wrap gap-1.5">
          <Button variant="default" size="sm" onClick={() => startFetchData(client.id)} disabled={isLoading}>
            {isLoading ? <Loader2 size={12} className="animate-spin" /> : <Database size={12} className="text-blue-500" />}
            Actualizar datos
          </Button>
          <Button variant="default" size="sm" onClick={handleGenerateFromCard} disabled={!canReport}>
            <Zap size={12} className="text-purple-500" /> Generar reporte
          </Button>
          <Button variant="default" size="sm" onClick={() => setShowReports(true)} disabled={!client.driveData}>
            <Eye size={12} className="text-green-500" /> Ver reportes
          </Button>
        </div>

        {/* Botones secundarios */}
        <div className="flex flex-wrap gap-1.5">
          <Button variant="default" size="sm" onClick={() => setActiveView('schema', client.id)} disabled={!client.driveData}>
            <Settings size={12} className="text-gray-500" /> Schema
          </Button>
          <Button variant="default" size="sm" onClick={() => reDetect(client.id)} disabled={isLoading}>
            <RefreshCw size={12} className={`text-orange-500 ${isLoading ? 'animate-spin' : ''}`} /> Re-detectar
          </Button>
          {client.driveData && (
            <Button variant="default" size="sm" onClick={() => setShowDebug(true)}>
              <FlaskConical size={12} className="text-indigo-400" /> Diagnóstico
            </Button>
          )}
          <Button variant="danger" size="sm" onClick={() => removeClient(client.id)}>
            <Trash2 size={12} />
          </Button>
        </div>

        {/* Estado de datos */}
        <div className="flex items-center gap-1.5 pt-1 border-t border-gray-100">
          {client.driveData
            ? <><span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-xs text-gray-400 font-sans">
                  Datos cargados · {Object.keys(client.driveData.meta.mapping).length} tablas
                  {(client.reports?.length ?? 0) > 0 && ` · ${client.reports.length} reporte${client.reports.length > 1 ? 's' : ''}`}
                </span></>
            : client.status === 'mapping'
              ? <><span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
                  <span className="text-xs text-gray-400 font-sans">Esperando asignación de pestañas...</span></>
              : <><span className="w-2 h-2 rounded-full bg-gray-300" />
                  <span className="text-xs text-gray-400 font-sans">Sin datos — presiona Actualizar datos</span></>
          }
        </div>
      </div>

      {/* Modales y overlays */}
      {showDebug && (
        <DataDebugModal client={client} onClose={() => setShowDebug(false)} />
      )}

      {showReports && (
        <ReportsPanel
          client={client}
          onClose={() => setShowReports(false)}
          onOpenReport={() => { setShowReports(false); setShowReport(true) }}
        />
      )}

      {showReport && (
        <ReportViewer
          client={client}
          onClose={() => setShowReport(false)}
          onGenerate={handleGenerate}
        />
      )}

      {toast && (
        <SuccessToast message={toast} onClose={() => setToast(null)} />
      )}
    </>
  )
}
