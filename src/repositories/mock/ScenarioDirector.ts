import type { DemoScenarioTrigger } from '../../domain/commands'
import type {
  FleetDomainEvent,
  HealthStatus,
  Vehicle,
  VehicleCommand,
  VehicleId,
} from '../../domain/fleet'
import { createSensorHealth } from '../../simulation/fleetScenario'
import { clamp } from './math'
import type { MockEventPublisher } from './MockEventPublisher'
import type { PendingCommandQueue } from './PendingCommandQueue'

type CommandOutcome = Extract<VehicleCommand['status'], 'succeeded' | 'failed'>

export interface ScenarioDirectorDeps {
  readonly publisher: MockEventPublisher
  readonly commands: PendingCommandQueue
  readonly getTickNumber: () => number
  readonly now: () => number
  readonly requireVehicle: (vehicleId: VehicleId) => Vehicle
}

/** Demo health transitions and scripted command outcomes. */
export class ScenarioDirector {
  constructor(private readonly deps: ScenarioDirectorDeps) {}

  trigger(trigger: DemoScenarioTrigger): VehicleCommand | undefined {
    if (trigger.type === 'command-success' || trigger.type === 'command-failure') {
      const vehicle = this.resolveVehicle(
        trigger.vehicleId,
        trigger.type === 'command-success' ? ['normal', 'warning', 'critical'] : undefined,
      )
      return this.queueCommand(
        vehicle.id,
        trigger.commandKind ?? 'emergency-stop',
        trigger.type === 'command-success' ? 'succeeded' : 'failed',
      )
    }

    const targetHealth: HealthStatus =
      trigger.type === 'normal'
        ? 'normal'
        : trigger.type === 'warning'
          ? 'warning'
          : trigger.type === 'critical-alert'
            ? 'critical'
            : 'offline'
    const preferredHealth =
      trigger.type === 'normal'
        ? (['normal', 'warning', 'critical', 'offline'] as const)
        : trigger.type === 'warning'
          ? (['normal'] as const)
          : trigger.type === 'critical-alert'
            ? (['normal', 'warning'] as const)
            : (['normal', 'warning', 'critical'] as const)
    const current = this.resolveVehicle(trigger.vehicleId, preferredHealth)
    this.transitionHealth(current, targetHealth)
    return undefined
  }

  private queueCommand(
    vehicleId: VehicleId,
    kind: VehicleCommand['kind'],
    outcome: CommandOutcome,
  ) {
    this.deps.requireVehicle(vehicleId)
    return this.deps.commands.enqueue(
      vehicleId,
      kind,
      outcome,
      this.deps.getTickNumber(),
      this.deps.now(),
      this.deps.publisher,
    )
  }

  private transitionHealth(vehicle: Vehicle, health: HealthStatus) {
    const { publisher, getTickNumber, now } = this.deps
    const occurredAt = now()
    const commandHold =
      health === 'normal' ? 'none' : health === 'offline' ? 'stopped' : vehicle.commandHold
    const speedKph =
      health === 'offline' || commandHold === 'stopped' || commandHold === 'charging'
        ? 0
        : health === 'critical'
          ? clamp(vehicle.telemetry.speedKph, 3, 18)
          : clamp(vehicle.telemetry.speedKph || 20, 10, 38)
    const nextVehicle: Vehicle = {
      ...vehicle,
      health,
      commandHold,
      motion: speedKph > 1 ? 'moving' : 'idle',
      position: { ...vehicle.position, sampledAt: occurredAt },
      telemetry: {
        ...vehicle.telemetry,
        speedKph,
        communication:
          health === 'offline' ? 'offline' : health === 'normal' ? 'online' : 'degraded',
        sampledAt: occurredAt,
      },
      sensors: createSensorHealth(health, occurredAt, getTickNumber()),
      lastUpdatedAt: occurredAt,
    }
    const events: FleetDomainEvent[] = [publisher.vehicleUpdatedEvent(nextVehicle, 'scenario')]

    if (vehicle.health !== health) {
      events.push({
        id: publisher.nextEventId(),
        type: 'vehicle-health-changed',
        vehicleId: vehicle.id,
        previousHealth: vehicle.health,
        health,
        occurredAt,
      })
    }

    if (health !== 'normal') {
      events.push({
        id: publisher.nextEventId(),
        type: 'alert-raised',
        alert: publisher.createHealthAlert(nextVehicle, occurredAt),
        occurredAt,
      })
    }

    const nextVehicles = { ...publisher.getSnapshot().vehicles, [nextVehicle.id]: nextVehicle }
    events.push(publisher.analyticsEvent(Object.values(nextVehicles), occurredAt))
    publisher.publish(events, occurredAt)
  }

  private resolveVehicle(
    requestedId: VehicleId | undefined,
    preferredHealth?: readonly HealthStatus[],
  ) {
    if (requestedId) {
      return this.deps.requireVehicle(requestedId)
    }

    const vehicles = Object.values(this.deps.publisher.getSnapshot().vehicles)
    const vehicle = preferredHealth
      ? vehicles.find((candidate) => preferredHealth.includes(candidate.health))
      : vehicles[0]
    if (!vehicle) {
      throw new Error('The demo scenario could not resolve a target vehicle.')
    }
    return vehicle
  }
}
