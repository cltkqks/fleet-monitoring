import type {
  Alert,
  PositionSample,
  ServiceArea,
  Vehicle,
  VehicleCommand,
  VehicleCommandKind,
} from '../domain/fleet'

const COMMAND_KIND_LABELS: Record<VehicleCommandKind, string> = {
  'emergency-stop': 'Emergency stop',
  'return-to-base': 'Return to base',
  reroute: 'Reroute',
}

export const DEPOT_ARRIVAL_KM = 0.08
export const RETURN_APPROACH_FRACTION_PER_SECOND = 0.18
export const RETURN_SPEED_KPH = 16
export const CHARGE_PERCENT_PER_SECOND = 0.7
export const CHARGE_COMPLETE_PERCENT = 95
export const BATTERY_DRAIN_PER_KM = 0.04

const round = (value: number, places = 2) => {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value))

export function normalizeHeading(heading: number): number {
  return ((heading % 360) + 360) % 360
}

export function serviceAreaDepot(area: ServiceArea): Pick<PositionSample, 'latitude' | 'longitude'> {
  return {
    latitude: (area.bounds.north + area.bounds.south) / 2,
    longitude: (area.bounds.east + area.bounds.west) / 2,
  }
}

export function distanceKmBetween(
  from: Pick<PositionSample, 'latitude' | 'longitude'>,
  to: Pick<PositionSample, 'latitude' | 'longitude'>,
): number {
  const dLat = (from.latitude - to.latitude) * 111.32
  const dLng =
    (from.longitude - to.longitude) * 111.32 * Math.cos((from.latitude * Math.PI) / 180)
  return Math.hypot(dLat, dLng)
}

export function isAtDepot(
  position: Pick<PositionSample, 'latitude' | 'longitude'>,
  area: ServiceArea,
  radiusKm = DEPOT_ARRIVAL_KM,
): boolean {
  return distanceKmBetween(position, serviceAreaDepot(area)) <= radiusKm
}

export function headingToward(
  from: Pick<PositionSample, 'latitude' | 'longitude'>,
  to: Pick<PositionSample, 'latitude' | 'longitude'>,
): number {
  const fromLat = (from.latitude * Math.PI) / 180
  const toLat = (to.latitude * Math.PI) / 180
  const deltaLng = ((to.longitude - from.longitude) * Math.PI) / 180
  const y = Math.sin(deltaLng) * Math.cos(toLat)
  const x =
    Math.cos(fromLat) * Math.sin(toLat) - Math.sin(fromLat) * Math.cos(toLat) * Math.cos(deltaLng)
  return normalizeHeading((Math.atan2(y, x) * 180) / Math.PI)
}

export function drainBattery(batteryPercent: number, distanceKm: number): number {
  return round(clamp(batteryPercent - Math.max(0, distanceKm) * BATTERY_DRAIN_PER_KM, 0, 100), 2)
}

export function chargeBattery(batteryPercent: number, intervalMs: number): number {
  return round(
    clamp(batteryPercent + CHARGE_PERCENT_PER_SECOND * (intervalMs / 1_000), 0, 100),
    2,
  )
}

function stepToward(
  from: Pick<PositionSample, 'latitude' | 'longitude'>,
  to: Pick<PositionSample, 'latitude' | 'longitude'>,
  distanceKm: number,
): Pick<PositionSample, 'latitude' | 'longitude'> {
  const remaining = distanceKmBetween(from, to)
  if (remaining <= 0 || distanceKm >= remaining) {
    return { latitude: to.latitude, longitude: to.longitude }
  }

  const fraction = distanceKm / remaining
  return {
    latitude: from.latitude + (to.latitude - from.latitude) * fraction,
    longitude: from.longitude + (to.longitude - from.longitude) * fraction,
  }
}

function resumeSpeedKph(vehicle: Vehicle): number {
  if (vehicle.health === 'critical') {
    return 12
  }
  if (vehicle.health === 'warning') {
    return 22
  }
  return 28
}

function withSampledAt(vehicle: Vehicle, occurredAt: number, next: Partial<Vehicle>): Vehicle {
  return {
    ...vehicle,
    ...next,
    position: {
      ...vehicle.position,
      ...next.position,
      sampledAt: occurredAt,
    },
    telemetry: {
      ...vehicle.telemetry,
      ...next.telemetry,
      sampledAt: occurredAt,
    },
    sensors: {
      ...vehicle.sensors,
      ...next.sensors,
      checkedAt: occurredAt,
    },
    lastUpdatedAt: occurredAt,
  }
}

function snapToDepot(
  vehicle: Vehicle,
  area: ServiceArea,
  occurredAt: number,
  commandHold: Vehicle['commandHold'],
  extra: Partial<Vehicle> = {},
): Vehicle {
  const depot = serviceAreaDepot(area)
  return withSampledAt(vehicle, occurredAt, {
    commandHold,
    motion: extra.motion ?? 'idle',
    position: {
      latitude: round(depot.latitude, 6),
      longitude: round(depot.longitude, 6),
      headingDegrees: vehicle.position.headingDegrees,
      sampledAt: occurredAt,
    },
    telemetry: {
      ...vehicle.telemetry,
      speedKph: extra.telemetry?.speedKph ?? 0,
      batteryPercent: extra.telemetry?.batteryPercent ?? vehicle.telemetry.batteryPercent,
      sampledAt: occurredAt,
    },
    ...extra,
  })
}

