import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useStore } from 'zustand'
import { MockFleetRepository } from '../../repositories/MockFleetRepository'
import { createFleetRuntime, createFleetStore } from '../../store/fleetStore'
import { selectAlerts, selectAnalytics, selectVehicles } from '../../store/selectors'
import { LiveAlertBanner } from './LiveAlertBanner'
import { AlertHistory } from './AlertHistory'

const START = Date.UTC(2026, 7, 30, 10, 0, 0)

function FlowHarness({
  store,
}: {
  store: ReturnType<typeof createFleetStore>
}) {
  const alerts = useStore(store, selectAlerts)
  const vehicles = useStore(store, selectVehicles)
  const acknowledgedAlertIds = useStore(store, (state) => state.ui.acknowledgedAlertIds)
  const selectVehicle = useStore(store, (state) => state.actions.selectVehicle)
  const acknowledgeAlert = useStore(store, (state) => state.actions.acknowledgeAlert)

  return (
    <MemoryRouter>
      <LiveAlertBanner
        acknowledgedAlertIds={acknowledgedAlertIds}
        alerts={alerts}
        onAcknowledge={acknowledgeAlert}
        onSelectVehicle={selectVehicle}
        vehicles={vehicles}
      />
      <AlertHistory
        acknowledgedAlertIds={acknowledgedAlertIds}
        alerts={alerts}
        onAcknowledge={acknowledgeAlert}
        onSelectAlert={(alert) => selectVehicle(alert.vehicleId)}
        vehicles={vehicles}
      />
    </MemoryRouter>
  )
}

describe('alert and analytics cross-feature flow', () => {
  it('inserts one history row, announces the live event once, and keeps vehicleId/timestamp aligned', () => {
    let now = START
    const repository = new MockFleetRepository({
      seed: 'alert-flow',
      clock: { now: () => now },
    })
    const store = createFleetStore(repository, { scenarioController: repository })
    const runtime = createFleetRuntime(store, repository)
    const cleanup = runtime.mount()
    const historyBefore = store.getState().domain.alerts.length
    const analytics = selectAnalytics(store.getState())
    render(<FlowHarness store={store} />)

    expect(screen.getByTestId('live-alert-banner')).toHaveAttribute('data-live-count', '0')
    expect(screen.getByTestId('alert-filter-count')).toHaveTextContent(`Showing ${historyBefore} of ${historyBefore}`)

    now += 500
    act(() => {
      repository.triggerScenario({ type: 'critical-alert', vehicleId: 'vehicle-01' })
    })

    const state = store.getState()
    const raised = state.domain.alerts.at(-1)
    const vehicle = state.domain.vehicles['vehicle-01']
    const sample = state.domain.analytics.at(-1)

    expect(raised?.vehicleId).toBe('vehicle-01')
    expect(raised?.occurredAt).toBe(now)
    expect(vehicle?.health).toBe('critical')
    expect(vehicle?.lastUpdatedAt).toBe(now)
    expect(sample?.recordedAt).toBe(now)
    expect(sample?.healthCounts.critical).toBeGreaterThan(
      analytics.at(-1)?.healthCounts.critical ?? 0,
    )
    expect(state.domain.alerts).toHaveLength(historyBefore + 1)
    expect(screen.getByTestId('live-alert-banner')).toHaveAttribute('data-live-count', '1')
    expect(screen.getAllByTestId(`alert-history-row-${raised?.id}`)).toHaveLength(1)
    expect(screen.getByTestId(`live-alert-item-${raised?.id}`)).toBeInTheDocument()

    const raisedRow = screen.getByTestId(`alert-history-row-${raised?.id}`)
    fireEvent.click(within(raisedRow).getByRole('button', { name: 'Acknowledge' }))
    expect(screen.getByTestId('live-alert-banner')).toHaveAttribute('data-live-count', '0')
    expect(within(raisedRow).getByTestId(`alert-status-${raised?.id}`)).toHaveTextContent(
      'Acknowledged',
    )

    cleanup()
  })
})
