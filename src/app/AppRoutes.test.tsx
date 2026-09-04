import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { App } from './App'

function renderRoute(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('application routes', () => {
  it('redirects the root route to fleet monitoring', () => {
    renderRoute('/')

    expect(screen.getByRole('heading', { level: 1, name: '함대 관제 개요' })).toBeInTheDocument()
  })

  it.each([['/operations', '운영']])('renders the %s operations workspace instead of a placeholder', (path, heading) => {
    renderRoute(path)

    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    expect(screen.getByTestId('operations-schedule')).toBeInTheDocument()
    expect(screen.queryByText('이 화면의 기능은 아직 구현되지 않았습니다.')).not.toBeInTheDocument()
  })

  it('renders the insights analytics workspace instead of a placeholder', () => {
    renderRoute('/insights')

    expect(screen.getByRole('heading', { level: 1, name: '알림·분석' })).toBeInTheDocument()
    expect(screen.getByTestId('fleet-charts')).toBeInTheDocument()
    expect(screen.getByTestId('alert-history')).toBeInTheDocument()
    expect(screen.queryByText('이 화면의 기능은 아직 구현되지 않았습니다.')).not.toBeInTheDocument()
  })

  it('renders the fleet monitoring map instead of a placeholder', () => {
    renderRoute('/fleet')

    expect(screen.getByRole('heading', { level: 1, name: '함대 관제 개요' })).toBeInTheDocument()
    expect(screen.getByTestId('fleet-map')).toBeInTheDocument()
    expect(screen.queryByText('이 화면의 기능은 아직 구현되지 않았습니다.')).not.toBeInTheDocument()
  })

  it('renders a helpful not-found page for unknown routes', () => {
    renderRoute('/does-not-exist')

    expect(
      screen.getByRole('heading', { level: 1, name: '요청한 화면을 찾을 수 없습니다.' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '관제로 돌아가기' })).toHaveAttribute('href', '/fleet')
  })
})
