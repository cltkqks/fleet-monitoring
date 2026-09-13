import { applyFleetEventBatch } from '../../domain/fleetReducer'
import type {
  Alert,
  AnalyticsSample,
  CommandStatusChangedEvent,
  FleetDomainEvent,
  FleetEventBatch,
  FleetSnapshot,
  Vehicle,
  VehicleCommand,
} from '../../domain/fleet'
import { createCommandAlert } from '../../simulation/commandEffects'
import { createAnalyticsSample } from '../../simulation/fleetScenario'

/** Owns snapshot mutation, listener fan-out, and typed event construction. */
export class MockEventPublisher {
  private readonly listeners = new Set<(batch: FleetEventBatch) => void>()
  private snapshot: FleetSnapshot
  private eventSequence = 0
  private batchSequence = 0
  private alertSequence = 0
  private analyticsSequence = 0

  constructor(snapshot: FleetSnapshot) {
    this.snapshot = snapshot
  }

  getSnapshot() {
    return this.snapshot
  }

  get listenerCount() {
    return this.listeners.size
  }

  get alertCount() {
    return this.snapshot.alerts.length
  }

  get analyticsCount() {
    return this.snapshot.analytics.length
  }

  get commandCount() {
    return this.snapshot.commands.length
  }

  subscribe(listener: (batch: FleetEventBatch) => void) {
    this.listeners.add(listener)
    let active = true

    return () => {
      if (!active) {
        return
      }
      active = false
      this.listeners.delete(listener)
    }
  }

  publish(events: readonly FleetDomainEvent[], occurredAt: number) {
    if (events.length === 0) {
      return
    }

    this.batchSequence += 1
    const batch: FleetEventBatch = {
      id: `batch-${String(this.batchSequence).padStart(4, '0')}`,
      occurredAt,
      events,
    }
    this.snapshot = applyFleetEventBatch(this.snapshot, batch)
    for (const listener of this.listeners) {
      listener(batch)
    }
  }

  nextEventId(): `event-${string}` {
    this.eventSequence += 1
    return `event-${String(this.eventSequence).padStart(6, '0')}`
  }

  vehicleUpdatedEvent(
    vehicle: Vehicle,
    cause: 'tick' | 'scenario',
  ): Extract<FleetDomainEvent, { type: 'vehicle-updated' }> {
    return {
      id: this.nextEventId(),
      type: 'vehicle-updated',
      cause,
      vehicle,
      occurredAt: vehicle.lastUpdatedAt,
    }
  }

  commandEvent(command: VehicleCommand, occurredAt: number): CommandStatusChangedEvent {
    return {
      id: this.nextEventId(),
      type: 'command-status-changed',
      command,
      occurredAt,
    }
  }

  analyticsEvent(
    vehicles: readonly Vehicle[],
    occurredAt: number,
  ): Extract<FleetDomainEvent, { type: 'analytics-sampled' }> {
    this.analyticsSequence += 1
    const sample: AnalyticsSample = createAnalyticsSample(
      vehicles,
      `analytics-${String(this.analyticsSequence).padStart(4, '0')}`,
      occurredAt,
    )
    return {
      id: this.nextEventId(),
      type: 'analytics-sampled',
      sample,
      occurredAt,
    }
  }

  commandAlertEvent(
    vehicle: Vehicle,
    command: VehicleCommand,
    occurredAt: number,
  ): Extract<FleetDomainEvent, { type: 'alert-raised' }> {
    this.alertSequence += 1
    const alert = createCommandAlert(
      vehicle,
      command,
      `alert-${String(this.alertSequence).padStart(4, '0')}`,
    )
    return {
      id: this.nextEventId(),
      type: 'alert-raised',
      alert,
      occurredAt,
    }
  }

  createHealthAlert(vehicle: Vehicle, occurredAt: number): Alert {
    this.alertSequence += 1
    const isWarning = vehicle.health === 'warning'
    const isOffline = vehicle.health === 'offline'
    return {
      id: `alert-${String(this.alertSequence).padStart(4, '0')}`,
      vehicleId: vehicle.id,
      priority: isWarning ? 'warning' : 'critical',
      code: isWarning ? 'health-warning' : isOffline ? 'vehicle-offline' : 'health-critical',
      message: isWarning
        ? `${vehicle.displayName} switched to a warning state.`
        : isOffline
          ? `${vehicle.displayName} communications were lost.`
          : `${vehicle.displayName} reported a critical fault.`,
      occurredAt,
    }
  }
}
