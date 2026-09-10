import { screen } from '@testing-library/react'
import { App } from './App'
import { renderWithFleetApp } from '../test/renderWithFleetApp'

function renderRoute(path: string) {
  return renderWithFleetApp(<App />, { path })
}

describe('application routes', () => {
  it('redirects the root route to fleet monitoring', () => {
    renderRoute('/')

    expect(screen.getByRole('heading', { level: 1, name: 'Fleet overview' })).toBeInTheDocument()
  })

  it.each([['/operations', 'Operations']])('renders the %s operations workspace instead of a placeholder', (path, heading) => {
    renderRoute(path)

    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    expect(screen.getByTestId('operations-schedule')).toBeInTheDocument()
    expect(screen.queryByText('This screen’s features are not implemented yet.')).not.toBeInTheDocument()
  })

  it('renders the insights analytics workspace instead of a placeholder', () => {
    renderRoute('/insights')

    expect(screen.getByRole('heading', { level: 1, name: 'Alerts & analytics' })).toBeInTheDocument()
    expect(screen.getByTestId('fleet-charts')).toBeInTheDocument()
    expect(screen.getByTestId('alert-history')).toBeInTheDocument()
    expect(screen.getByTestId('stream-toggle')).toHaveTextContent('Pause live')
    expect(screen.queryByText('This screen’s features are not implemented yet.')).not.toBeInTheDocument()
  })

  it('renders the fleet monitoring map instead of a placeholder', () => {
    renderRoute('/fleet')

    expect(screen.getByRole('heading', { level: 1, name: 'Fleet overview' })).toBeInTheDocument()
    expect(screen.getByTestId('fleet-map')).toBeInTheDocument()
    expect(screen.getByTestId('mock-demo-controls')).toBeInTheDocument()
    expect(screen.queryByText('This screen’s features are not implemented yet.')).not.toBeInTheDocument()
  })

  it('renders a helpful not-found page for unknown routes', () => {
    renderRoute('/does-not-exist')

    expect(
      screen.getByRole('heading', { level: 1, name: 'That screen could not be found.' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to fleet' })).toHaveAttribute('href', '/fleet')
  })
})
