import type { Alert, AlertCode, AlertPriority, VehicleId, VehicleIdentity } from '../../domain/fleet'

export interface AlertPriorityPresentation {
  readonly priority: AlertPriority
  readonly label: string
  readonly symbol: string
}

export const ALERT_PRIORITY_ORDER: readonly AlertPriority[] = ['info', 'warning', 'critical']

export const ALERT_CATEGORY_ORDER: readonly AlertCode[] = [
  'status-info',
  'health-warning',
  'health-critical',
  'vehicle-offline',
  'command-applied',
  'command-failed',
]

const priorityPresentations: Record<AlertPriority, AlertPriorityPresentation> = {
  info: { priority: 'info', label: 'Info', symbol: 'i' },
  warning: { priority: 'warning', label: 'Warning', symbol: '▲' },
  critical: { priority: 'critical', label: 'Critical', symbol: '◆' },
}

export const ALERT_CATEGORY_LABELS: Record<AlertCode, string> = {
  'status-info': 'Status info',
  'health-warning': 'Sensor warning',
  'health-critical': 'Vehicle fault',
  'vehicle-offline': 'Comms lost',
  'command-applied': 'Command applied',
  'command-failed': 'Command failed',
}

export function getAlertPriorityPresentation(priority: AlertPriority): AlertPriorityPresentation {
  return priorityPresentations[priority]
}

export function getAlertCategoryLabel(code: AlertCode): string {
  return ALERT_CATEGORY_LABELS[code]
}

export function getAlertVehicleName(
  vehicleId: VehicleId,
  vehicles: readonly VehicleIdentity[],
): string {
  return vehicles.find((vehicle) => vehicle.id === vehicleId)?.displayName ?? vehicleId
}

export function compareAlertsNewestFirst(left: Alert, right: Alert): number {
  if (left.occurredAt !== right.occurredAt) {
    return right.occurredAt - left.occurredAt
  }
  return right.id.localeCompare(left.id)
}

export function highestAlertPriority(
  alerts: readonly Alert[],
): AlertPriority | undefined {
  if (alerts.some((alert) => alert.priority === 'critical')) {
    return 'critical'
  }
  if (alerts.some((alert) => alert.priority === 'warning')) {
    return 'warning'
  }
  if (alerts.length > 0) {
    return 'info'
  }
  return undefined
}
