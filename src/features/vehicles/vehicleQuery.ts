import type { HealthStatus, Vehicle, VehicleId } from '../../domain/fleet'

export type HealthFilter = 'all' | HealthStatus

export interface VehicleQuery {
  readonly health: HealthFilter
  readonly query: string
}

export const DEFAULT_VEHICLE_QUERY: VehicleQuery = {
  health: 'all',
  query: '',
}

export const HEALTH_FILTER_ORDER: readonly HealthFilter[] = [
  'all',
  'normal',
  'warning',
  'critical',
  'offline',
]

export function normalizeSearchQuery(query: string): string {
  return query.trim().toLowerCase()
}

export function isQueryActive(query: VehicleQuery): boolean {
  return query.health !== 'all' || normalizeSearchQuery(query.query).length > 0
}

export function sortVehiclesById(vehicles: readonly Vehicle[]): readonly Vehicle[] {
  return [...vehicles].sort((left, right) => left.id.localeCompare(right.id))
}

export function vehicleMatchesQuery(vehicle: Vehicle, query: VehicleQuery): boolean {
  if (query.health !== 'all' && vehicle.health !== query.health) {
    return false
  }

  const needle = normalizeSearchQuery(query.query)
  if (needle.length === 0) {
    return true
  }

  return (
    vehicle.id.toLowerCase().includes(needle) || vehicle.displayName.toLowerCase().includes(needle)
  )
}

export function filterVehicles(
  vehicles: readonly Vehicle[],
  query: VehicleQuery,
): readonly Vehicle[] {
  return vehicles.filter((vehicle) => vehicleMatchesQuery(vehicle, query))
}

export function isSelectedVehicleHidden(
  visibleVehicles: readonly Vehicle[],
  selectedVehicleId: VehicleId | null,
): boolean {
  if (selectedVehicleId === null) {
    return false
  }

  return !visibleVehicles.some((vehicle) => vehicle.id === selectedVehicleId)
}

const DEFAULT_SELECTION_HEALTH_ORDER: Record<HealthStatus, number> = {
  critical: 0,
  warning: 1,
  offline: 2,
  normal: 3,
}

/** Prefer the most urgent vehicle for an empty Fleet selection (critical → warning → offline → normal). */
export function pickDefaultVehicleId(vehicles: readonly Vehicle[]): VehicleId | null {
  if (vehicles.length === 0) {
    return null
  }

  const ranked = [...vehicles].sort((left, right) => {
    const healthDiff =
      DEFAULT_SELECTION_HEALTH_ORDER[left.health] - DEFAULT_SELECTION_HEALTH_ORDER[right.health]
    if (healthDiff !== 0) {
      return healthDiff
    }
    return left.id.localeCompare(right.id)
  })

  return ranked[0]?.id ?? null
}

/** Map markers follow the list filter, but keep a selected vehicle that the filter hides. */
export function vehiclesForMap(
  visibleVehicles: readonly Vehicle[],
  selectedVehicle: Vehicle | undefined,
  selectedHidden: boolean,
): readonly Vehicle[] {
  if (!selectedHidden || !selectedVehicle) {
    return visibleVehicles
  }

  return sortVehiclesById([...visibleVehicles, selectedVehicle])
}

export function isVehicleStale(vehicle: Vehicle): boolean {
  return vehicle.health === 'offline' || vehicle.telemetry.communication === 'offline'
}
