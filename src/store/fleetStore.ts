import { useStore } from 'zustand'
import { createStore, type StoreApi } from 'zustand/vanilla'
import { applyFleetEventBatch } from '../domain/fleetReducer'
import type { Alert, FleetEventBatch, FleetSnapshot, OperationsItem, OperationsStatus, VehicleId } from '../domain/fleet'
import type {
  DemoScenarioTrigger,
  FleetRepository,
  FleetScenarioController,
  SendVehicleCommandInput,
} from '../repositories/FleetRepository'
import { MockFleetRepository } from '../repositories/MockFleetRepository'

export type FleetTransportStatus = 'stopped' | 'connecting' | 'live' | 'paused' | 'error'

export interface FleetTransportState {
  readonly status: FleetTransportStatus
  readonly lastBatchAt?: number
  readonly errorMessage?: string
}

export interface FleetUiState {
  readonly selectedVehicleId: VehicleId | null
  readonly acknowledgedAlertIds: readonly Alert['id'][]
}

export interface FleetStoreState {
  readonly domain: FleetSnapshot
  readonly transport: FleetTransportState
  readonly ui: FleetUiState
  readonly actions: {
    selectVehicle(vehicleId: VehicleId | null): void
    acknowledgeAlert(alertId: Alert['id']): void
    triggerScenario(trigger: DemoScenarioTrigger): void
    pauseSimulation(): void
    resumeSimulation(): void
    sendCommand(input: SendVehicleCommandInput): ReturnType<FleetRepository['sendCommand']>
    updateOperation(
      itemId: OperationsItem['id'],
      status: OperationsStatus,
    ): ReturnType<FleetRepository['updateOperation']>
  }
}

export type FleetStore = StoreApi<FleetStoreState>

export function createFleetStore(
  repository: FleetRepository,
  scenarioController?: FleetScenarioController,
): FleetStore {
  return createStore<FleetStoreState>()((set, get) => ({
    domain: repository.getSnapshot(),
    transport: { status: 'stopped' },
    ui: { selectedVehicleId: null, acknowledgedAlertIds: [] },
    actions: {
      selectVehicle: (vehicleId) => {
        if (vehicleId !== null && !get().domain.vehicles[vehicleId]) {
          throw new Error(`Cannot select unknown vehicle ${vehicleId}.`)
        }
        set((state) => ({ ui: { ...state.ui, selectedVehicleId: vehicleId } }))
      },
      acknowledgeAlert: (alertId) => {
        const exists = get().domain.alerts.some((alert) => alert.id === alertId)
        if (!exists) {
          return
        }
        set((state) => {
          if (state.ui.acknowledgedAlertIds.includes(alertId)) {
            return state
          }
          return {
            ui: {
              ...state.ui,
              acknowledgedAlertIds: [...state.ui.acknowledgedAlertIds, alertId],
            },
          }
        })
      },
      triggerScenario: (trigger) => {
        if (!scenarioController) {
          throw new Error('Demo scenario triggers are not available on this repository.')
        }
        scenarioController.triggerScenario(trigger)
      },
      pauseSimulation: () => {
        repository.stop()
        set((state) => ({
          transport: {
            status: 'paused',
            lastBatchAt: state.transport.lastBatchAt,
          },
        }))
      },
      resumeSimulation: () => {
        set((state) => ({
          transport: {
            status: 'connecting',
            lastBatchAt: state.transport.lastBatchAt,
          },
        }))
        try {
          repository.start()
          set((state) => ({
            transport: {
              status: 'live',
              lastBatchAt: state.transport.lastBatchAt,
            },
          }))
        } catch (error) {
          set((state) => ({
            transport: {
              status: 'error',
              lastBatchAt: state.transport.lastBatchAt,
              errorMessage: error instanceof Error ? error.message : 'Unknown connection error',
            },
          }))
        }
      },
      sendCommand: (input) => repository.sendCommand(input),
      updateOperation: (itemId, status) => repository.updateOperation(itemId, status),
    },
  }))
}

export interface FleetRuntime {
  mount(): () => void
  dispose(): void
}

export function createFleetRuntime(
  store: FleetStore,
  repository: FleetRepository,
): FleetRuntime {
  let mountCount = 0
  let unsubscribe: (() => void) | undefined

  const applyBatch = (batch: FleetEventBatch) => {
    store.setState((state) => {
      const domain = applyFleetEventBatch(state.domain, batch)
      const retainedAlertIds = new Set(domain.alerts.map((alert) => alert.id))
      const acknowledgedAlertIds = state.ui.acknowledgedAlertIds.filter((alertId) =>
        retainedAlertIds.has(alertId),
      )
      const ui =
        acknowledgedAlertIds.length === state.ui.acknowledgedAlertIds.length
          ? state.ui
          : { ...state.ui, acknowledgedAlertIds }

      return {
        domain,
        transport: {
          status: state.transport.status === 'paused' ? 'paused' : 'live',
          lastBatchAt: batch.occurredAt,
        },
        ui,
      }
    })
  }

  const stopTransport = () => {
    unsubscribe?.()
    unsubscribe = undefined
    repository.stop()
    store.setState({ transport: { status: 'stopped' } })
  }

  return {
    mount() {
      let active = true
      mountCount += 1
      if (mountCount === 1) {
        store.setState({ transport: { status: 'connecting' } })
        unsubscribe = repository.subscribe(applyBatch)
        try {
          repository.start()
          store.setState({ transport: { status: 'live' } })
        } catch (error) {
          unsubscribe()
          unsubscribe = undefined
          store.setState({
            transport: {
              status: 'error',
              errorMessage: error instanceof Error ? error.message : 'Unknown repository error',
            },
          })
        }
      }

      return () => {
        if (!active) {
          return
        }
        active = false
        if (mountCount === 0) {
          return
        }
        mountCount -= 1
        if (mountCount === 0) {
          stopTransport()
        }
      }
    },
    dispose() {
      mountCount = 0
      stopTransport()
    },
  }
}

export const mockFleetRepository = new MockFleetRepository()
export const fleetStore = createFleetStore(mockFleetRepository, mockFleetRepository)
export const fleetRuntime = createFleetRuntime(fleetStore, mockFleetRepository)

if (import.meta.env.DEV && typeof window !== 'undefined') {
  Object.defineProperty(window, '__fleetDiagnostics', {
    configurable: true,
    get: () => mockFleetRepository.getDiagnostics(),
  })
}

export function useFleetStore<T>(selector: (state: FleetStoreState) => T): T {
  return useStore(fleetStore, selector)
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => fleetRuntime.dispose())
}
