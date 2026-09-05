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
  name: 'Haedam autonomous driving test district',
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
    vehicles: [...vehicles]
      .sort((left, right) => left.id.localeCompare(right.id))
      .map((vehicle) => ({
        vehicleId: vehicle.id,
        batteryPercent: round(vehicle.telemetry.batteryPercent, 2),
        speedKph: round(vehicle.telemetry.speedKph, 2),
      })),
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
    displayName: `Haedam ${vehicleNumber}`,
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
      message: `${vehicle.displayName} started a test-district patrol.`,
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
      ? `${vehicle.displayName} sensor signal is degraded.`
      : isOffline
        ? `${vehicle.displayName} communications were lost.`
        : `${vehicle.displayName} has a fault that needs immediate review.`,
    occurredAt: now,
  }
}

const MAINTENANCE_TITLES = [
  'LiDAR scheduled inspection',
  'Camera calibration',
  'Positioning antenna check',
  'Brake system inspection',
  'Battery pack inspection',
  'Communications module check',
  'Tire wear inspection',
  'Cooling system inspection',
  'Software update',
  'Sensor cleaning',
  'Emergency brake check',
  'Depot intake inspection',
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
    title: MAINTENANCE_TITLES[index] ?? 'Scheduled sensor inspection',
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
