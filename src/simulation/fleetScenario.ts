import { createTrailRecord } from '../domain/fleetReducer'
import type {
  Alert,
  AnalyticsSample,
  FleetSnapshot,
  HealthCounts,
  HealthStatus,
  OperationsItem,
  SensorHealth,
  ServiceArea,
  Vehicle,
  VehicleId,
} from '../domain/fleet'
import { SeededRandom, type RandomSource } from './prng'

export const FLEET_SIZE = 12
export const DEFAULT_SCENARIO_SEED = 'fleet-monitoring-session-03'

export const MOCK_SERVICE_AREA: ServiceArea = {
  id: 'haedam-test-district',
  name: '해담 자율주행 시험 구역',
  bounds: {
    south: 37.37,
    north: 37.45,
    west: 127.06,
    east: 127.16,
  },
}

const healthPattern: readonly HealthStatus[] = [
  'normal',
  'normal',
  'warning',
  'normal',
  'critical',
  'normal',
  'offline',
  'normal',
  'warning',
  'normal',
  'offline',
  'normal',
]

const round = (value: number, places = 4) => {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

export function createSensorHealth(
  health: HealthStatus,
  checkedAt: number,
  variant = 0,
): SensorHealth {
  if (health === 'offline') {
    return {
      lidar: 'unavailable',
      cameras: 'unavailable',
      positioning: 'unavailable',
      checkedAt,
    }
  }
  if (health === 'critical') {
    const failedSensor = variant % 3
    return {
      lidar: failedSensor === 0 ? 'failed' : 'degraded',
      cameras: failedSensor === 1 ? 'failed' : 'degraded',
      positioning: failedSensor === 2 ? 'failed' : 'degraded',
      checkedAt,
    }
  }
  if (health === 'warning') {
    const degradedSensor = variant % 3
    return {
      lidar: degradedSensor === 0 ? 'degraded' : 'healthy',
      cameras: degradedSensor === 1 ? 'degraded' : 'healthy',
      positioning: degradedSensor === 2 ? 'degraded' : 'healthy',
      checkedAt,
    }
  }

  return {
    lidar: 'healthy',
    cameras: 'healthy',
    positioning: 'healthy',
    checkedAt,
  }
}

export function countHealth(vehicles: readonly Vehicle[]): HealthCounts {
  return vehicles.reduce<HealthCounts>(
    (counts, vehicle) => ({ ...counts, [vehicle.health]: counts[vehicle.health] + 1 }),
    { normal: 0, warning: 0, critical: 0, offline: 0 },
  )
}

export function createAnalyticsSample(
  vehicles: readonly Vehicle[],
  id: AnalyticsSample['id'],
  recordedAt: number,
): AnalyticsSample {
  const onlineVehicles = vehicles.filter((vehicle) => vehicle.health !== 'offline')
  const average = (values: readonly number[]) =>
    values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length

  return {
    id,
    recordedAt,
    vehicleCount: vehicles.length,
    onlineVehicleCount: onlineVehicles.length,
    averageBatteryPercent: round(
      average(onlineVehicles.map((vehicle) => vehicle.telemetry.batteryPercent)),
      2,
    ),
    averageSpeedKph: round(
      average(onlineVehicles.map((vehicle) => vehicle.telemetry.speedKph)),
      2,
    ),
    healthCounts: countHealth(vehicles),
  }
}

function createVehicle(
  index: number,
  now: number,
  random: RandomSource,
): Vehicle {
  const health = healthPattern[index]
  if (!health) {
    throw new Error(`No health state configured for vehicle index ${index}.`)
  }

  const row = Math.floor(index / 4)
  const column = index % 4
  const latitude = round(37.382 + row * 0.023 + random.between(-0.002, 0.002), 6)
  const longitude = round(127.075 + column * 0.022 + random.between(-0.002, 0.002), 6)
  const isOffline = health === 'offline'
  const speedRange =
    health === 'critical'
      ? ([5, 16] as const)
      : health === 'warning'
        ? ([16, 34] as const)
        : ([28, 52] as const)
  const speedKph = isOffline ? 0 : round(random.between(speedRange[0], speedRange[1]), 2)
  const vehicleNumber = String(index + 1).padStart(2, '0')

  return {
    id: `vehicle-${vehicleNumber}`,
    displayName: `해담 ${vehicleNumber}`,
    health,
    motion: speedKph > 1 ? 'moving' : 'idle',
    position: {
      latitude,
      longitude,
      headingDegrees: round(random.between(0, 360), 2) % 360,
      sampledAt: now,
    },
    telemetry: {
      speedKph,
      batteryPercent: round(random.between(36, 96), 2),
      communication:
        health === 'offline' ? 'offline' : health === 'normal' ? 'online' : 'degraded',
      sampledAt: now,
    },
    sensors: createSensorHealth(health, now, index),
    commandHold: 'none',
    lastUpdatedAt: now,
  }
}

function initialAlert(
  vehicle: Vehicle,
  index: number,
  now: number,
): Alert | undefined {
  if (vehicle.health === 'normal') {
    if (index > 1) {
      return undefined
    }

    return {
      id: `alert-initial-${String(index + 1).padStart(2, '0')}`,
      vehicleId: vehicle.id,
      priority: 'info',
      code: 'status-info',
      message: `${vehicle.displayName} 차량이 시험 구역 순찰을 시작했습니다.`,
      occurredAt: now,
    }
  }

  const isWarning = vehicle.health === 'warning'
  const isOffline = vehicle.health === 'offline'
  return {
    id: `alert-initial-${String(index + 1).padStart(2, '0')}`,
    vehicleId: vehicle.id,
    priority: isWarning ? 'warning' : 'critical',
    code: isWarning ? 'health-warning' : isOffline ? 'vehicle-offline' : 'health-critical',
    message: isWarning
      ? `${vehicle.displayName} 센서 신호가 저하되었습니다.`
      : isOffline
        ? `${vehicle.displayName} 통신이 끊겼습니다.`
        : `${vehicle.displayName}에 즉시 확인이 필요한 이상이 있습니다.`,
    occurredAt: now,
  }
}

const MAINTENANCE_TITLES = [
  'LiDAR 정기 점검',
  '카메라 캘리브레이션',
  '측위 안테나 점검',
  '제동 시스템 점검',
  '배터리 팩 점검',
  '통신 모듈 점검',
  '타이어 마모 점검',
  '냉각 계통 점검',
  '소프트웨어 업데이트',
  '센서 클리닝',
  '긴급 제동 점검',
  '차고 입고 점검',
] as const

function createOperation(vehicle: Vehicle, index: number, now: number): OperationsItem {
  const slotMs = 90 * 60 * 1000
  const durationMs = 60 * 60 * 1000
  const scheduledFor = now + (index + 1) * slotMs
  const status =
    vehicle.health === 'offline'
      ? 'blocked'
      : vehicle.health === 'critical'
        ? 'in-progress'
        : index % 5 === 0
          ? 'completed'
          : index % 3 === 0
            ? 'in-progress'
            : 'scheduled'

  return {
    id: `operation-${String(index + 1).padStart(2, '0')}`,
    vehicleId: vehicle.id,
    kind: 'maintenance',
    status,
    title: MAINTENANCE_TITLES[index] ?? '센서 정기 점검',
    scheduledFor,
    endsAt: scheduledFor + durationMs,
    updatedAt: now,
  }
}

export interface CreateFleetScenarioOptions {
  readonly seed?: number | string
  readonly now: number
  readonly random?: RandomSource
}

export function createFleetScenario({
  seed = DEFAULT_SCENARIO_SEED,
  now,
  random = new SeededRandom(seed),
}: CreateFleetScenarioOptions): FleetSnapshot {
  const vehicles = Array.from({ length: FLEET_SIZE }, (_, index) =>
    createVehicle(index, now, random),
  )
  const vehicleRecord = Object.fromEntries(
    vehicles.map((vehicle) => [vehicle.id, vehicle]),
  ) as Record<VehicleId, Vehicle>
  const alerts = vehicles.flatMap((vehicle, index) => {
    const alert = initialAlert(vehicle, index, now)
    return alert ? [alert] : []
  })

  return {
    serviceArea: MOCK_SERVICE_AREA,
    sequence: 0,
    asOf: now,
    vehicles: vehicleRecord,
    trails: createTrailRecord(
      vehicles.map((vehicle) => [vehicle.id, [vehicle.position]] as const),
    ),
    alerts,
    analytics: [createAnalyticsSample(vehicles, 'analytics-initial', now)],
    commands: [],
    operations: vehicles.map((vehicle, index) => createOperation(vehicle, index, now)),
  }
}
