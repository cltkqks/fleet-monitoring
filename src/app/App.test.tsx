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

    expect(screen.getByRole('link', { name: '본문으로 건너뛰기' })).toHaveAttribute(
      'href',
      '#main-content',
    )
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: '주 내비게이션' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
    expect(screen.getByText('연결 상태:')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '전역 알림' })).toBeInTheDocument()
  })
})
