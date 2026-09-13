import { COMMAND_TIMEOUT_TICKS, getCommandRisk } from '../../domain/commands'
import type {
  FleetDomainEvent,
  FleetSnapshot,
  VehicleCommand,
  VehicleCommandKind,
  VehicleId,
} from '../../domain/fleet'
import { applySuccessfulCommand, commandResultMessage } from '../../simulation/commandEffects'
import type { MockEventPublisher } from './MockEventPublisher'

interface PendingCommand {
  readonly command: VehicleCommand
  readonly outcome: Extract<VehicleCommand['status'], 'succeeded' | 'failed'>
  readonly queuedOnTick: number
  readonly sentOnTick?: number
}

/** Queues vehicle commands and advances them through queued → sent → outcome. */
export class PendingCommandQueue {
  private readonly pending = new Map<VehicleCommand['id'], PendingCommand>()
  private commandSequence = 0

  get size() {
    return this.pending.size
  }

  hasInFlightFor(vehicleId: VehicleId) {
    return [...this.pending.values()].some((pending) => pending.command.vehicleId === vehicleId)
  }

  enqueue(
    vehicleId: VehicleId,
    kind: VehicleCommandKind,
    outcome: PendingCommand['outcome'],
    tickNumber: number,
    requestedAt: number,
    publisher: MockEventPublisher,
  ) {
    this.commandSequence += 1
    const command: VehicleCommand = {
      id: `command-${String(this.commandSequence).padStart(4, '0')}`,
      vehicleId,
      kind,
      status: 'queued',
      risk: getCommandRisk(kind),
      requestedAt,
    }
    this.pending.set(command.id, {
      command,
      outcome,
      queuedOnTick: tickNumber,
    })
    publisher.publish([publisher.commandEvent(command, requestedAt)], requestedAt)
    return command
  }

  completeOnTick(
    occurredAt: number,
    tickNumber: number,
    vehicles: FleetSnapshot['vehicles'],
    serviceArea: FleetSnapshot['serviceArea'],
    publisher: MockEventPublisher,
  ): FleetDomainEvent[] {
    const events: FleetDomainEvent[] = []
    const stillPending = new Map<VehicleCommand['id'], PendingCommand>()

    for (const [commandId, pending] of this.pending) {
      if (pending.command.status === 'queued') {
        const sentCommand: VehicleCommand = { ...pending.command, status: 'sent' }
        events.push(publisher.commandEvent(sentCommand, occurredAt))
        stillPending.set(commandId, {
          ...pending,
          command: sentCommand,
          sentOnTick: tickNumber,
        })
        continue
      }

      const vehicle = vehicles[pending.command.vehicleId]
      if (!vehicle) {
        continue
      }

      const timedOut =
        pending.sentOnTick !== undefined && tickNumber - pending.sentOnTick >= COMMAND_TIMEOUT_TICKS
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
      events.push(publisher.commandEvent(completed, occurredAt))

      if (outcome === 'succeeded') {
        const nextVehicle = applySuccessfulCommand(
          vehicle,
          completed.kind,
          serviceArea,
          occurredAt,
        )
        events.push(publisher.vehicleUpdatedEvent(nextVehicle, 'scenario'))
        events.push(publisher.commandAlertEvent(nextVehicle, completed, occurredAt))
      } else {
        events.push(publisher.commandAlertEvent(vehicle, completed, occurredAt))
      }
    }

    this.pending.clear()
    for (const [commandId, pending] of stillPending) {
      this.pending.set(commandId, pending)
    }
    return events
  }
}
