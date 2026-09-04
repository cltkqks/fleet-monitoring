import type { AnalyticsSample, HealthCounts, HealthStatus } from '../../domain/fleet'
import { getStatusPresentation } from '../map/statusPresentation'

export const CHART_WINDOW_MS = 120_000
export const MAX_CHART_SAMPLES = 60

export interface AnalyticsChartPoint {
  readonly recordedAt: number
  readonly averageBatteryPercent: number
  readonly averageSpeedKph: number
  readonly onlineVehicleCount: number
  readonly vehicleCount: number
  readonly healthCounts: HealthCounts
}

export interface HealthBarPoint {
  readonly key: HealthStatus
  readonly label: string
  readonly symbol: string
  readonly value: number
  readonly fill: string
  readonly stroke: string
}

export interface AnalyticsChartModel {
  readonly points: readonly AnalyticsChartPoint[]
  readonly latest?: AnalyticsChartPoint
  readonly healthBars: readonly HealthBarPoint[]
  readonly truncated: boolean
  readonly windowMs: number
  readonly maxSamples: number
}

const HEALTH_BAR_ORDER: readonly HealthStatus[] = ['normal', 'warning', 'critical', 'offline']

export function buildAnalyticsChartModel(
  samples: readonly AnalyticsSample[],
  options: { readonly windowMs?: number; readonly maxSamples?: number } = {},
): AnalyticsChartModel {
  const windowMs = options.windowMs ?? CHART_WINDOW_MS
  const maxSamples = options.maxSamples ?? MAX_CHART_SAMPLES
  const latestSample = samples.at(-1)
  const windowStart = latestSample ? latestSample.recordedAt - windowMs : 0
  const windowed = samples.filter((sample) => sample.recordedAt >= windowStart)
  const truncated = windowed.length > maxSamples
  const points = windowed.slice(-maxSamples).map((sample) => ({
    recordedAt: sample.recordedAt,
    averageBatteryPercent: sample.averageBatteryPercent,
    averageSpeedKph: sample.averageSpeedKph,
    onlineVehicleCount: sample.onlineVehicleCount,
    vehicleCount: sample.vehicleCount,
    healthCounts: sample.healthCounts,
  }))
  const latest = points.at(-1)

  const healthBars: HealthBarPoint[] = HEALTH_BAR_ORDER.map((health) => {
    const presentation = getStatusPresentation(health)
    return {
      key: health,
      label: presentation.label,
      symbol: presentation.symbol,
      value: latest?.healthCounts[health] ?? 0,
      fill: presentation.surface,
      stroke: presentation.color,
    }
  })

  return {
    points,
    latest,
    healthBars,
    truncated,
    windowMs,
    maxSamples,
  }
}
