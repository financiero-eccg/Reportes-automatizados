import { useClientStore } from './store/clientStore'
import { ClientGrid } from './components/dashboard/ClientGrid'
import { SchemaConfigurator } from './components/schema/SchemaConfigurator'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { ReportPage } from './pages/ReportPage'

const isReportRoute = window.location.pathname.startsWith('/report')

export default function App() {
  const { activeView } = useClientStore()

  if (isReportRoute) {
    return (
      <ErrorBoundary>
        <ReportPage />
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary>
      {activeView === 'dashboard' ? <ClientGrid /> : <SchemaConfigurator />}
    </ErrorBoundary>
  )
}
