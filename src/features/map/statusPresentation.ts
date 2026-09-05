import type { HealthStatus, MotionStatus, Vehicle, VehicleId } from '../../domain/fleet'
import {
  formatBatteryPercent,
  formatDateTime,
  formatSpeedKph,
} from '../../presentation/formatters'
import { STATUS_ICON_IDS, type StatusIconId } from './constants'

export { formatDateTime as formatTimestamp, formatSpeedKph } from '../../presentation/formatters'

export type MarkerShape = 'circle' | 'triangle' | 'diamond' | 'ring'

export interface StatusPresentation {
  readonly health: HealthStatus
  readonly label: string
  readonly shape: MarkerShape
  readonly color: string
  readonly surface: string
  readonly symbol: string
  readonly iconId: StatusIconId
  readonly selectedIconId: StatusIconId
}

const presentations: Record<HealthStatus, StatusPresentation> = {
  normal: {
    health: 'normal',
    label: 'Normal',
    shape: 'circle',
    color: '#146c43',
    surface: '#e2f5e9',
    symbol: '●',
    iconId: STATUS_ICON_IDS.normal,
    selectedIconId: STATUS_ICON_IDS['normal-selected'],
  },
  warning: {
    health: 'warning',
    label: 'Warning',
    shape: 'triangle',
    color: '#765500',
    surface: '#fff4cc',
    symbol: '▲',
    iconId: STATUS_ICON_IDS.warning,
    selectedIconId: STATUS_ICON_IDS['warning-selected'],
  },
  critical: {
    health: 'critical',
    label: 'Critical',
    shape: 'diamond',
    color: '#a3292a',
    surface: '#ffe8e7',
    symbol: '◆',
    iconId: STATUS_ICON_IDS.critical,
    selectedIconId: STATUS_ICON_IDS['critical-selected'],
  },
  offline: {
    health: 'offline',
    label: 'Offline',
    shape: 'ring',
    color: '#46545f',
    surface: '#e9edf0',
    symbol: '○',
    iconId: STATUS_ICON_IDS.offline,
    selectedIconId: STATUS_ICON_IDS['offline-selected'],
  },
}

const motionLabels: Record<MotionStatus, string> = {
  moving: 'Moving',
  idle: 'Idle',
}

export function getStatusPresentation(health: HealthStatus): StatusPresentation {
  return presentations[health]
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
  const status = getStatusPresentation(vehicle.health)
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

export function statusIconIdFor(health: HealthStatus, selected: boolean): StatusIconId {
  const presentation = getStatusPresentation(health)
  return selected ? presentation.selectedIconId : presentation.iconId
}
