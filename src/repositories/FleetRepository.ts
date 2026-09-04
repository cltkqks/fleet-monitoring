import type {
  FleetEventBatch,
  FleetSnapshot,
  OperationsItem,
  OperationsStatus,
  VehicleCommand,
  VehicleCommandKind,
  VehicleId,
} from '../domain/fleet'

export interface Clock {
  now(): number
}

export interface IntervalScheduler {
  setInterval(handler: () => void, intervalMs: number): ReturnType<typeof setInterval>
  clearInterval(handle: ReturnType<typeof setInterval>): void
}

export const systemClock: Clock = {
  now: () => Date.now(),
}

export const systemIntervalScheduler: IntervalScheduler = {
  setInterval: (handler, intervalMs) => globalThis.setInterval(handler, intervalMs),
  clearInterval: (handle) => globalThis.clearInterval(handle),
}

export interface SendVehicleCommandInput {
  readonly vehicleId: VehicleId
  readonly kind: VehicleCommandKind
}

export interface FleetRepository {
  getSnapshot(): FleetSnapshot
  subscribe(listener: (batch: FleetEventBatch) => void): () => void
  start(): void
  stop(): void
  isRunning(): boolean
  getIntervalMs(): number
  setIntervalMs(intervalMs: number): void
  sendCommand(input: SendVehicleCommandInput): VehicleCommand
  updateOperation(itemId: OperationsItem['id'], status: OperationsStatus): OperationsItem
}

export type DemoScenarioTrigger =
  | { readonly type: 'normal'; readonly vehicleId?: VehicleId }
  | { readonly type: 'warning'; readonly vehicleId?: VehicleId }
  | { readonly type: 'critical-alert'; readonly vehicleId?: VehicleId }
  | { readonly type: 'offline'; readonly vehicleId?: VehicleId }
  | {
      readonly type: 'command-success' | 'command-failure'
      readonly vehicleId?: VehicleId
      readonly commandKind?: VehicleCommandKind
    }

export interface FleetScenarioController {
  triggerScenario(trigger: DemoScenarioTrigger): VehicleCommand | undefined
  advanceOneTick(): void
}
