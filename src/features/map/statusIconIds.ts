import type { HealthStatus } from '../../domain/fleet'
import { STATUS_ICON_IDS, type StatusIconId } from './constants'

const selectedIconIds: Record<HealthStatus, StatusIconId> = {
  normal: STATUS_ICON_IDS['normal-selected'],
  warning: STATUS_ICON_IDS['warning-selected'],
  critical: STATUS_ICON_IDS['critical-selected'],
  offline: STATUS_ICON_IDS['offline-selected'],
}

const defaultIconIds: Record<HealthStatus, StatusIconId> = {
  normal: STATUS_ICON_IDS.normal,
  warning: STATUS_ICON_IDS.warning,
  critical: STATUS_ICON_IDS.critical,
  offline: STATUS_ICON_IDS.offline,
}

/** MapLibre sprite ids for a health marker — map-only concern. */
export function statusIconIdFor(health: HealthStatus, selected: boolean): StatusIconId {
  return selected ? selectedIconIds[health] : defaultIconIds[health]
}
