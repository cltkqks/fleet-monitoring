import type { OperationsItem, OperationsStatus, VehicleIdentity } from '../../domain/fleet'
import { getOperationKindLabel, getOperationStatusLabel } from './operationsPresentation'

export type OperationStatusFilter = 'all' | OperationsStatus

export interface OperationsQuery {
  readonly status: OperationStatusFilter
  readonly query: string
}

export const DEFAULT_OPERATIONS_QUERY: OperationsQuery = {
  status: 'all',
  query: '',
}

export function normalizeOperationsSearch(query: string): string {
  return query.trim().toLowerCase()
}

export function isOperationsQueryActive(query: OperationsQuery): boolean {
  return query.status !== 'all' || normalizeOperationsSearch(query.query).length > 0
}

export function getOperationVehicleName(
  vehicleId: OperationsItem['vehicleId'],
  vehicles: readonly VehicleIdentity[],
): string {
  return vehicles.find((vehicle) => vehicle.id === vehicleId)?.displayName ?? vehicleId
}

export function operationMatchesQuery(
  item: OperationsItem,
  vehicles: readonly VehicleIdentity[],
  query: OperationsQuery,
): boolean {
  if (query.status !== 'all' && item.status !== query.status) {
    return false
  }

  const needle = normalizeOperationsSearch(query.query)
  if (needle.length === 0) {
    return true
  }

  const haystack = [
    item.title,
    item.id,
    item.vehicleId,
    getOperationVehicleName(item.vehicleId, vehicles),
    getOperationKindLabel(item.kind),
    getOperationStatusLabel(item.status),
  ]
    .join(' ')
    .toLowerCase()

  return haystack.includes(needle)
}

export function filterOperations(
  items: readonly OperationsItem[],
  vehicles: readonly VehicleIdentity[],
  query: OperationsQuery,
): readonly OperationsItem[] {
  return items.filter((item) => operationMatchesQuery(item, vehicles, query))
}

export function compareOperationsBySchedule(
  left: OperationsItem,
  right: OperationsItem,
): number {
  if (left.scheduledFor !== right.scheduledFor) {
    return left.scheduledFor - right.scheduledFor
  }
  return left.id.localeCompare(right.id)
}
