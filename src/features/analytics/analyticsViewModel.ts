import type {
  AnalyticsSample,
  HealthCounts,
  HealthStatus,
  VehicleId,
  VehicleIdentity,
} from '../../domain/fleet'
import { getStatusCatalogEntry } from '../../presentation/statusCatalog'

export const CHART_WINDOW_MS = 120_000
export const MAX_CHART_SAMPLES = 60
export const MAX_RETAINED_CHART_SAMPLES = 120

export const CHART_WINDOW_OPTIONS = [
  { id: '30s', label: '30 seconds', windowMs: 30_000, maxSamples: 30 },
  { id: '2m', label: '2 minutes', windowMs: CHART_WINDOW_MS, maxSamples: MAX_CHART_SAMPLES },
  {
    id: 'all',
    label: 'All retained',
    windowMs: Number.POSITIVE_INFINITY,
    maxSamples: MAX_RETAINED_CHART_SAMPLES,
  },
] as const

export type ChartWindowId = (typeof CHART_WINDOW_OPTIONS)[number]['id']
export const DEFAULT_CHART_WINDOW_ID: ChartWindowId = '2m'

export interface AnalyticsChartPoint {
  readonly recordedAt: number
  readonly averageBatteryPercent: number
  readonly averageSpeedKph: number
  readonly onlineVehicleCount: number
  readonly vehicleCount: number
  readonly healthCounts: HealthCounts
  readonly selectedBatteryPercent?: number
  readonly selectedSpeedKph?: number
}

export interface HealthBarPoint {
  readonly key: HealthStatus
  readonly label: string
  readonly symbol: string
  readonly value: number
  readonly fill: string
  readonly stroke: string
}

export interface VehicleBarPoint {
  readonly vehicleId: VehicleId
  readonly label: string
  readonly shortLabel: string
  readonly batteryPercent: number
  readonly speedKph: number
  readonly selected: boolean
}

export interface AnalyticsChartModel {
  readonly points: readonly AnalyticsChartPoint[]
  readonly latest?: AnalyticsChartPoint
  readonly healthBars: readonly HealthBarPoint[]
  readonly vehicleBars: readonly VehicleBarPoint[]
  readonly truncated: boolean
  readonly windowMs: number
  readonly maxSamples: number
  readonly selectedVehicleId: VehicleId | null
  readonly selectedVehicleLabel?: string
}

export interface AnalyticsChartModelOptions {
  readonly windowMs?: number
  readonly maxSamples?: number
  readonly selectedVehicleId?: VehicleId | null
  readonly vehicles?: readonly VehicleIdentity[]
}

const HEALTH_BAR_ORDER: readonly HealthStatus[] = ['normal', 'warning', 'critical', 'offline']

export function getChartWindowOption(windowId: ChartWindowId = DEFAULT_CHART_WINDOW_ID) {
  return CHART_WINDOW_OPTIONS.find((option) => option.id === windowId) ?? CHART_WINDOW_OPTIONS[1]
}

function vehicleLabel(
  vehicleId: VehicleId,
  vehicles: readonly VehicleIdentity[],
): string {
  return vehicles.find((vehicle) => vehicle.id === vehicleId)?.displayName ?? vehicleId
}

function shortVehicleLabel(displayName: string, vehicleId: VehicleId): string {
  const stripped = displayName.replace(/^Haedam\s+/u, '')
  return stripped === displayName ? vehicleId.replace('vehicle-', '') : stripped
}

export function buildAnalyticsChartModel(
  samples: readonly AnalyticsSample[],
  options: AnalyticsChartModelOptions = {},
): AnalyticsChartModel {
  const windowMs = options.windowMs ?? CHART_WINDOW_MS
  const maxSamples = options.maxSamples ?? MAX_CHART_SAMPLES
  const selectedVehicleId = options.selectedVehicleId ?? null
  const vehicles = options.vehicles ?? []
  const latestSample = samples.at(-1)
  const windowStart = latestSample && Number.isFinite(windowMs) ? latestSample.recordedAt - windowMs : 0
  const windowed = samples.filter((sample) => sample.recordedAt >= windowStart)
  const truncated = windowed.length > maxSamples
  const points = windowed.slice(-maxSamples).map((sample) => {
    const selected = selectedVehicleId
      ? sample.vehicles.find((item) => item.vehicleId === selectedVehicleId)
      : undefined
    return {
      recordedAt: sample.recordedAt,
      averageBatteryPercent: sample.averageBatteryPercent,
      averageSpeedKph: sample.averageSpeedKph,
      onlineVehicleCount: sample.onlineVehicleCount,
      vehicleCount: sample.vehicleCount,
      healthCounts: sample.healthCounts,
      selectedBatteryPercent: selected?.batteryPercent,
      selectedSpeedKph: selected?.speedKph,
    }
  })
  const latest = points.at(-1)
  const selectedVehicleLabel = selectedVehicleId ? vehicleLabel(selectedVehicleId, vehicles) : undefined

  const healthBars: HealthBarPoint[] = HEALTH_BAR_ORDER.map((health) => {
    const presentation = getStatusCatalogEntry(health)
    return {
      key: health,
      label: presentation.label,
      symbol: presentation.symbol,
      value: latest?.healthCounts[health] ?? 0,
      fill: presentation.surface,
      stroke: presentation.color,
    }
  })

  const vehicleBars: VehicleBarPoint[] = (latestSample?.vehicles ?? []).map((item) => {
    const label = vehicleLabel(item.vehicleId, vehicles)
    return {
      vehicleId: item.vehicleId,
      label,
      shortLabel: shortVehicleLabel(label, item.vehicleId),
      batteryPercent: item.batteryPercent,
      speedKph: item.speedKph,
      selected: item.vehicleId === selectedVehicleId,
    }
  })

  return {
    points,
    latest,
    healthBars,
    vehicleBars,
    truncated,
    windowMs,
    maxSamples,
    selectedVehicleId,
    selectedVehicleLabel,
  }
}