export function applySuccessfulCommand(
  vehicle: Vehicle,
  kind: VehicleCommandKind,
  serviceArea: ServiceArea,
  occurredAt: number,
): Vehicle {
  if (kind === 'emergency-stop') {
    return withSampledAt(vehicle, occurredAt, {
      commandHold: 'stopped',
      motion: 'idle',
      telemetry: {
        ...vehicle.telemetry,
        speedKph: 0,
        sampledAt: occurredAt,
      },
    })
  }

  if (kind === 'return-to-base') {
    if (isAtDepot(vehicle.position, serviceArea)) {
      return snapToDepot(vehicle, serviceArea, occurredAt, 'charging')
    }

    const headingDegrees = round(headingToward(vehicle.position, serviceAreaDepot(serviceArea)))
    return withSampledAt(vehicle, occurredAt, {
      commandHold: 'returning',
      motion: 'moving',
      position: {
        ...vehicle.position,
        headingDegrees,
        sampledAt: occurredAt,
      },
      telemetry: {
        ...vehicle.telemetry,
        speedKph: RETURN_SPEED_KPH,
        sampledAt: occurredAt,
      },
    })
  }

  return withSampledAt(vehicle, occurredAt, {
    commandHold: 'none',
    motion: 'moving',
    position: {
      ...vehicle.position,
      headingDegrees: round(normalizeHeading(vehicle.position.headingDegrees + 70)),
      sampledAt: occurredAt,
    },
    telemetry: {
      ...vehicle.telemetry,
      speedKph: Math.max(vehicle.telemetry.speedKph, 18),
      sampledAt: occurredAt,
    },
  })
}

export function advanceReturnToBase(
  vehicle: Vehicle,
  serviceArea: ServiceArea,
  sampledAt: number,
  intervalMs: number,
): Vehicle {
  const depot = serviceAreaDepot(serviceArea)
  const remainingKm = distanceKmBetween(vehicle.position, depot)
  if (remainingKm <= DEPOT_ARRIVAL_KM) {
    return snapToDepot(vehicle, serviceArea, sampledAt, 'charging')
  }

  const kinematicKm = RETURN_SPEED_KPH * (intervalMs / 3_600_000)
  const compressedKm =
    remainingKm * Math.min(1, RETURN_APPROACH_FRACTION_PER_SECOND * (intervalMs / 1_000))
  const nextPosition = stepToward(
    vehicle.position,
    depot,
    Math.min(remainingKm, Math.max(kinematicKm, compressedKm)),
  )

  return withSampledAt(vehicle, sampledAt, {
    commandHold: 'returning',
    motion: 'moving',
    position: {
      latitude: round(nextPosition.latitude, 6),
      longitude: round(nextPosition.longitude, 6),
      headingDegrees: round(headingToward(vehicle.position, depot)),
      sampledAt,
    },
    telemetry: {
      ...vehicle.telemetry,
      speedKph: RETURN_SPEED_KPH,
      batteryPercent: drainBattery(vehicle.telemetry.batteryPercent, kinematicKm),
      sampledAt,
    },
  })
}

export function advanceDepotCharge(
  vehicle: Vehicle,
  serviceArea: ServiceArea,
  sampledAt: number,
  intervalMs: number,
): Vehicle {
  const batteryPercent = chargeBattery(vehicle.telemetry.batteryPercent, intervalMs)
  if (batteryPercent >= CHARGE_COMPLETE_PERCENT) {
    return snapToDepot(vehicle, serviceArea, sampledAt, 'none', {
      motion: 'moving',
      telemetry: {
        ...vehicle.telemetry,
        speedKph: resumeSpeedKph(vehicle),
        batteryPercent,
        sampledAt,
      },
    })
  }

  return snapToDepot(vehicle, serviceArea, sampledAt, 'charging', {
    telemetry: {
      ...vehicle.telemetry,
      speedKph: 0,
      batteryPercent,
      sampledAt,
    },
  })
}

export function commandResultMessage(
  kind: VehicleCommandKind,
  outcome: 'succeeded' | 'failed',
  reason?: 'offline' | 'timeout',
): string {
  const label = COMMAND_KIND_LABELS[kind]
  if (outcome === 'failed') {
    if (reason === 'offline') {
      return `Communications were down, so the ${label} mock command was not delivered.`
    }
    if (reason === 'timeout') {
      return `The ${label} mock command failed after a timeout.`
    }
    return `The ${label} command failed in the deterministic demo scenario.`
  }

  if (kind === 'emergency-stop') {
    return 'Mock emergency stop applied. Speed is 0.'
  }
  if (kind === 'return-to-base') {
    return 'The mock vehicle is returning to the depot to recharge.'
  }
  return 'The mock vehicle confirmed the reroute command.'
}

export function createCommandAlert(
  vehicle: Vehicle,
  command: VehicleCommand,
  alertId: Alert['id'],
): Alert {
  const label = COMMAND_KIND_LABELS[command.kind]
  const succeeded = command.status === 'succeeded'

  return {
    id: alertId,
    vehicleId: vehicle.id,
    priority: succeeded ? 'info' : 'warning',
    code: succeeded ? 'command-applied' : 'command-failed',
    message: succeeded
      ? command.kind === 'emergency-stop'
        ? `Emergency stop applied to ${vehicle.displayName}. Speed is 0.`
        : command.kind === 'return-to-base'
          ? vehicle.commandHold === 'charging'
            ? `${vehicle.displayName} is holding at the depot to recharge.`
            : `${vehicle.displayName} is returning to the depot to recharge.`
          : `${vehicle.displayName} was rerouted.`
      : `${vehicle.displayName} ${label} mock command failed.`,
    occurredAt: command.completedAt ?? command.requestedAt,
  }
}
