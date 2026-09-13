import type { HealthStatus, MotionStatus, Vehicle, VehicleId } from '../domain/fleet'
import {
  formatBatteryPercent,
  formatDateTime,
  formatSpeedKph,
} from './formatters'

export type MarkerShape = 'circle' | 'triangle' | 'diamond' | 'ring'

/** Shared health visuals and labels — not owned by the map feature. */
export interface StatusCatalogEntry {
  readonly health: HealthStatus
  readonly label: string
  readonly shape: MarkerShape
  readonly color: string
  readonly surface: string
  readonly symbol: string
}

const catalog: Record<HealthStatus, StatusCatalogEntry> = {
  normal: {
    health: 'normal',
    label: 'Normal',
    shape: 'circle',
    color: '#146c43',
    surface: '#e2f5e9',
    symbol: '●',
  },
  warning: {
    health: 'warning',
    label: 'Warning',
    shape: 'triangle',
    color: '#765500',
    surface: '#fff4cc',
    symbol: '▲',
  },
  critical: {
    health: 'critical',
    label: 'Critical',
    shape: 'diamond',
    color: '#a3292a',
    surface: '#ffe8e7',
    symbol: '◆',
  },
  offline: {
    health: 'offline',
    label: 'Offline',
    shape: 'ring',
    color: '#46545f',
    surface: '#e9edf0',
    symbol: '○',
  },
}

const motionLabels: Record<MotionStatus, string> = {
  moving: 'Moving',
  idle: 'Idle',
}

export function getStatusCatalogEntry(health: HealthStatus): StatusCatalogEntry {
  return catalog[health]
}

export function getStatusLabel(health: HealthStatus): string {
  return catalog[health].label
}

export function getMotionLabel(motion: MotionStatus): string {
  return motionLabels[motion]
}

export interface VehiclePreview {
  readonly id: VehicleId
  readonly displayName: string
  readonly health: HealthStatus
  readonly healthLabel: string
  readonly motionLabel: string
  readonly lastUpdatedLabel: string
  readonly speedLabel: string
  readonly batteryLabel: string
  readonly accessibleLabel: string
  readonly isOffline: boolean
  readonly latitude: number
  readonly longitude: number
}

export function buildVehiclePreview(vehicle: Vehicle): VehiclePreview {
  const status = getStatusCatalogEntry(vehicle.health)
  const motionLabel = getMotionLabel(vehicle.motion)
  const lastUpdatedLabel = formatDateTime(vehicle.lastUpdatedAt)
  const speedLabel = formatSpeedKph(vehicle.telemetry.speedKph)
  const batteryLabel = formatBatteryPercent(vehicle.telemetry.batteryPercent)

  return {
    id: vehicle.id,
    displayName: vehicle.displayName,
    health: vehicle.health,
    healthLabel: status.label,
    motionLabel,
    lastUpdatedLabel,
    speedLabel,
    batteryLabel,
    accessibleLabel: `${vehicle.displayName}, ${vehicle.id}, ${status.label}, ${motionLabel}`,
    isOffline: vehicle.health === 'offline',
    latitude: vehicle.position.latitude,
    longitude: vehicle.position.longitude,
  }
}
