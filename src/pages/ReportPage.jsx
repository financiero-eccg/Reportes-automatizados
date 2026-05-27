import { useEffect, useState } from 'react'
import { ReportViewer } from '../components/report/ReportViewer'

export function ReportPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const key = params.get('key')
    if (!key) { setError('Sin clave de reporte en la URL'); return }
    try {
      const raw = sessionStorage.getItem(key)
      if (!raw) { setError('Datos expirados o no encontrados. Cierra esta pestaña y vuelve a exportar.'); return }
      setData(JSON.parse(raw))
    } catch (e) {
      setError('Error al cargar los datos del reporte.')
    }
  }, [])

  if (error) return (
    <div className="flex items-center justify-center h-screen bg-gray-50">
      <div className="text-center space-y-2">
        <p className="text-gray-500 font-sans text-sm">{error}</p>
        <button onClick={() => window.close()} className="text-xs text-gray-400 underline">Cerrar pestaña</button>
      </div>
    </div>
  )

  if (!data) return (
    <div className="flex items-center justify-center h-screen bg-gray-50">
      <p className="text-gray-400 font-sans text-sm">Cargando reporte…</p>
    </div>
  )

  return (
    <ReportViewer
      client={data.client}
      onClose={() => window.close()}
      preloadedData={data}
    />
  )
}
