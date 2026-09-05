import { COMMAND_TIMEOUT_TICKS, getCommandRisk, hasInFlightCommand } from '../domain/commands'
import { applyFleetEventBatch } from '../domain/fleetReducer'
import { canTransitionOperation, findOverlappingOperations } from '../domain/operations'
import type {
  Alert,
  AnalyticsSample,
  CommandStatusChangedEvent,
  FleetDomainEvent,
  FleetEventBatch,
  FleetSnapshot,
  HealthStatus,
  OperationsItem,
  OperationsStatus,
  Vehicle,
  VehicleCommand,
  VehicleCommandKind,
  VehicleId,
} from '../domain/fleet'
import {
  applySuccessfulCommand,
  advanceDepotCharge,
  advanceReturnToBase,
  commandResultMessage,
  createCommandAlert,
  drainBattery,
  normalizeHeading,
} from '../simulation/commandEffects'
import {
  createAnalyticsSample,
  createFleetScenario,
  createSensorHealth,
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

const DEFAULT_INTERVAL_MS = 1_000

const round = (value: number, places = 4) => {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value))

interface PendingCommand {
  readonly command: VehicleCommand
  readonly outcome: Extract<VehicleCommand['status'], 'succeeded' | 'failed'>
  readonly queuedOnTick: number
  readonly sentOnTick?: number
}

export interface MockFleetRepositoryOptions {
  readonly seed?: number | string
  readonly clock?: Clock
  readonly scheduler?: IntervalScheduler
  readonly intervalMs?: number
}

