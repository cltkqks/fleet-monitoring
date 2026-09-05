import type {
  CommandRisk,
  VehicleCommand,
  VehicleCommandKind,
  VehicleCommandStatus,
  VehicleId,
} from './fleet'

export interface CommandDefinition {
  readonly kind: VehicleCommandKind
  readonly risk: CommandRisk
  readonly label: string
  readonly impact: string
}

export const COMMAND_DEFINITIONS: readonly CommandDefinition[] = [
  {
    kind: 'emergency-stop',
    risk: 'high',
    label: 'Emergency stop',
    impact: 'Sets the target vehicle speed to 0 immediately and keeps it stopped on later ticks.',
  },
  {
    kind: 'return-to-base',
    risk: 'high',
    label: 'Return to base',
    impact:
      'Aborts the current mission, returns to the test-district depot (center of the service area), then holds and recharges before resuming patrol.',
  },
  {
    kind: 'reroute',
    risk: 'low',
    label: 'Reroute',
    impact: 'Switches the current patrol path to another test route. If the vehicle is stopped, it resumes motion.',
  },
]

export const COMMAND_TIMEOUT_TICKS = 3

const definitionsByKind = Object.fromEntries(
  COMMAND_DEFINITIONS.map((definition) => [definition.kind, definition]),
) as Record<VehicleCommandKind, CommandDefinition>

export function getCommandDefinition(kind: VehicleCommandKind): CommandDefinition {
  return definitionsByKind[kind]
}

export function getCommandRisk(kind: VehicleCommandKind): CommandRisk {
  return getCommandDefinition(kind).risk
}

export function isHighRiskCommand(kind: VehicleCommandKind): boolean {
  return getCommandRisk(kind) === 'high'
}

export function isCommandInFlight(status: VehicleCommandStatus): boolean {
  return status === 'queued' || status === 'sent'
}

export function hasInFlightCommand(
  commands: readonly VehicleCommand[],
  vehicleId: VehicleId,
): boolean {
  return commands.some(
    (command) => command.vehicleId === vehicleId && isCommandInFlight(command.status),
  )
}

export function latestCommandForVehicle(
  commands: readonly VehicleCommand[],
  vehicleId: VehicleId,
): VehicleCommand | undefined {
  return commandsForVehicle(commands, vehicleId)[0]
}

export function commandsForVehicle(
  commands: readonly VehicleCommand[],
  vehicleId: VehicleId,
): readonly VehicleCommand[] {
  return commands
    .filter((command) => command.vehicleId === vehicleId)
    .slice()
    .reverse()
}
