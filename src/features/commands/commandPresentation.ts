import { getCommandRisk } from '../../domain/commands'
import type {
  CommandRisk,
  VehicleCommandKind,
  VehicleCommandStatus,
} from '../../domain/fleet'

export interface CommandPresentation {
  readonly kind: VehicleCommandKind
  readonly risk: CommandRisk
  readonly label: string
  readonly impact: string
}

const COMMAND_LABELS: Record<VehicleCommandKind, string> = {
  'emergency-stop': 'Emergency stop',
  'return-to-base': 'Return to base',
  reroute: 'Reroute',
}

const COMMAND_IMPACTS: Record<VehicleCommandKind, string> = {
  'emergency-stop':
    'Sets the target vehicle speed to 0 immediately and keeps it stopped on later ticks.',
  'return-to-base':
    'Aborts the current mission, returns to the test-district depot (center of the service area), then holds and recharges before resuming patrol.',
  reroute:
    'Switches the current patrol path to another test route. If the vehicle is stopped, it resumes motion.',
}

const COMMAND_ORDER: readonly VehicleCommandKind[] = [
  'emergency-stop',
  'return-to-base',
  'reroute',
]

export const COMMAND_DEFINITIONS: readonly CommandPresentation[] = COMMAND_ORDER.map(
  (kind) => ({
    kind,
    risk: getCommandRisk(kind),
    label: COMMAND_LABELS[kind],
    impact: COMMAND_IMPACTS[kind],
  }),
)

const definitionsByKind = Object.fromEntries(
  COMMAND_DEFINITIONS.map((definition) => [definition.kind, definition]),
) as Record<VehicleCommandKind, CommandPresentation>

export function getCommandDefinition(kind: VehicleCommandKind): CommandPresentation {
  return definitionsByKind[kind]
}

export const COMMAND_STATUS_LABELS: Record<VehicleCommandStatus, string> = {
  queued: 'Queued',
  sent: 'Sent · awaiting result',
  succeeded: 'Succeeded',
  failed: 'Failed',
}

export function getCommandLabel(kind: VehicleCommandKind): string {
  return getCommandDefinition(kind).label
}

export function getCommandStatusLabel(status: VehicleCommandStatus): string {
  return COMMAND_STATUS_LABELS[status]
}

export function commandButtonLabel(vehicleName: string, kind: VehicleCommandKind): string {
  return `${vehicleName} ${getCommandLabel(kind)} (simulation)`
}
