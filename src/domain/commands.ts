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
    label: '긴급 정지',
    impact: '대상 차량의 속도를 즉시 0으로 만들고 이후 틱에서도 이동을 멈춥니다.',
  },
  {
    kind: 'return-to-base',
    risk: 'high',
    label: '기지 복귀',
    impact: '현재 임무를 중단하고 시험 구역 기지(서비스 영역 중심)로 복귀합니다.',
  },
  {
    kind: 'reroute',
    risk: 'low',
    label: '경로 변경',
    impact: '현재 순찰 경로를 다른 시험 경로로 바꿉니다. 정지 중이면 이동을 재개합니다.',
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
  for (let index = commands.length - 1; index >= 0; index -= 1) {
    const command = commands[index]
    if (command?.vehicleId === vehicleId) {
      return command
    }
  }
  return undefined
}
