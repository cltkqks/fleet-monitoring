import { screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MockFleetRepository } from '../repositories/MockFleetRepository'
import { createFleetApp } from '../store/createFleetApp'
import { renderWithFleetApp } from '../test/renderWithFleetApp'
import { App } from './App'

const START = Date.UTC(2026, 7, 30, 10, 0, 0)

describe('App shell', () => {
  it('renders landmarks, navigation, and the global status surfaces', () => {
    renderWithFleetApp(
      <MemoryRouter initialEntries={['/fleet']}>
        <App />
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main-content',
    )
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
    expect(screen.getByText('Connection:')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Global alerts' })).toBeInTheDocument()
    expect(screen.getByTestId('mock-demo-controls')).toBeInTheDocument()
    expect(screen.getByTestId('stream-toggle')).toHaveTextContent('Pause live')
  })

  it('hides mock demo controls and pause when the composed app has no mock capabilities', () => {
    const repository = new MockFleetRepository({
      seed: 'no-demo',
      clock: { now: () => START },
    })
    const app = createFleetApp({ repository })

    renderWithFleetApp(
      <MemoryRouter initialEntries={['/fleet']}>
        <App />
      </MemoryRouter>,
      { app },
    )

    expect(screen.queryByTestId('mock-demo-controls')).not.toBeInTheDocument()
    expect(screen.queryByTestId('stream-toggle')).not.toBeInTheDocument()
    expect(screen.getByTestId('fleet-map')).toBeInTheDocument()
  })
})
