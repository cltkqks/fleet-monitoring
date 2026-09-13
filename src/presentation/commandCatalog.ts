import { COMMAND_KINDS, getCommandRisk } from '../domain/commands'
import type { CommandRisk, VehicleCommandKind } from '../domain/fleet'

/** Shared human labels for commands — one map for UI and simulation copy. */
export const COMMAND_LABELS: Record<VehicleCommandKind, string> = {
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

export interface CommandCatalogEntry {
  readonly kind: VehicleCommandKind
  readonly risk: CommandRisk
  readonly label: string
  readonly impact: string
}

export const COMMAND_CATALOG: readonly CommandCatalogEntry[] = COMMAND_KINDS.map((kind) => ({
  kind,
  risk: getCommandRisk(kind),
  label: COMMAND_LABELS[kind],
  impact: COMMAND_IMPACTS[kind],
}))

const catalogByKind = Object.fromEntries(
  COMMAND_CATALOG.map((entry) => [entry.kind, entry]),
) as Record<VehicleCommandKind, CommandCatalogEntry>

export function getCommandCatalogEntry(kind: VehicleCommandKind): CommandCatalogEntry {
  return catalogByKind[kind]
}

export function getCommandLabel(kind: VehicleCommandKind): string {
  return COMMAND_LABELS[kind]
}
