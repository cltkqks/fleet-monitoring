import { fireEvent, render, screen } from '@testing-library/react'
import { makeAlert, makeVehicle } from '../../test/vehicleFactory'
import { AlertHistory } from './AlertHistory'

const vehicles = [
  makeVehicle('vehicle-01'),
  makeVehicle('vehicle-03', { health: 'warning' }),
  makeVehicle('vehicle-05', { health: 'critical' }),
]

const alerts = [
  makeAlert('alert-info', {
    vehicleId: 'vehicle-01',
    priority: 'info',
    code: 'status-info',
    message: 'Haedam 01 started a test-district patrol.',
    occurredAt: 1,
  }),
  makeAlert('alert-warning', {
    vehicleId: 'vehicle-03',
    priority: 'warning',
    code: 'health-warning',
    message: 'Haedam 03 sensor signal is degraded.',
    occurredAt: 2,
  }),
  makeAlert('alert-critical', {
    vehicleId: 'vehicle-05',
    priority: 'critical',
    code: 'health-critical',
    message: 'Haedam 05 has a fault that needs immediate review.',
    occurredAt: 3,
  }),
]

describe('AlertHistory', () => {
  it('filters by priority and search, then resets to the full history', () => {
    const onSelectAlert = vi.fn()
    const onAcknowledge = vi.fn()
    render(
      <AlertHistory
        acknowledgedAlertIds={[]}
        alerts={alerts}
        onAcknowledge={onAcknowledge}
        onSelectAlert={onSelectAlert}
        vehicles={vehicles}
      />,
    )

    expect(screen.getByTestId('alert-filter-count')).toHaveTextContent('Showing 3 of 3')
    fireEvent.click(screen.getByTestId('alert-priority-filter-critical'))
    expect(screen.getByTestId('alert-history-row-alert-critical')).toBeInTheDocument()
    expect(screen.queryByTestId('alert-history-row-alert-warning')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Alert search'), { target: { value: 'no-such-alert' } })
    expect(screen.getByTestId('alert-history-empty')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }))
    expect(screen.getByLabelText('Alert search')).toHaveValue('')
    expect(screen.getByTestId('alert-filter-count')).toHaveTextContent('Showing 3 of 3')
    expect(screen.getByLabelText('Alert search')).toHaveFocus()
  })

  it('selects a vehicle from a history row and can acknowledge it', () => {
    const onSelectAlert = vi.fn()
    const onAcknowledge = vi.fn()
    render(
      <AlertHistory
        acknowledgedAlertIds={[]}
        alerts={alerts}
        onAcknowledge={onAcknowledge}
        onSelectAlert={onSelectAlert}
        vehicles={vehicles}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Haedam 05/ }))
    expect(onSelectAlert).toHaveBeenCalledWith(alerts[2])
    fireEvent.click(screen.getAllByRole('button', { name: 'Acknowledge' })[0])
    expect(onAcknowledge).toHaveBeenCalled()
  })

  it('keeps category and acknowledgement filters in the advanced section', () => {
    render(
      <AlertHistory
        acknowledgedAlertIds={['alert-warning']}
        alerts={alerts}
        onAcknowledge={vi.fn()}
        onSelectAlert={vi.fn()}
        vehicles={vehicles}
      />,
    )

    fireEvent.click(screen.getByText('More filters'))
    fireEvent.click(screen.getByTestId('alert-status-filter-new'))
    expect(screen.getByText('More filters · active')).toBeInTheDocument()
    expect(screen.getByTestId('alert-filter-count')).toHaveTextContent('Showing 2 of 3')
    expect(screen.queryByTestId('alert-history-row-alert-warning')).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId('alert-category-filter-health-critical'))
    expect(screen.getByTestId('alert-filter-count')).toHaveTextContent('Showing 1 of 3')
    expect(screen.getByTestId('alert-history-row-alert-critical')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('alert-status-filter-acknowledged'))
    expect(screen.getByTestId('alert-filter-count')).toHaveTextContent('Showing 0 of 3')
    expect(screen.getByTestId('alert-history-empty')).toBeInTheDocument()
  })
})
