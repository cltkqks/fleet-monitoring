import type { OperationsKind, OperationsStatus } from '../../domain/fleet'
import { formatDateTimeWindow } from '../../presentation/formatters'

export const OPERATION_STATUS_ORDER: readonly OperationsStatus[] = [
  'scheduled',
  'in-progress',
  'blocked',
  'completed',
]

export const OPERATION_KIND_LABELS: Record<OperationsKind, string> = {
  maintenance: '정비',
  charging: '충전',
  dispatch: '배차',
}

export const OPERATION_STATUS_LABELS: Record<OperationsStatus, string> = {
  scheduled: '예정',
  'in-progress': '진행 중',
  blocked: '차단',
  completed: '완료',
}

export function getOperationKindLabel(kind: OperationsKind): string {
  return OPERATION_KIND_LABELS[kind]
}

export function getOperationStatusLabel(status: OperationsStatus): string {
  return OPERATION_STATUS_LABELS[status]
}

export function formatOperationWindow(start: number, end: number): string {
  return formatDateTimeWindow(start, end)
}
