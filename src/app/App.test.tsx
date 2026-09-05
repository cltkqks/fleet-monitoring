import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { App } from './App'

describe('App shell', () => {
  it('renders landmarks, navigation, and the global status surfaces', () => {
    render(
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
  })
})
