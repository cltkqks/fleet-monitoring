import type { HealthStatus } from '../../domain/fleet'

export const VEHICLE_SOURCE_ID = 'fleet-vehicles'
export const TRAIL_SOURCE_ID = 'fleet-vehicle-trail'
export const VEHICLE_LAYER_ID = 'fleet-vehicle-markers'
export const HEADING_LAYER_ID = 'fleet-vehicle-headings'
export const TRAIL_LAYER_ID = 'fleet-vehicle-trail-line'
export const VEHICLE_POINTER_LAYER_IDS = [VEHICLE_LAYER_ID, HEADING_LAYER_ID] as const

export const STATUS_ICON_SIZE = 48
export const HEADING_ICON_SIZE = 64
export const HEADING_ICON_ID = 'fleet-heading-chevron'
export const DEFAULT_MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'
export const CARTO_RASTER_TILE_URL = 'https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png'
export const MAP_GLYPHS_URL = 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf'

export const STATUS_ICON_IDS = {
  normal: 'fleet-status-normal',
  warning: 'fleet-status-warning',
  critical: 'fleet-status-critical',
  offline: 'fleet-status-offline',
  'normal-selected': 'fleet-status-normal-selected',
  'warning-selected': 'fleet-status-warning-selected',
  'critical-selected': 'fleet-status-critical-selected',
  'offline-selected': 'fleet-status-offline-selected',
} as const

export type StatusIconId = (typeof STATUS_ICON_IDS)[keyof typeof STATUS_ICON_IDS]
export type MapIconId = StatusIconId | typeof HEADING_ICON_ID

export const HEALTH_STATUSES: readonly HealthStatus[] = ['normal', 'warning', 'critical', 'offline']
