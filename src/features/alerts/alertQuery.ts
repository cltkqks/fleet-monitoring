import type { Alert, AlertCode, AlertPriority, VehicleIdentity } from '../../domain/fleet'
import { getAlertCategoryLabel, getAlertVehicleName } from './alertPresentation'

export type AlertPriorityFilter = 'all' | AlertPriority
export type AlertCategoryFilter = 'all' | AlertCode
export type AlertStatusFilter = 'all' | 'new' | 'acknowledged'

export interface AlertQuery {
  readonly priority: AlertPriorityFilter
  readonly category: AlertCategoryFilter
  readonly status: AlertStatusFilter
  readonly query: string
}

export const DEFAULT_ALERT_QUERY: AlertQuery = {
  priority: 'all',
  category: 'all',
  status: 'all',
  query: '',
}

export function normalizeAlertSearch(query: string): string {
  return query.trim().toLowerCase()
}

export function isAlertQueryActive(query: AlertQuery): boolean {
  return (
    query.priority !== 'all' ||
    query.category !== 'all' ||
    query.status !== 'all' ||
    normalizeAlertSearch(query.query).length > 0
  )
}

export function isAlertAcknowledged(
  alertId: Alert['id'],
  acknowledgedAlertIds: readonly Alert['id'][],
): boolean {
  return acknowledgedAlertIds.includes(alertId)
}

export function alertMatchesQuery(
  alert: Alert,
  vehicles: readonly VehicleIdentity[],
  query: AlertQuery,
  acknowledgedAlertIds: readonly Alert['id'][],
): boolean {
  if (query.priority !== 'all' && alert.priority !== query.priority) {
    return false
  }
  if (query.category !== 'all' && alert.code !== query.category) {
    return false
  }

  const acknowledged = isAlertAcknowledged(alert.id, acknowledgedAlertIds)
  if (query.status === 'new' && acknowledged) {
    return false
  }
  if (query.status === 'acknowledged' && !acknowledged) {
    return false
  }

  const needle = normalizeAlertSearch(query.query)
  if (needle.length === 0) {
    return true
  }

  const vehicleName = getAlertVehicleName(alert.vehicleId, vehicles)
  const haystack = [
    alert.message,
    alert.vehicleId,
    vehicleName,
    getAlertCategoryLabel(alert.code),
  ]
    .join(' ')
    .toLowerCase()

  return haystack.includes(needle)
}

export function filterAlerts(
  alerts: readonly Alert[],
  vehicles: readonly VehicleIdentity[],
  query: AlertQuery,
  acknowledgedAlertIds: readonly Alert['id'][],
): readonly Alert[] {
  return alerts.filter((alert) =>
    alertMatchesQuery(alert, vehicles, query, acknowledgedAlertIds),
  )
}
