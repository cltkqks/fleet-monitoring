import type {
  CommandRisk,
  VehicleCommand,
  VehicleCommandKind,
  VehicleCommandStatus,
  VehicleId,
} from './fleet'

/** Canonical command order and risk — domain owns rules, not UI copy. */
export const COMMAND_KINDS: readonly VehicleCommandKind[] = [
  'emergency-stop',
  'return-to-base',
  'reroute',
]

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

export function getCommandRisk(kind: VehicleCommandKind): CommandRisk {
  return COMMAND_RISKS[kind]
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
