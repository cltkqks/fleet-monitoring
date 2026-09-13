import type { VehicleCommandKind, VehicleCommandStatus } from '../../domain/fleet'
import {
  COMMAND_CATALOG,
  getCommandCatalogEntry,
  getCommandLabel,
} from '../../presentation/commandCatalog'

export { COMMAND_CATALOG, getCommandCatalogEntry, getCommandLabel }

export const COMMAND_STATUS_LABELS: Record<VehicleCommandStatus, string> = {
  queued: 'Queued',
  sent: 'Sent · awaiting result',
  succeeded: 'Succeeded',
  failed: 'Failed',
}

export function getCommandStatusLabel(status: VehicleCommandStatus): string {
  return COMMAND_STATUS_LABELS[status]
}

export function commandButtonLabel(vehicleName: string, kind: VehicleCommandKind): string {
  return `${vehicleName} ${getCommandLabel(kind)} (simulation)`
}
