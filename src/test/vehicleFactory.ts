import type {
  Alert,
  AlertCode,
  AlertPriority,
  AnalyticsSample,
  HealthCounts,
  HealthStatus,
  MotionStatus,
  OperationsItem,
  OperationsStatus,
  SensorHealth,
  Telemetry,
  Vehicle,
  VehicleAnalyticsPoint,
  VehicleCommandHold,
  VehicleId,
} from '../domain/fleet'

const START = Date.UTC(2026, 7, 30, 10, 0, 0)

interface VehicleOverrides {
  readonly displayName?: string
  readonly health?: HealthStatus
  readonly motion?: MotionStatus
  readonly latitude?: number
  readonly longitude?: number
  readonly lastUpdatedAt?: number
  readonly position?: Vehicle['position']
  readonly telemetry?: Telemetry
  readonly sensors?: SensorHealth
  readonly commandHold?: VehicleCommandHold
}

export function makeVehicle(id: VehicleId, overrides: VehicleOverrides = {}): Vehicle {
  const health = overrides.health ?? 'normal'
  const sampledAt = overrides.lastUpdatedAt ?? START
  const isOffline = health === 'offline'
  const latitude = overrides.position?.latitude ?? overrides.latitude ?? 37.4
  const longitude = overrides.position?.longitude ?? overrides.longitude ?? 127.1

  return {
    id,
    displayName: overrides.displayName ?? id.replace('vehicle-', 'Haedam '),
    health,
    motion: overrides.motion ?? (isOffline ? 'idle' : 'moving'),
    position: {
      latitude,
      longitude,
      headingDegrees: overrides.position?.headingDegrees ?? 90,
      sampledAt: overrides.position?.sampledAt ?? sampledAt,
    },
    telemetry: overrides.telemetry ?? {
      speedKph: isOffline ? 0 : 32,
      batteryPercent: 80,
      communication: isOffline ? 'offline' : 'online',
      sampledAt,
    },
    sensors: overrides.sensors ?? {
      lidar: isOffline ? 'unavailable' : 'healthy',
      cameras: isOffline ? 'unavailable' : 'healthy',
      positioning: isOffline ? 'unavailable' : 'healthy',
      checkedAt: sampledAt,
    },
    commandHold: overrides.commandHold ?? 'none',
    lastUpdatedAt: sampledAt,
  }
}

interface OperationOverrides {
  readonly vehicleId?: VehicleId
  readonly status?: OperationsStatus
  readonly title?: string
  readonly scheduledFor?: number
  readonly endsAt?: number
}

export function makeOperation(
  id: OperationsItem['id'],
  overrides: OperationOverrides = {},
): OperationsItem {
  const scheduledFor = overrides.scheduledFor ?? START
  return {
    id,
    vehicleId: overrides.vehicleId ?? 'vehicle-01',
    kind: 'maintenance',
    status: overrides.status ?? 'scheduled',
    title: overrides.title ?? 'LiDAR scheduled inspection',
    scheduledFor,
    endsAt: overrides.endsAt ?? scheduledFor + 60 * 60 * 1000,
    updatedAt: START,
  }
}

interface AlertOverrides {
  readonly vehicleId?: VehicleId
  readonly priority?: AlertPriority
  readonly code?: AlertCode
  readonly message?: string
  readonly occurredAt?: number
}

export function makeAlert(id: Alert['id'], overrides: AlertOverrides = {}): Alert {
  return {
    id,
    vehicleId: overrides.vehicleId ?? 'vehicle-01',
    priority: overrides.priority ?? 'warning',
    code: overrides.code ?? 'health-warning',
    message: overrides.message ?? 'Test alert',
    occurredAt: overrides.occurredAt ?? START,
  }
}

interface AnalyticsOverrides {
  readonly recordedAt?: number
  readonly vehicleCount?: number
  readonly onlineVehicleCount?: number
  readonly averageBatteryPercent?: number
  readonly averageSpeedKph?: number
  readonly healthCounts?: HealthCounts
  readonly vehicles?: readonly VehicleAnalyticsPoint[]
}

export function makeAnalyticsSample(
  id: AnalyticsSample['id'],
  overrides: AnalyticsOverrides = {},
): AnalyticsSample {
  return {
    id,
    recordedAt: overrides.recordedAt ?? START,
    vehicleCount: overrides.vehicleCount ?? 12,
    onlineVehicleCount: overrides.onlineVehicleCount ?? 10,
    averageBatteryPercent: overrides.averageBatteryPercent ?? 72,
    averageSpeedKph: overrides.averageSpeedKph ?? 31,
    healthCounts: overrides.healthCounts ?? { normal: 7, warning: 2, critical: 1, offline: 2 },
    vehicles: overrides.vehicles ?? [],
  }
}
