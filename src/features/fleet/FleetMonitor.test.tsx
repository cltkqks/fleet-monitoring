import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useStore } from 'zustand'
import type { Vehicle } from '../../domain/fleet'
import { MockFleetRepository } from '../../repositories/MockFleetRepository'
import { createFleetRuntime, createFleetStore } from '../../store/fleetStore'
import {
  EMPTY_FLEET_SUMMARY,
  selectFleetSummary,
  selectSelectedTrail,
  selectSelectedVehicle,
  selectSelectedVehicleId,
  selectServiceArea,
  selectTransport,
  selectVehicles,
} from '../../store/selectors'
import { fakeMaps } from '../../test/maplibre-gl.stub'
import { makeVehicle } from '../../test/vehicleFactory'
import { FleetMonitor } from './FleetMonitor'

const START = Date.UTC(2026, 7, 30, 10, 0, 0)

function MonitorHarness({
  store,
}: {
  store: ReturnType<typeof createFleetStore>
}) {
  const vehicles = useStore(store, selectVehicles)
  const summary = useStore(store, selectFleetSummary)
  const selectedVehicle = useStore(store, selectSelectedVehicle)
  const selectedVehicleId = useStore(store, selectSelectedVehicleId)
  const trail = useStore(store, selectSelectedTrail)
  const serviceArea = useStore(store, selectServiceArea)
  const transport = useStore(store, selectTransport)
  const selectVehicle = useStore(store, (state) => state.actions.selectVehicle)

  return (
    <FleetMonitor
      onSelectVehicle={selectVehicle}
      selectedVehicle={selectedVehicle}
      selectedVehicleId={selectedVehicleId}
      serviceArea={serviceArea}
      summary={summary}
      trail={trail}
      transportStatus={transport.status}
      vehicles={vehicles}
    />
  )
}

