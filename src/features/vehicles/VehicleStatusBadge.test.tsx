import { render, screen } from '@testing-library/react'
import { VehicleStatusBadge } from './VehicleStatusBadge'

describe('VehicleStatusBadge', () => {
  it('exposes warning, critical, and offline with symbol and text', () => {
    const { rerender } = render(<VehicleStatusBadge health="warning" />)
    expect(screen.getByText('주의')).toBeInTheDocument()
    expect(screen.getByText('▲')).toBeInTheDocument()

    rerender(<VehicleStatusBadge health="critical" />)
    expect(screen.getByText('심각')).toBeInTheDocument()
    expect(screen.getByText('◆')).toBeInTheDocument()

    rerender(<VehicleStatusBadge health="offline" />)
    expect(screen.getByText('오프라인')).toBeInTheDocument()
    expect(screen.getByText('○')).toBeInTheDocument()
  })
})
