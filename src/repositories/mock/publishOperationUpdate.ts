import { canTransitionOperation, findOverlappingOperations } from '../../domain/operations'
import type { OperationsItem, OperationsStatus, VehicleId } from '../../domain/fleet'
import type { MockEventPublisher } from './MockEventPublisher'

/** Validates and publishes a single operations-item status change. */
export function publishOperationUpdate(
  publisher: MockEventPublisher,
  itemId: OperationsItem['id'],
  status: OperationsStatus,
  occurredAt: number,
  requireVehicle: (vehicleId: VehicleId) => unknown,
): OperationsItem {
  const snapshot = publisher.getSnapshot()
  const current = snapshot.operations.find((item) => item.id === itemId)
  if (!current) {
    throw new Error(`Unknown operation ${itemId}.`)
  }
  requireVehicle(current.vehicleId)
  if (!canTransitionOperation(current.status, status)) {
    throw new Error(`Cannot change operation ${itemId} from ${current.status} to ${status}.`)
  }

  const item: OperationsItem = { ...current, status, updatedAt: occurredAt }
  const nextOperations = snapshot.operations.map((candidate) =>
    candidate.id === item.id ? item : candidate,
  )
  const overlapErrors = findOverlappingOperations(nextOperations)
  if (overlapErrors[0]) {
    throw new Error(overlapErrors[0])
  }

  publisher.publish(
    [
      {
        id: publisher.nextEventId(),
        type: 'operations-item-updated',
        item,
        occurredAt,
      },
    ],
    occurredAt,
  )
  return item
}
