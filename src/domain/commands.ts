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
}

export const COMMAND_DEFINITIONS: readonly CommandDefinition[] = [
  { kind: 'emergency-stop', risk: 'high' },
  { kind: 'return-to-base', risk: 'high' },
  { kind: 'reroute', risk: 'low' },
]

export const COMMAND_KINDS: readonly VehicleCommandKind[] = COMMAND_DEFINITIONS.map(
  (definition) => definition.kind,
)

export const COMMAND_RISKS: Record<VehicleCommandKind, CommandRisk> = {
  'emergency-stop': 'high',
  'return-to-base': 'high',
  reroute: 'low',
}

export interface SendVehicleCommandInput {
  readonly vehicleId: VehicleId
  readonly kind: VehicleCommandKind
}

export type DemoScenarioTrigger =
  | { readonly type: 'normal'; readonly vehicleId?: VehicleId }
  | { readonly type: 'warning'; readonly vehicleId?: VehicleId }
  | { readonly type: 'critical-alert'; readonly vehicleId?: VehicleId }
  | { readonly type: 'offline'; readonly vehicleId?: VehicleId }
  | {
      readonly type: 'command-success' | 'command-failure'
      readonly vehicleId?: VehicleId
      readonly commandKind?: VehicleCommandKind
    }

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
