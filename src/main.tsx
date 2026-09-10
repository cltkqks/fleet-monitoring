import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './app/App'
import { createMockFleetApp } from './app/createMockFleetApp'
import { installFleetAppDiagnostics } from './store/createFleetApp'
import { FleetAppProvider } from './store/FleetAppProvider'
import './styles/tokens.css'
import './styles/global.css'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Application root element was not found.')
}

const fleetApp = createMockFleetApp()
installFleetAppDiagnostics(fleetApp)

if (import.meta.hot) {
  import.meta.hot.dispose(() => fleetApp.runtime.dispose())
}

createRoot(rootElement).render(
  <StrictMode>
    <FleetAppProvider app={fleetApp}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </FleetAppProvider>
  </StrictMode>,
)
