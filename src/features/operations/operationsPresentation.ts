import type { OperationsKind, OperationsStatus } from '../../domain/fleet'
import { formatDateTimeWindow } from '../../presentation/formatters'

export const OPERATION_STATUS_ORDER: readonly OperationsStatus[] = [
  'scheduled',
  'in-progress',
  'blocked',
  'completed',
]

export const OPERATION_KIND_LABELS: Record<OperationsKind, string> = {
  maintenance: 'Maintenance',
  charging: 'Charging',
  dispatch: 'Dispatch',
}

export const OPERATION_STATUS_LABELS: Record<OperationsStatus, string> = {
  scheduled: 'Scheduled',
  'in-progress': 'In progress',
  blocked: 'Blocked',
  completed: 'Completed',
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
