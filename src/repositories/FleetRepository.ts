import type {
  DemoScenarioTrigger,
  SendVehicleCommandInput,
} from '../domain/commands'
import type {
  FleetEventBatch,
  FleetSnapshot,
  OperationsItem,
  OperationsStatus,
  VehicleCommand,
} from '../domain/fleet'

export type { DemoScenarioTrigger, SendVehicleCommandInput } from '../domain/commands'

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

export interface FleetScenarioController {
  triggerScenario(trigger: DemoScenarioTrigger): VehicleCommand | undefined
  advanceOneTick(): void
}
