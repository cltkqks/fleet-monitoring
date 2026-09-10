import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useStore } from 'zustand'
import { MockFleetRepository } from '../../repositories/MockFleetRepository'
import { createFleetRuntime, createFleetStore } from '../../store/fleetStore'
import { selectAlerts, selectCommands, selectVehicles } from '../../store/selectors'
import { VehicleCommandPanel } from './VehicleCommandPanel'

const START = Date.UTC(2026, 7, 30, 10, 0, 0)

function CommandHarness({
  store,
}: {
  store: ReturnType<typeof createFleetStore>
}) {
  const vehicles = useStore(store, selectVehicles)
  const commands = useStore(store, selectCommands)
  const vehicle = vehicles.find((item) => item.id === 'vehicle-01')
  const sendCommand = useStore(store, (state) => state.actions.sendCommand)

  if (!vehicle) {
    throw new Error('vehicle-01 is required')
  }

  return (
    <MemoryRouter>
      <VehicleCommandPanel commands={commands} onSendCommand={sendCommand} vehicle={vehicle} />
    </MemoryRouter>
  )
}

describe('command outcome flow', () => {
  it('transitions queued to succeeded and writes speed 0 plus a command alert', () => {
    let now = START
    const repository = new MockFleetRepository({
      seed: 'command-flow',
      clock: { now: () => now },
    })
    const store = createFleetStore(repository, { scenarioController: repository })
    const runtime = createFleetRuntime(store, repository)
    const cleanup = runtime.mount()
    store.getState().actions.selectVehicle('vehicle-01')
    render(<CommandHarness store={store} />)

    fireEvent.click(screen.getByRole('button', { name: 'Haedam 01 Emergency stop (simulation)' }))
    expect(screen.getByRole('dialog', { name: 'Confirm high-risk mock command' })).toBeInTheDocument()
    expect(screen.getByTestId('command-status-empty')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Execute' }))
    expect(screen.getByTestId('command-status')).toHaveAttribute('data-status', 'queued')

    now += 1_000
    act(() => {
      repository.advanceOneTick()
    })
    expect(screen.getByTestId('command-status')).toHaveAttribute('data-status', 'sent')

    now += 1_000
    act(() => {
      repository.advanceOneTick()
    })

    const vehicle = store.getState().domain.vehicles['vehicle-01']
    const alert = selectAlerts(store.getState()).at(-1)
    expect(screen.getByTestId('command-status')).toHaveAttribute('data-status', 'succeeded')
    expect(screen.getByTestId('command-history')).toBeInTheDocument()
    expect(vehicle?.telemetry.speedKph).toBe(0)
    expect(vehicle?.commandHold).toBe('stopped')
    expect(alert?.code).toBe('command-applied')
    expect(alert?.vehicleId).toBe('vehicle-01')

    now += 1_000
    act(() => {
      repository.advanceOneTick()
    })
    expect(store.getState().domain.vehicles['vehicle-01']?.telemetry.speedKph).toBe(0)
    cleanup()
  })
})
