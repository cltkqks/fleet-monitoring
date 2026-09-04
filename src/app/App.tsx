import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './AppLayout'
import { ErrorBoundary } from './ErrorBoundary'
import { FleetPage } from '../pages/FleetPage'
import { InsightsPage } from '../pages/InsightsPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { OperationsPage } from '../pages/OperationsPage'

export function App() {
  return (
    <ErrorBoundary>
      <AppLayout>
        <Routes>
          <Route path="/" element={<Navigate to="/fleet" replace />} />
          <Route path="/fleet" element={<FleetPage />} />
          <Route path="/insights" element={<InsightsPage />} />
          <Route path="/operations" element={<OperationsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AppLayout>
    </ErrorBoundary>
  )
}