export class MockFleetRepository implements FleetRepository, FleetScenarioController {
  private readonly clock: Clock
  private readonly scheduler: IntervalScheduler
  private readonly random: SeededRandom
  private readonly listeners = new Set<(batch: FleetEventBatch) => void>()
  private readonly pendingCommands = new Map<VehicleCommand['id'], PendingCommand>()
  private snapshot: FleetSnapshot
  private intervalHandle: ReturnType<typeof setInterval> | undefined
  private intervalMs: number
  private tickNumber = 0
  private eventSequence = 0
  private batchSequence = 0
  private alertSequence = 0
  private analyticsSequence = 0
  private commandSequence = 0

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
    this.snapshot = createFleetScenario({ seed, now: clock.now(), random: this.random })
  }

  getSnapshot() {
    return this.snapshot
  }

  getDiagnostics() {
    return {
      running: this.isRunning(),
      intervalMs: this.intervalMs,
      listenerCount: this.listeners.size,
      pendingCommandCount: this.pendingCommands.size,
      alertCount: this.snapshot.alerts.length,
      analyticsCount: this.snapshot.analytics.length,
      commandCount: this.snapshot.commands.length,
      maxTrailLength: Math.max(0, ...Object.values(this.snapshot.trails).map((trail) => trail.length)),
    } as const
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
    const vehicleEvents = Object.values(this.snapshot.vehicles).flatMap((vehicle) => {
      if (vehicle.health === 'offline') {
        return []
      }

      return [this.vehicleUpdatedEvent(this.simulateVehicle(vehicle, occurredAt), 'tick')]
    })
    const vehiclesAfterTick = {
      ...this.snapshot.vehicles,
      ...Object.fromEntries(vehicleEvents.map((event) => [event.vehicle.id, event.vehicle])),
    }
    const commandEvents = this.completePendingCommands(occurredAt, vehiclesAfterTick)
    const commandVehicleUpdates = Object.fromEntries(
      commandEvents
        .filter(
          (event): event is Extract<FleetDomainEvent, { type: 'vehicle-updated' }> =>
            event.type === 'vehicle-updated',
        )
        .map((event) => [event.vehicle.id, event.vehicle]),
    )
    const nextVehicles = { ...vehiclesAfterTick, ...commandVehicleUpdates }
    const analyticsEvent = this.analyticsEvent(Object.values(nextVehicles), occurredAt)

    this.publish([...vehicleEvents, ...commandEvents, analyticsEvent], occurredAt)
  }

  sendCommand(input: SendVehicleCommandInput) {
    const vehicle = this.requireVehicle(input.vehicleId)
    if (
      hasInFlightCommand(this.snapshot.commands, input.vehicleId) ||
      [...this.pendingCommands.values()].some(
        (pending) => pending.command.vehicleId === input.vehicleId,
      )
    ) {
      throw new Error(`A command is already in progress for ${input.vehicleId}.`)
    }
    const outcome = vehicle.health === 'offline' ? 'failed' : 'succeeded'
    return this.queueCommand(input.vehicleId, input.kind, outcome)
  }

  updateOperation(itemId: OperationsItem['id'], status: OperationsStatus) {
    const current = this.snapshot.operations.find((item) => item.id === itemId)
    if (!current) {
      throw new Error(`Unknown operation ${itemId}.`)
    }
    this.requireVehicle(current.vehicleId)
    if (!canTransitionOperation(current.status, status)) {
      throw new Error(`Cannot change operation ${itemId} from ${current.status} to ${status}.`)
    }

    const occurredAt = this.clock.now()
    const item: OperationsItem = { ...current, status, updatedAt: occurredAt }
    const nextOperations = this.snapshot.operations.map((candidate) =>
      candidate.id === item.id ? item : candidate,
    )
    const overlapErrors = findOverlappingOperations(nextOperations)
    if (overlapErrors[0]) {
      throw new Error(overlapErrors[0])
    }

    this.publish(
      [
        {
          id: this.nextEventId(),
          type: 'operations-item-updated',
          item,
          occurredAt,
        },
      ],
      occurredAt,
    )
    return item
  }

  triggerScenario(trigger: DemoScenarioTrigger) {
    if (trigger.type === 'command-success' || trigger.type === 'command-failure') {
      const vehicle = this.resolveScenarioVehicle(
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
    const current = this.resolveScenarioVehicle(trigger.vehicleId, preferredHealth)
    this.transitionHealth(current, targetHealth)
    return undefined
  }

  private simulateVehicle(vehicle: Vehicle, sampledAt: number): Vehicle {
    const sensorVariant = this.tickNumber + Number(vehicle.id.split('-').at(-1) ?? 0)
    const communication =
      vehicle.health === 'normal'
        ? 'online'
        : vehicle.health === 'warning' && this.tickNumber % 3 !== 0
          ? 'online'
          : 'degraded'

    if (vehicle.commandHold === 'stopped') {
      return {
        ...vehicle,
        motion: 'idle',
        position: { ...vehicle.position, sampledAt },
        telemetry: {
          ...vehicle.telemetry,
          speedKph: 0,
          communication,
          sampledAt,
        },
        sensors: createSensorHealth(vehicle.health, sampledAt, sensorVariant),
        lastUpdatedAt: sampledAt,
      }
    }

    if (vehicle.commandHold === 'charging') {
      const charging = advanceDepotCharge(
        vehicle,
        this.snapshot.serviceArea,
        sampledAt,
        this.intervalMs,
      )
      return {
        ...charging,
        telemetry: {
          ...charging.telemetry,
          communication,
          sampledAt,
        },
        sensors: createSensorHealth(charging.health, sampledAt, sensorVariant),
        lastUpdatedAt: sampledAt,
      }
    }

    if (vehicle.commandHold === 'returning') {
      const returning = advanceReturnToBase(
        vehicle,
        this.snapshot.serviceArea,
        sampledAt,
        this.intervalMs,
      )
      return {
        ...returning,
        telemetry: {
          ...returning.telemetry,
          communication,
          sampledAt,
        },
        sensors: createSensorHealth(returning.health, sampledAt, sensorVariant),
        lastUpdatedAt: sampledAt,
      }
    }

    const intervalHours = this.intervalMs / 3_600_000
    const speedBounds =
      vehicle.health === 'normal'
        ? ([18, 62] as const)
        : vehicle.health === 'warning'
          ? ([8, 42] as const)
          : ([0, 22] as const)
    const speedKph = round(
      clamp(
        vehicle.telemetry.speedKph + this.random.between(-2.8, 2.8),
        speedBounds[0],
        speedBounds[1],
      ),
      2,
    )
    let headingDegrees = normalizeHeading(
      vehicle.position.headingDegrees + this.random.between(-8, 8),
    )
    const distanceKm = speedKph * intervalHours
    const headingRadians = (headingDegrees * Math.PI) / 180
    let latitude =
      vehicle.position.latitude + (Math.cos(headingRadians) * distanceKm) / 111.32
    let longitude =
      vehicle.position.longitude +
      (Math.sin(headingRadians) * distanceKm) /
        (111.32 * Math.cos((vehicle.position.latitude * Math.PI) / 180))
    const { bounds } = this.snapshot.serviceArea

    if (latitude < bounds.south || latitude > bounds.north) {
      latitude = clamp(latitude, bounds.south, bounds.north)
      headingDegrees = normalizeHeading(180 - headingDegrees)
    }
    if (longitude < bounds.west || longitude > bounds.east) {
      longitude = clamp(longitude, bounds.west, bounds.east)
      headingDegrees = normalizeHeading(360 - headingDegrees)
    }

    return {
      ...vehicle,
      motion: speedKph > 1 ? 'moving' : 'idle',
      position: {
        latitude: round(latitude, 6),
        longitude: round(longitude, 6),
        headingDegrees: normalizeHeading(round(headingDegrees, 2)),
        sampledAt,
      },
      telemetry: {
        speedKph,
        batteryPercent: drainBattery(vehicle.telemetry.batteryPercent, distanceKm),
        communication,
        sampledAt,
      },
      sensors: createSensorHealth(vehicle.health, sampledAt, sensorVariant),
      lastUpdatedAt: sampledAt,
    }
  }

  private transitionHealth(vehicle: Vehicle, health: HealthStatus) {
    const occurredAt = this.clock.now()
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
      sensors: createSensorHealth(health, occurredAt, this.tickNumber),
      lastUpdatedAt: occurredAt,
    }
    const vehicleEvent = this.vehicleUpdatedEvent(nextVehicle, 'scenario')
    const events: FleetDomainEvent[] = [vehicleEvent]

    if (vehicle.health !== health) {
      events.push({
        id: this.nextEventId(),
        type: 'vehicle-health-changed',
        vehicleId: vehicle.id,
        previousHealth: vehicle.health,
        health,
        occurredAt,
      })
    }

    if (health !== 'normal') {
      const alert = this.createAlert(nextVehicle, occurredAt)
      events.push({
        id: this.nextEventId(),
        type: 'alert-raised',
        alert,
        occurredAt,
      })
    }

    const nextVehicles = { ...this.snapshot.vehicles, [nextVehicle.id]: nextVehicle }
    events.push(this.analyticsEvent(Object.values(nextVehicles), occurredAt))
    this.publish(events, occurredAt)
  }

  private queueCommand(
    vehicleId: VehicleId,
    kind: VehicleCommandKind,
    outcome: PendingCommand['outcome'],
  ) {
    this.requireVehicle(vehicleId)
    this.commandSequence += 1
    const requestedAt = this.clock.now()
    const command: VehicleCommand = {
      id: `command-${String(this.commandSequence).padStart(4, '0')}`,
      vehicleId,
      kind,
      status: 'queued',
      risk: getCommandRisk(kind),
      requestedAt,
    }
    this.pendingCommands.set(command.id, {
      command,
      outcome,
      queuedOnTick: this.tickNumber,
    })
    this.publish([this.commandEvent(command, requestedAt)], requestedAt)
    return command
  }

  private completePendingCommands(
    occurredAt: number,
    vehicles: FleetSnapshot['vehicles'],
  ): FleetDomainEvent[] {
    const events: FleetDomainEvent[] = []
    const stillPending = new Map<VehicleCommand['id'], PendingCommand>()

    for (const [commandId, pending] of this.pendingCommands) {
      if (pending.command.status === 'queued') {
        const sentCommand: VehicleCommand = { ...pending.command, status: 'sent' }
        events.push(this.commandEvent(sentCommand, occurredAt))
        stillPending.set(commandId, {
          ...pending,
          command: sentCommand,
          sentOnTick: this.tickNumber,
        })
        continue
      }

      const vehicle = vehicles[pending.command.vehicleId]
      if (!vehicle) {
        continue
      }

      const timedOut =
        pending.sentOnTick !== undefined &&
        this.tickNumber - pending.sentOnTick >= COMMAND_TIMEOUT_TICKS
      const offlineNow = vehicle.health === 'offline'
      const outcome: PendingCommand['outcome'] =
        timedOut || offlineNow ? 'failed' : pending.outcome
      const failReason = timedOut ? 'timeout' : offlineNow ? 'offline' : undefined
      const completed: VehicleCommand = {
        ...pending.command,
        status: outcome,
        completedAt: occurredAt,
        resultMessage: commandResultMessage(pending.command.kind, outcome, failReason),
      }
      events.push(this.commandEvent(completed, occurredAt))

      if (outcome === 'succeeded') {
        const nextVehicle = applySuccessfulCommand(
          vehicle,
          completed.kind,
          this.snapshot.serviceArea,
          occurredAt,
        )
        events.push(this.vehicleUpdatedEvent(nextVehicle, 'scenario'))
        events.push(this.commandAlertEvent(nextVehicle, completed, occurredAt))
      } else {
        events.push(this.commandAlertEvent(vehicle, completed, occurredAt))
      }
    }

    this.pendingCommands.clear()
    for (const [commandId, pending] of stillPending) {
      this.pendingCommands.set(commandId, pending)
    }
    return events
  }

  private commandAlertEvent(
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

  private vehicleUpdatedEvent(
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

  private commandEvent(
    command: VehicleCommand,
    occurredAt: number,
  ): CommandStatusChangedEvent {
    return {
      id: this.nextEventId(),
      type: 'command-status-changed',
      command,
      occurredAt,
    }
  }

  private analyticsEvent(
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

  private createAlert(vehicle: Vehicle, occurredAt: number): Alert {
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

  private publish(events: readonly FleetDomainEvent[], occurredAt: number) {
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

  private requireVehicle(vehicleId: VehicleId) {
    const vehicle = this.snapshot.vehicles[vehicleId]
    if (!vehicle) {
      throw new Error(`Unknown vehicle ${vehicleId}.`)
    }
    return vehicle
  }

  private resolveScenarioVehicle(
    requestedId: VehicleId | undefined,
    preferredHealth?: readonly HealthStatus[],
  ) {
    if (requestedId) {
      return this.requireVehicle(requestedId)
    }

    const vehicles = Object.values(this.snapshot.vehicles)
    const vehicle = preferredHealth
      ? vehicles.find((candidate) => preferredHealth.includes(candidate.health))
      : vehicles[0]
    if (!vehicle) {
      throw new Error('The demo scenario could not resolve a target vehicle.')
    }
    return vehicle
  }

  private nextEventId(): `event-${string}` {
    this.eventSequence += 1
    return `event-${String(this.eventSequence).padStart(6, '0')}`
  }

  private assertInterval(intervalMs: number) {
    if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
      throw new Error('Simulation interval must be a positive finite number.')
    }
  }
}
