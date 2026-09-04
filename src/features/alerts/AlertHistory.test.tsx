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
    message: '해담 01 차량이 시험 구역 순찰을 시작했습니다.',
    occurredAt: 1,
  }),
  makeAlert('alert-warning', {
    vehicleId: 'vehicle-03',
    priority: 'warning',
    code: 'health-warning',
    message: '해담 03 센서 신호가 저하되었습니다.',
    occurredAt: 2,
  }),
  makeAlert('alert-critical', {
    vehicleId: 'vehicle-05',
    priority: 'critical',
    code: 'health-critical',
    message: '해담 05에 즉시 확인이 필요한 이상이 있습니다.',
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

    expect(screen.getByTestId('alert-filter-count')).toHaveTextContent('3건 중 3건 표시')
    fireEvent.click(screen.getByTestId('alert-priority-filter-critical'))
    expect(screen.getByTestId('alert-history-row-alert-critical')).toBeInTheDocument()
    expect(screen.queryByTestId('alert-history-row-alert-warning')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('알림 검색'), { target: { value: '없는알림' } })
    expect(screen.getByTestId('alert-history-empty')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '필터 초기화' }))
    expect(screen.getByLabelText('알림 검색')).toHaveValue('')
    expect(screen.getByTestId('alert-filter-count')).toHaveTextContent('3건 중 3건 표시')
    expect(screen.getByLabelText('알림 검색')).toHaveFocus()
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

    fireEvent.click(screen.getByRole('button', { name: /해담 05/ }))
    expect(onSelectAlert).toHaveBeenCalledWith(alerts[2])
    fireEvent.click(screen.getAllByRole('button', { name: '확인' })[0])
    expect(onAcknowledge).toHaveBeenCalled()
  })
})
