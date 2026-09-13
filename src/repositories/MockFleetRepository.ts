import { hasInFlightCommand } from '../domain/commands'
import type {
  FleetDomainEvent,
  OperationsItem,
  OperationsStatus,
  Vehicle,
  VehicleId,
} from '../domain/fleet'
import {
  createFleetScenario,
  DEFAULT_SCENARIO_SEED,
} from '../simulation/fleetScenario'
import { SeededRandom } from '../simulation/prng'
import type {
  Clock,
  DemoScenarioTrigger,
  FleetRepository,
  FleetScenarioController,
  IntervalScheduler,
  SendVehicleCommandInput,
} from './FleetRepository'
import { systemClock, systemIntervalScheduler } from './FleetRepository'
import { MockEventPublisher } from './mock/MockEventPublisher'
import { PendingCommandQueue } from './mock/PendingCommandQueue'
import { publishOperationUpdate } from './mock/publishOperationUpdate'
import { ScenarioDirector } from './mock/ScenarioDirector'
import { simulateVehicleTick } from './mock/simulateVehicleTick'

const DEFAULT_INTERVAL_MS = 1_000

export interface MockFleetRepositoryOptions {
  readonly seed?: number | string
  readonly clock?: Clock
  readonly scheduler?: IntervalScheduler
  readonly intervalMs?: number
}

/**
 * In-memory fleet adapter: lifecycle + tick orchestration.
 * Motion, commands, scenarios, operations, and publish live in `./mock/` collaborators.
 */
export class MockFleetRepository implements FleetRepository, FleetScenarioController {
  private readonly clock: Clock
  private readonly scheduler: IntervalScheduler
  private readonly random: SeededRandom
  private readonly publisher: MockEventPublisher
  private readonly commands = new PendingCommandQueue()
  private readonly scenarios: ScenarioDirector
  private intervalHandle: ReturnType<typeof setInterval> | undefined
  private intervalMs: number
  private tickNumber = 0

  constructor({
    seed = DEFAULT_SCENARIO_SEED,
    clock = systemClock,
    scheduler = systemIntervalScheduler,
    intervalMs = DEFAULT_INTERVAL_MS,
  }: MockFleetRepositoryOptions = {}) {
    this.assertInterval(intervalMs)
    this.clock = clock
    this.scheduler = scheduler
    this.intervalMs = intervalMs
    this.random = new SeededRandom(seed)
    this.publisher = new MockEventPublisher(
      createFleetScenario({ seed, now: clock.now(), random: this.random }),
    )
    this.scenarios = new ScenarioDirector({
      publisher: this.publisher,
      commands: this.commands,
      getTickNumber: () => this.tickNumber,
      now: () => this.clock.now(),
      requireVehicle: (vehicleId) => this.requireVehicle(vehicleId),
    })
  }

  getSnapshot() {
    return this.publisher.getSnapshot()
  }

  getDiagnostics() {
    const snapshot = this.publisher.getSnapshot()
    return {
      running: this.isRunning(),
      intervalMs: this.intervalMs,
      listenerCount: this.publisher.listenerCount,
      pendingCommandCount: this.commands.size,
      alertCount: this.publisher.alertCount,
      analyticsCount: this.publisher.analyticsCount,
      commandCount: this.publisher.commandCount,
      maxTrailLength: Math.max(0, ...Object.values(snapshot.trails).map((trail) => trail.length)),
    } as const
  }

  subscribe(listener: Parameters<MockEventPublisher['subscribe']>[0]) {
    return this.publisher.subscribe(listener)
  }

  start() {
    if (this.intervalHandle !== undefined) {
      return
    }

    this.intervalHandle = this.scheduler.setInterval(() => this.advanceOneTick(), this.intervalMs)
  }

  stop() {
    if (this.intervalHandle === undefined) {
      return
    }

    this.scheduler.clearInterval(this.intervalHandle)
    this.intervalHandle = undefined
  }

  isRunning() {
    return this.intervalHandle !== undefined
  }

  getIntervalMs() {
    return this.intervalMs
  }

  setIntervalMs(intervalMs: number) {
    this.assertInterval(intervalMs)
    if (intervalMs === this.intervalMs) {
      return
    }

    const wasRunning = this.isRunning()
    this.stop()
    this.intervalMs = intervalMs
    if (wasRunning) {
      this.start()
    }
  }

  advanceOneTick() {
    this.tickNumber += 1
    const occurredAt = this.clock.now()
    const snapshot = this.publisher.getSnapshot()
    const vehicleEvents = Object.values(snapshot.vehicles).flatMap((vehicle) => {
      if (vehicle.health === 'offline') {
        return []
      }

      return [
        this.publisher.vehicleUpdatedEvent(
          simulateVehicleTick({
            vehicle,
            sampledAt: occurredAt,
            tickNumber: this.tickNumber,
            intervalMs: this.intervalMs,
            serviceArea: snapshot.serviceArea,
            random: this.random,
          }),
          'tick',
        ),
      ]
    })
    const vehiclesAfterTick = {
      ...snapshot.vehicles,
      ...Object.fromEntries(vehicleEvents.map((event) => [event.vehicle.id, event.vehicle])),
    }
    const commandEvents = this.commands.completeOnTick(
      occurredAt,
      this.tickNumber,
      vehiclesAfterTick,
      snapshot.serviceArea,
      this.publisher,
    )
    const commandVehicleUpdates = Object.fromEntries(
      commandEvents
        .filter(
          (event): event is Extract<FleetDomainEvent, { type: 'vehicle-updated' }> =>
            event.type === 'vehicle-updated',
        )
        .map((event) => [event.vehicle.id, event.vehicle]),
    )
    const nextVehicles = { ...vehiclesAfterTick, ...commandVehicleUpdates }
    const analyticsEvent = this.publisher.analyticsEvent(Object.values(nextVehicles), occurredAt)

    this.publisher.publish([...vehicleEvents, ...commandEvents, analyticsEvent], occurredAt)
  }

  sendCommand(input: SendVehicleCommandInput) {
    const vehicle = this.requireVehicle(input.vehicleId)
    if (
      hasInFlightCommand(this.publisher.getSnapshot().commands, input.vehicleId) ||
      this.commands.hasInFlightFor(input.vehicleId)
    ) {
      throw new Error(`A command is already in progress for ${input.vehicleId}.`)
    }
    const outcome = vehicle.health === 'offline' ? 'failed' : 'succeeded'
    return this.commands.enqueue(
      input.vehicleId,
      input.kind,
      outcome,
      this.tickNumber,
      this.clock.now(),
      this.publisher,
    )
  }

  updateOperation(itemId: OperationsItem['id'], status: OperationsStatus) {
    return publishOperationUpdate(
      this.publisher,
      itemId,
      status,
      this.clock.now(),
      (vehicleId) => this.requireVehicle(vehicleId),
    )
  }

  triggerScenario(trigger: DemoScenarioTrigger) {
    return this.scenarios.trigger(trigger)
  }

  private requireVehicle(vehicleId: VehicleId): Vehicle {
    const vehicle = this.publisher.getSnapshot().vehicles[vehicleId]
    if (!vehicle) {
      throw new Error(`Unknown vehicle ${vehicleId}.`)
    }
    return vehicle
  }

  private assertInterval(intervalMs: number) {
    if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
      throw new Error('Simulation interval must be a positive finite number.')
    }
  }
}
