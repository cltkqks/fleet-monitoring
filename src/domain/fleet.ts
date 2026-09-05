export type VehicleId = `vehicle-${string}`
export type HealthStatus = 'normal' | 'warning' | 'critical' | 'offline'
export type MotionStatus = 'moving' | 'idle'
export type VehicleCommandHold = 'none' | 'stopped' | 'returning' | 'charging'
export type CommunicationStatus = 'online' | 'degraded' | 'offline'
export type SensorStatus = 'healthy' | 'degraded' | 'failed' | 'unavailable'

export interface ServiceArea {
  readonly id: string
  readonly name: string
  readonly bounds: {
    readonly north: number
    readonly south: number
    readonly east: number
    readonly west: number
  }
}

export interface PositionSample {
  readonly latitude: number
  readonly longitude: number
  readonly headingDegrees: number
  readonly sampledAt: number
}

export interface Telemetry {
  readonly speedKph: number
  readonly batteryPercent: number
  readonly communication: CommunicationStatus
  readonly sampledAt: number
}

export interface SensorHealth {
  readonly lidar: SensorStatus
  readonly cameras: SensorStatus
  readonly positioning: SensorStatus
  readonly checkedAt: number
}

export interface VehicleIdentity {
  readonly id: VehicleId
  readonly displayName: string
}

export interface Vehicle extends VehicleIdentity {
  readonly health: HealthStatus
  readonly motion: MotionStatus
  readonly position: PositionSample
  readonly telemetry: Telemetry
  readonly sensors: SensorHealth
  readonly commandHold: VehicleCommandHold
  readonly lastUpdatedAt: number
}

export type AlertPriority = 'info' | 'warning' | 'critical'
export type AlertCode =
  | 'status-info'
  | 'health-warning'
  | 'health-critical'
  | 'vehicle-offline'
  | 'command-applied'
  | 'command-failed'

export interface Alert {
  readonly id: `alert-${string}`
  readonly vehicleId: VehicleId
  readonly priority: AlertPriority
  readonly code: AlertCode
  readonly message: string
  readonly occurredAt: number
}

export interface HealthCounts {
  readonly normal: number
  readonly warning: number
  readonly critical: number
  readonly offline: number
}

export interface VehicleAnalyticsPoint {
  readonly vehicleId: VehicleId
  readonly batteryPercent: number
  readonly speedKph: number
}

export interface AnalyticsSample {
  readonly id: `analytics-${string}`
  readonly recordedAt: number
  readonly vehicleCount: number
  readonly onlineVehicleCount: number
  readonly averageBatteryPercent: number
  readonly averageSpeedKph: number
  readonly healthCounts: HealthCounts
  readonly vehicles: readonly VehicleAnalyticsPoint[]
}

export type VehicleCommandKind = 'emergency-stop' | 'return-to-base' | 'reroute'
export type VehicleCommandStatus = 'queued' | 'sent' | 'succeeded' | 'failed'
export type CommandRisk = 'low' | 'high'

export interface VehicleCommand {
  readonly id: `command-${string}`
  readonly vehicleId: VehicleId
  readonly kind: VehicleCommandKind
  readonly status: VehicleCommandStatus
  readonly risk: CommandRisk
  readonly requestedAt: number
  readonly completedAt?: number
  readonly resultMessage?: string
}

export type OperationsKind = 'dispatch' | 'charging' | 'maintenance'
export type OperationsStatus = 'scheduled' | 'in-progress' | 'completed' | 'blocked'

export interface OperationsItem {
  readonly id: `operation-${string}`
  readonly vehicleId: VehicleId
  readonly kind: OperationsKind
  readonly status: OperationsStatus
  readonly title: string
  readonly scheduledFor: number
  readonly endsAt: number
  readonly updatedAt: number
}

interface EventBase {
  readonly id: `event-${string}`
  readonly occurredAt: number
}

export interface VehicleUpdatedEvent extends EventBase {
  readonly type: 'vehicle-updated'
  readonly cause: 'tick' | 'scenario'
  readonly vehicle: Vehicle
}

export interface VehicleHealthChangedEvent extends EventBase {
  readonly type: 'vehicle-health-changed'
  readonly vehicleId: VehicleId
  readonly previousHealth: HealthStatus
  readonly health: HealthStatus
}

export interface AlertRaisedEvent extends EventBase {
  readonly type: 'alert-raised'
  readonly alert: Alert
}

export interface AnalyticsSampledEvent extends EventBase {
  readonly type: 'analytics-sampled'
  readonly sample: AnalyticsSample
}

export interface CommandStatusChangedEvent extends EventBase {
  readonly type: 'command-status-changed'
  readonly command: VehicleCommand
}

export interface OperationsItemUpdatedEvent extends EventBase {
  readonly type: 'operations-item-updated'
  readonly item: OperationsItem
}

export type FleetDomainEvent =
  | VehicleUpdatedEvent
  | VehicleHealthChangedEvent
  | AlertRaisedEvent
  | AnalyticsSampledEvent
  | CommandStatusChangedEvent
  | OperationsItemUpdatedEvent

export interface FleetEventBatch {
  readonly id: `batch-${string}`
  readonly occurredAt: number
  readonly events: readonly FleetDomainEvent[]
}

export interface FleetSnapshot {
  readonly serviceArea: ServiceArea
  readonly sequence: number
  readonly asOf: number
  readonly vehicles: Readonly<Record<VehicleId, Vehicle>>
  readonly trails: Readonly<Record<VehicleId, readonly PositionSample[]>>
  readonly alerts: readonly Alert[]
  readonly analytics: readonly AnalyticsSample[]
  readonly commands: readonly VehicleCommand[]
  readonly operations: readonly OperationsItem[]
}
