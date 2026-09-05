import { getCommandDefinition } from '../domain/commands'
import type {
  Alert,
  PositionSample,
  ServiceArea,
  Vehicle,
  VehicleCommand,
  VehicleCommandKind,
} from '../domain/fleet'

const round = (value: number, places = 2) => {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

export function normalizeHeading(heading: number): number {
  return ((heading % 360) + 360) % 360
}

export function serviceAreaDepot(area: ServiceArea): Pick<PositionSample, 'latitude' | 'longitude'> {
  return {
    latitude: (area.bounds.north + area.bounds.south) / 2,
    longitude: (area.bounds.east + area.bounds.west) / 2,
  }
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
        speedKph: 16,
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

export function commandResultMessage(
  kind: VehicleCommandKind,
  outcome: 'succeeded' | 'failed',
  reason?: 'offline' | 'timeout',
): string {
  const label = getCommandDefinition(kind).label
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
    return 'The mock vehicle switched to a return-to-base path.'
  }
  return 'The mock vehicle confirmed the reroute command.'
}

export function createCommandAlert(
  vehicle: Vehicle,
  command: VehicleCommand,
  alertId: Alert['id'],
): Alert {
  const label = getCommandDefinition(command.kind).label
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
          ? `${vehicle.displayName} switched to a return-to-base path.`
          : `${vehicle.displayName} was rerouted.`
      : `${vehicle.displayName} ${label} mock command failed.`,
    occurredAt: command.completedAt ?? command.requestedAt,
  }
}
