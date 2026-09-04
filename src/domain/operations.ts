import type { OperationsItem, OperationsStatus } from './fleet'

export const OPERATION_TRANSITIONS: Record<OperationsStatus, readonly OperationsStatus[]> = {
  scheduled: ['in-progress', 'blocked', 'completed'],
  'in-progress': ['completed', 'blocked'],
  blocked: ['scheduled'],
  completed: [],
}

export const ACTIVE_OPERATION_STATUSES: readonly OperationsStatus[] = ['scheduled', 'in-progress']

export function isActiveOperationStatus(status: OperationsStatus): boolean {
  return ACTIVE_OPERATION_STATUSES.includes(status)
}

export function canTransitionOperation(
  current: OperationsStatus,
  next: OperationsStatus,
): boolean {
  return OPERATION_TRANSITIONS[current].includes(next)
}

export function operationWindowsOverlap(
  left: Pick<OperationsItem, 'scheduledFor' | 'endsAt'>,
  right: Pick<OperationsItem, 'scheduledFor' | 'endsAt'>,
): boolean {
  return left.scheduledFor < right.endsAt && right.scheduledFor < left.endsAt
}

export function getOperationScheduleErrors(item: OperationsItem): string[] {
  const errors: string[] = []

  if (!Number.isFinite(item.scheduledFor) || !Number.isFinite(item.endsAt)) {
    errors.push(`operation ${item.id}: schedule timestamps must be finite`)
  }
  if (item.endsAt <= item.scheduledFor) {
    errors.push(`operation ${item.id}: endsAt must be after scheduledFor`)
  }

  return errors
}

export function findOverlappingOperations(items: readonly OperationsItem[]): string[] {
  const errors: string[] = []

  for (let leftIndex = 0; leftIndex < items.length; leftIndex += 1) {
    const left = items[leftIndex]
    if (!left || !isActiveOperationStatus(left.status)) {
      continue
    }

    for (let rightIndex = leftIndex + 1; rightIndex < items.length; rightIndex += 1) {
      const right = items[rightIndex]
      if (!right || left.vehicleId !== right.vehicleId) {
        continue
      }
      if (!isActiveOperationStatus(right.status)) {
        continue
      }
      if (operationWindowsOverlap(left, right)) {
        errors.push(
          `operation ${left.id} overlaps ${right.id} for ${left.vehicleId}`,
        )
      }
    }
  }

  return errors
}
