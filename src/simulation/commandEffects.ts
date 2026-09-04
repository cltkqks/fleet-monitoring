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
      return `통신이 끊겨 ${label} Mock 명령을 전달하지 못했습니다.`
    }
    if (reason === 'timeout') {
      return `${label} Mock 명령이 시간 초과로 실패했습니다.`
    }
    return `결정적 데모 시나리오에서 ${label} 명령이 실패했습니다.`
  }

  if (kind === 'emergency-stop') {
    return 'Mock 긴급 정지가 적용되어 속도가 0입니다.'
  }
  if (kind === 'return-to-base') {
    return 'Mock 차량이 기지 복귀 경로로 전환되었습니다.'
  }
  return 'Mock 차량이 경로 변경 명령을 확인했습니다.'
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
        ? `${vehicle.displayName}에 긴급 정지가 적용되었습니다. 속도가 0입니다.`
        : command.kind === 'return-to-base'
          ? `${vehicle.displayName} 차량이 기지 복귀 경로로 전환되었습니다.`
          : `${vehicle.displayName}의 경로가 변경되었습니다.`
      : `${vehicle.displayName} ${label} Mock 명령이 실패했습니다.`,
    occurredAt: command.completedAt ?? command.requestedAt,
  }
}
