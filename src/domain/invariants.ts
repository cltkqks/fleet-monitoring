import type { FleetSnapshot, ServiceArea, Vehicle } from './fleet'
import { findOverlappingOperations, getOperationScheduleErrors } from './operations'

export const MAX_SPEED_KPH = 120
export const MAX_TRAIL_POINTS = 60
export const MAX_ALERTS = 100
export const MAX_ANALYTICS_SAMPLES = 120
export const MAX_COMMANDS = 50

export function isPositionInServiceArea(
  position: Pick<Vehicle['position'], 'latitude' | 'longitude'>,
  area: ServiceArea,
) {
  return (
    position.latitude >= area.bounds.south &&
    position.latitude <= area.bounds.north &&
    position.longitude >= area.bounds.west &&
    position.longitude <= area.bounds.east
  )
}

export function getVehicleInvariantErrors(vehicle: Vehicle, area: ServiceArea): string[] {
  const errors: string[] = []

  if (!isPositionInServiceArea(vehicle.position, area)) {
    errors.push(`${vehicle.id}: position is outside the service area`)
  }
  if (
    !Number.isFinite(vehicle.position.headingDegrees) ||
    vehicle.position.headingDegrees < 0 ||
    vehicle.position.headingDegrees >= 360
  ) {
    errors.push(`${vehicle.id}: heading must be in [0, 360)`)
  }
  if (
    !Number.isFinite(vehicle.telemetry.speedKph) ||
    vehicle.telemetry.speedKph < 0 ||
    vehicle.telemetry.speedKph > MAX_SPEED_KPH
  ) {
    errors.push(`${vehicle.id}: speed must be in [0, ${MAX_SPEED_KPH}]`)
  }
  if (
    !Number.isFinite(vehicle.telemetry.batteryPercent) ||
    vehicle.telemetry.batteryPercent < 0 ||
    vehicle.telemetry.batteryPercent > 100
  ) {
    errors.push(`${vehicle.id}: battery must be in [0, 100]`)
  }
  if (
    vehicle.lastUpdatedAt !== vehicle.position.sampledAt ||
    vehicle.lastUpdatedAt !== vehicle.telemetry.sampledAt ||
    vehicle.lastUpdatedAt !== vehicle.sensors.checkedAt
  ) {
    errors.push(`${vehicle.id}: live sample timestamps must be atomic`)
  }

  if (vehicle.health === 'offline') {
    const sensorsAreUnavailable = Object.entries(vehicle.sensors)
      .filter(([key]) => key !== 'checkedAt')
      .every(([, status]) => status === 'unavailable')

    if (
      vehicle.motion !== 'idle' ||
      vehicle.telemetry.speedKph !== 0 ||
      vehicle.telemetry.communication !== 'offline' ||
      !sensorsAreUnavailable
    ) {
      errors.push(`${vehicle.id}: offline vehicle exposes contradictory live telemetry`)
    }
  } else if (vehicle.telemetry.communication === 'offline') {
    errors.push(`${vehicle.id}: online health cannot use offline communication`)
  }

  if (vehicle.commandHold === 'stopped' || vehicle.commandHold === 'charging') {
    if (vehicle.motion !== 'idle' || vehicle.telemetry.speedKph !== 0) {
      errors.push(`${vehicle.id}: ${vehicle.commandHold} hold requires idle motion and 0 speed`)
    }
  }

  return errors
}

export function getFleetInvariantErrors(snapshot: FleetSnapshot): string[] {
  const errors = Object.values(snapshot.vehicles).flatMap((vehicle) =>
    getVehicleInvariantErrors(vehicle, snapshot.serviceArea),
  )
  const vehicleIds = new Set(Object.keys(snapshot.vehicles))

  if (snapshot.alerts.length > MAX_ALERTS) {
    errors.push(`fleet: alert history exceeds ${MAX_ALERTS} records`)
  }
  if (snapshot.analytics.length > MAX_ANALYTICS_SAMPLES) {
    errors.push(`fleet: analytics history exceeds ${MAX_ANALYTICS_SAMPLES} samples`)
  }
  if (snapshot.commands.length > MAX_COMMANDS) {
    errors.push(`fleet: command history exceeds ${MAX_COMMANDS} records`)
  }

  for (const [vehicleId, trail] of Object.entries(snapshot.trails)) {
    if (!vehicleIds.has(vehicleId)) {
      errors.push(`${vehicleId}: trail references an unknown vehicle`)
    }
    if (trail.length > MAX_TRAIL_POINTS) {
      errors.push(`${vehicleId}: trail exceeds ${MAX_TRAIL_POINTS} points`)
    }
    if (trail.some((position) => !isPositionInServiceArea(position, snapshot.serviceArea))) {
      errors.push(`${vehicleId}: trail contains an out-of-area position`)
    }
  }

  const references = [
    ...snapshot.alerts.map((item) => ['alert', item.id, item.vehicleId] as const),
    ...snapshot.commands.map((item) => ['command', item.id, item.vehicleId] as const),
    ...snapshot.operations.map((item) => ['operation', item.id, item.vehicleId] as const),
  ]

  for (const [kind, id, vehicleId] of references) {
    if (!vehicleIds.has(vehicleId)) {
      errors.push(`${kind} ${id}: references unknown vehicle ${vehicleId}`)
    }
  }

  for (const item of snapshot.operations) {
    errors.push(...getOperationScheduleErrors(item))
  }
  errors.push(...findOverlappingOperations(snapshot.operations))

  return errors
}
