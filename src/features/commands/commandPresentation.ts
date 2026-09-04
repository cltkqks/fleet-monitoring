import type { VehicleCommandStatus } from '../../domain/fleet'
import { getCommandDefinition, type CommandDefinition } from '../../domain/commands'

export const COMMAND_STATUS_LABELS: Record<VehicleCommandStatus, string> = {
  queued: '처리 대기',
  sent: '전송 완료 · 결과 대기',
  succeeded: '처리 성공',
  failed: '처리 실패',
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
  return `${vehicleName} ${getCommandLabel(kind)} (시뮬레이션)`
}
