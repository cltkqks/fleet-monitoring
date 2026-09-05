import { render, screen } from '@testing-library/react'
import { VehicleStatusBadge } from './VehicleStatusBadge'

describe('VehicleStatusBadge', () => {
  it('exposes warning, critical, and offline with symbol and text', () => {
    const { rerender } = render(<VehicleStatusBadge health="warning" />)
    expect(screen.getByText('Warning')).toBeInTheDocument()
    expect(screen.getByText('▲')).toBeInTheDocument()

    rerender(<VehicleStatusBadge health="critical" />)
    expect(screen.getByText('Critical')).toBeInTheDocument()
    expect(screen.getByText('◆')).toBeInTheDocument()

    rerender(<VehicleStatusBadge health="offline" />)
    expect(screen.getByText('Offline')).toBeInTheDocument()
    expect(screen.getByText('○')).toBeInTheDocument()
  })
})
