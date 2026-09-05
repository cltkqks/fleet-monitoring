import type { VehicleCommandStatus } from '../../domain/fleet'
import { getCommandDefinition, type CommandDefinition } from '../../domain/commands'

export const COMMAND_STATUS_LABELS: Record<VehicleCommandStatus, string> = {
  queued: 'Queued',
  sent: 'Sent · awaiting result',
  succeeded: 'Succeeded',
  failed: 'Failed',
}

export function getCommandLabel(kind: CommandDefinition['kind']): string {
  return getCommandDefinition(kind).label
}

export function getCommandStatusLabel(status: VehicleCommandStatus): string {
  return COMMAND_STATUS_LABELS[status]
}

export function commandButtonLabel(
  vehicleName: string,
  kind: CommandDefinition['kind'],
): string {
  return `${vehicleName} ${getCommandLabel(kind)} (simulation)`
}