describe('FleetMonitor', () => {
  beforeEach(() => {
    fakeMaps.length = 0
    vi.useRealTimers()
  })

  it('renders four status treatments and selects the same vehicle from the list', async () => {
    const repository = new MockFleetRepository({
      seed: 'map-selection',
      clock: { now: () => START },
    })
    const store = createFleetStore(repository)
    render(<MonitorHarness store={store} />)
    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByTestId('fleet-map')).toHaveAttribute('data-vehicle-count', '12')
    expect(screen.queryByTestId('mock-demo-controls')).not.toBeInTheDocument()
    expect(screen.getByTestId('vehicle-list').querySelectorAll('tbody tr')).toHaveLength(12)
    expect(screen.getByTestId('vehicle-row-vehicle-03')).toHaveAttribute('data-health', 'warning')
    expect(screen.getByTestId('vehicle-row-vehicle-05')).toHaveAttribute('data-health', 'critical')
    expect(screen.getByTestId('vehicle-row-vehicle-07')).toHaveAttribute('data-health', 'offline')
    expect(screen.getByTestId('vehicle-row-vehicle-01')).toHaveAttribute('data-health', 'normal')

    screen.getByTestId('vehicle-row-vehicle-01').focus()
    fireEvent.keyDown(screen.getByTestId('vehicle-row-vehicle-01'), { key: 'Enter' })
    expect(store.getState().ui.selectedVehicleId).toBe('vehicle-01')
    screen.getByTestId('vehicle-row-vehicle-02').focus()
    fireEvent.keyDown(screen.getByTestId('vehicle-row-vehicle-02'), { key: ' ' })
    expect(store.getState().ui.selectedVehicleId).toBe('vehicle-02')

    fireEvent.click(screen.getByTestId('vehicle-row-vehicle-05'))

    const panel = screen.getByTestId('selected-vehicle-panel')
    expect(within(panel).getByText('vehicle-05')).toBeInTheDocument()
    expect(within(panel).getByText(/Critical/)).toBeInTheDocument()
    expect(store.getState().ui.selectedVehicleId).toBe('vehicle-05')

    fireEvent.keyDown(screen.getByTestId('vehicle-list'), { key: 'ArrowDown' })
    expect(store.getState().ui.selectedVehicleId).toBe('vehicle-06')
    expect(screen.getByTestId('selected-vehicle-panel')).toHaveTextContent('vehicle-06')
  })

  it('seeds the most urgent vehicle once when Fleet opens with no selection', async () => {
    const repository = new MockFleetRepository({
      seed: 'map-selection',
      clock: { now: () => START },
    })
    const store = createFleetStore(repository)
    render(<MonitorHarness store={store} />)
    await act(async () => {
      await Promise.resolve()
    })

    expect(store.getState().ui.selectedVehicleId).toBe('vehicle-05')
    expect(screen.getByTestId('selected-vehicle-panel')).toHaveTextContent('vehicle-05')
    expect(screen.getByTestId('selected-vehicle-panel')).toHaveTextContent(/Critical/)

    fireEvent.keyDown(screen.getByTestId('vehicle-list'), { key: 'Escape' })
    expect(store.getState().ui.selectedVehicleId).toBeNull()
    expect(screen.getByText(/Select a map marker or list row/)).toBeInTheDocument()
  })

  it('keeps KPI totals identical to the domain selector', async () => {
    const repository = new MockFleetRepository({
      seed: 'map-selection',
      clock: { now: () => START },
    })
    const store = createFleetStore(repository)
    render(<MonitorHarness store={store} />)
    const summary = selectFleetSummary(store.getState())

    expect(screen.getByTestId('kpi-total')).toHaveTextContent(String(summary.total))
    expect(screen.getByTestId('kpi-count-normal')).toHaveTextContent(String(summary.health.normal))
    expect(screen.getByTestId('kpi-count-warning')).toHaveTextContent(String(summary.health.warning))
    expect(screen.getByTestId('kpi-count-critical')).toHaveTextContent(String(summary.health.critical))
    expect(screen.getByTestId('kpi-count-offline')).toHaveTextContent(String(summary.health.offline))
    expect(screen.getByTestId('kpi-motion-moving')).toHaveTextContent(String(summary.motion.moving))
    expect(screen.getByTestId('kpi-motion-idle')).toHaveTextContent(String(summary.motion.idle))
    expect(summary.health.normal + summary.health.warning + summary.health.critical + summary.health.offline).toBe(
      summary.total,
    )
    expect(summary.motion.moving + summary.motion.idle).toBe(summary.total)

    store.getState().actions.selectVehicle('vehicle-05')
    expect(screen.getByTestId('kpi-total')).toHaveTextContent(String(summary.total))
  })

  it('keeps the selected vehicle when switching between map and vehicles views', () => {
    const repository = new MockFleetRepository({ seed: 'mobile-view', clock: { now: () => START } })
    const store = createFleetStore(repository)
    const { container } = render(<MonitorHarness store={store} />)
    const workspace = container.querySelector('[data-fleet-workspace]')

    expect(workspace).toHaveAttribute('data-mobile-view', 'map')
    fireEvent.click(screen.getByText('Vehicles', { exact: true }))
    expect(workspace).toHaveAttribute('data-mobile-view', 'vehicles')
    fireEvent.click(screen.getByTestId('vehicle-row-vehicle-01'))
    expect(store.getState().ui.selectedVehicleId).toBe('vehicle-01')

    fireEvent.click(screen.getByText('Map', { exact: true }))
    expect(workspace).toHaveAttribute('data-mobile-view', 'map')
    expect(store.getState().ui.selectedVehicleId).toBe('vehicle-01')

    fireEvent.click(screen.getByText('Vehicles', { exact: true }))
    expect(workspace).toHaveAttribute('data-mobile-view', 'vehicles')
    expect(screen.getByTestId('vehicle-row-vehicle-01')).toHaveAttribute('data-selected', 'true')
    expect(screen.getByTestId('selected-vehicle-panel')).toHaveTextContent('vehicle-01')
  })

  it('combines search and status filters, reports counts, and resets focus to search', async () => {
    const repository = new MockFleetRepository({
      seed: 'map-selection',
      clock: { now: () => START },
    })
    const store = createFleetStore(repository)
    render(<MonitorHarness store={store} />)
    await act(async () => {
      await Promise.resolve()
    })
    fireEvent.keyDown(screen.getByTestId('vehicle-list'), { key: 'Escape' })

    fireEvent.click(screen.getByTestId('health-filter-warning'))
    expect(screen.getByTestId('vehicle-filter-count')).toHaveTextContent(
      'Showing 2 of 12 on list and map',
    )
    expect(screen.getByTestId('vehicle-list').querySelectorAll('tbody tr')).toHaveLength(2)
    expect(screen.getByTestId('fleet-map')).toHaveAttribute('data-vehicle-count', '2')

    fireEvent.change(screen.getByLabelText('Vehicle search'), { target: { value: 'Haedam 09' } })
    expect(screen.getByTestId('vehicle-row-vehicle-09')).toBeInTheDocument()
    expect(screen.queryByTestId('vehicle-row-vehicle-03')).not.toBeInTheDocument()
    expect(screen.getByTestId('vehicle-filter-count')).toHaveTextContent(
      'Showing 1 of 12 on list and map',
    )
    expect(screen.getByTestId('fleet-map')).toHaveAttribute('data-vehicle-count', '1')

    fireEvent.change(screen.getByLabelText('Vehicle search'), { target: { value: 'no-such-vehicle' } })
    expect(screen.getByTestId('vehicle-list-empty')).toHaveTextContent('No vehicles match the search and status filters.')

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }))
    expect(screen.getByLabelText('Vehicle search')).toHaveFocus()
    expect(screen.getByTestId('vehicle-list').querySelectorAll('tbody tr')).toHaveLength(12)
  })

  it('keeps map and detail selection when a filter hides the selected row', async () => {
    const repository = new MockFleetRepository({
      seed: 'map-selection',
      clock: { now: () => START },
    })
    const store = createFleetStore(repository)
    render(<MonitorHarness store={store} />)

    fireEvent.click(screen.getByTestId('vehicle-row-vehicle-01'))
    fireEvent.click(screen.getByTestId('kpi-health-warning'))

    expect(store.getState().ui.selectedVehicleId).toBe('vehicle-01')
    expect(screen.getByTestId('selected-vehicle-panel')).toHaveTextContent('vehicle-01')
    expect(screen.getByTestId('selected-hidden-notice')).toHaveTextContent('Haedam 01')
    expect(screen.getByTestId('selected-hidden-notice')).toHaveTextContent('marker remains on the map')
    expect(screen.getByTestId('fleet-map')).toHaveAttribute('data-vehicle-count', '3')
    expect(
      screen.getByText(/Haedam autonomous driving test district · showing 2 of 12 · selected kept on map/),
    ).toBeInTheDocument()
    expect(screen.queryByTestId('vehicle-row-vehicle-01')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters to show it in the list' }))
    expect(screen.getByTestId('vehicle-row-vehicle-01')).toHaveAttribute('data-selected', 'true')
    expect(screen.getByLabelText('Vehicle search')).toHaveFocus()
  })

  it('updates live coordinates, last updated, and the selected trail from repository ticks', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(START)
    let now = START
    const repository = new MockFleetRepository({
      seed: 'map-live',
      clock: { now: () => now },
      scheduler: {
        setInterval: (handler, interval) => setInterval(handler, interval),
        clearInterval: (handle) => clearInterval(handle),
      },
    })
    const store = createFleetStore(repository)
    const runtime = createFleetRuntime(store, repository)
    const stop = runtime.mount()
    render(<MonitorHarness store={store} />)
    await act(async () => {
      await Promise.resolve()
    })

    const before = screen.getByTestId('vehicle-row-vehicle-01').getAttribute('data-latitude')
    const updatedBefore = screen.getByTestId('vehicle-row-vehicle-01').getAttribute('data-last-updated')
    store.getState().actions.selectVehicle('vehicle-01')
    const trailBefore = Number(screen.getByTestId('fleet-map').getAttribute('data-trail-length'))
    const offlineUpdatedBefore = screen
      .getByTestId('vehicle-row-vehicle-07')
      .getAttribute('data-last-updated')

    now += 1_000
    await vi.advanceTimersByTimeAsync(1_000)
    now += 1_000
    await vi.advanceTimersByTimeAsync(1_000)

    const after = screen.getByTestId('vehicle-row-vehicle-01').getAttribute('data-latitude')
    const updatedAfter = screen.getByTestId('vehicle-row-vehicle-01').getAttribute('data-last-updated')
    const offlineBefore = screen.getByTestId('vehicle-row-vehicle-07').getAttribute('data-latitude')
    now += 1_000
    await vi.advanceTimersByTimeAsync(1_000)
    const offlineAfter = screen.getByTestId('vehicle-row-vehicle-07').getAttribute('data-latitude')
    const offlineUpdatedAfter = screen
      .getByTestId('vehicle-row-vehicle-07')
      .getAttribute('data-last-updated')
    const trailAfter = Number(screen.getByTestId('fleet-map').getAttribute('data-trail-length'))

    expect(after).not.toBe(before)
    expect(updatedAfter).not.toBe(updatedBefore)
    expect(screen.getByTestId('selected-last-updated')).not.toHaveTextContent('updates stopped')
    expect(offlineAfter).toBe(offlineBefore)
    expect(offlineUpdatedAfter).toBe(offlineUpdatedBefore)
    expect(screen.getByTestId('vehicle-row-vehicle-07')).toHaveAttribute('data-stale', 'true')
    expect(trailAfter).toBeGreaterThan(trailBefore)
    expect(screen.getByTestId('selected-vehicle-panel')).toHaveTextContent('Battery')
    expect(screen.getByTestId('selected-vehicle-panel')).toHaveTextContent('LiDAR')
    stop()
  })

  it('shows empty and loading treatments and drops invalid coordinates', async () => {
    const repository = new MockFleetRepository({
      seed: 'map-empty',
      clock: { now: () => START },
    })
    const store = createFleetStore(repository)
    const { rerender, unmount } = render(
      <FleetMonitor
        onSelectVehicle={() => {}}
        selectedVehicleId={null}
        serviceArea={store.getState().domain.serviceArea}
        summary={EMPTY_FLEET_SUMMARY}
        trail={[]}
        transportStatus="connecting"
        vehicles={[]}
      />,
    )

    expect(screen.getByTestId('map-loading')).toBeInTheDocument()
    expect(screen.getByTestId('vehicle-list-loading')).toBeInTheDocument()

    const invalid: Vehicle = makeVehicle('vehicle-99', {
      latitude: Number.NaN,
      longitude: 127,
    })
    rerender(
      <FleetMonitor
        onSelectVehicle={() => {}}
        selectedVehicleId={null}
        serviceArea={store.getState().domain.serviceArea}
        summary={EMPTY_FLEET_SUMMARY}
        trail={[]}
        transportStatus="live"
        vehicles={[invalid]}
      />,
    )
    await act(async () => {
      await Promise.resolve()
    })
    expect(screen.getByTestId('fleet-map')).toHaveAttribute('data-vehicle-count', '0')
    expect(screen.getByText(/skipped invalid coordinates 1/)).toBeInTheDocument()

    rerender(
      <FleetMonitor
        onSelectVehicle={() => {}}
        selectedVehicleId={null}
        serviceArea={store.getState().domain.serviceArea}
        summary={EMPTY_FLEET_SUMMARY}
        trail={[]}
        transportStatus="live"
        vehicles={[]}
      />,
    )
    await act(async () => {
      await Promise.resolve()
    })
    expect(screen.getByTestId('map-empty')).toBeInTheDocument()
    expect(screen.getByTestId('vehicle-list-empty')).toBeInTheDocument()

    const map = fakeMaps.at(-1)
    unmount()
    expect(map?.remove).toHaveBeenCalled()
  })

  it('returns focus to the list after clearing selection with Escape', async () => {
    const repository = new MockFleetRepository({
      seed: 'map-selection',
      clock: { now: () => START },
    })
    const store = createFleetStore(repository)
    render(<MonitorHarness store={store} />)

    fireEvent.click(screen.getByTestId('vehicle-row-vehicle-05'))
    fireEvent.keyDown(screen.getByTestId('vehicle-list'), { key: 'Escape' })
    expect(store.getState().ui.selectedVehicleId).toBeNull()
    expect(screen.getByTestId('vehicle-list')).toHaveFocus()
  })
})
