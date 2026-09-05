import {
  CHART_WINDOW_MS,
  MAX_CHART_SAMPLES,
  buildAnalyticsChartModel,
  getChartWindowOption,
} from './analyticsViewModel'
import { makeAnalyticsSample, makeVehicle } from '../../test/vehicleFactory'
import { MockFleetRepository } from '../../repositories/MockFleetRepository'

const START = Date.UTC(2026, 7, 30, 10, 0, 0)

describe('analyticsViewModel', () => {
  it('derives chart series from Mock repository samples rather than a chart fixture', () => {
    let now = START
    const repository = new MockFleetRepository({
      seed: 'chart-source',
      clock: { now: () => now },
    })
    now += 1_000
    repository.advanceOneTick()
    const samples = repository.getSnapshot().analytics
    const model = buildAnalyticsChartModel(samples)

    expect(samples.length).toBeGreaterThan(1)
    expect(model.points).toHaveLength(samples.length)
    expect(model.points.at(-1)?.averageBatteryPercent).toBe(samples.at(-1)?.averageBatteryPercent)
    expect(model.points.at(-1)?.averageSpeedKph).toBe(samples.at(-1)?.averageSpeedKph)
    expect(model.latest?.healthCounts).toEqual(samples.at(-1)?.healthCounts)
    expect(model.vehicleBars).toHaveLength(12)
    expect(model.windowMs).toBe(CHART_WINDOW_MS)
    expect(model.maxSamples).toBe(MAX_CHART_SAMPLES)
  })

  it('applies the sample cap and reports an empty model', () => {
    const samples = Array.from({ length: 80 }, (_, index) =>
      makeAnalyticsSample(`analytics-${String(index + 1).padStart(4, '0')}`, {
        recordedAt: START + index * 1_000,
        averageBatteryPercent: 50 + index,
        averageSpeedKph: 20,
      }),
    )
    const capped = buildAnalyticsChartModel(samples, { windowMs: 1_000_000, maxSamples: 60 })
    expect(capped.points).toHaveLength(60)
    expect(capped.truncated).toBe(true)
    expect(capped.points[0]?.recordedAt).toBe(START + 20_000)

    const empty = buildAnalyticsChartModel([])
    expect(empty.points).toEqual([])
    expect(empty.latest).toBeUndefined()
    expect(empty.healthBars.every((bar) => bar.value === 0)).toBe(true)
    expect(empty.vehicleBars).toEqual([])
  })

  it('windows samples and overlays a selected vehicle series', () => {
    const vehicle = makeVehicle('vehicle-01', { displayName: 'Haedam 01' })
    const samples = [
      makeAnalyticsSample('analytics-0001', {
        recordedAt: START,
        averageBatteryPercent: 80,
        vehicles: [{ vehicleId: 'vehicle-01', batteryPercent: 90, speedKph: 40 }],
      }),
      makeAnalyticsSample('analytics-0002', {
        recordedAt: START + 20_000,
        averageBatteryPercent: 70,
        vehicles: [{ vehicleId: 'vehicle-01', batteryPercent: 60, speedKph: 10 }],
      }),
      makeAnalyticsSample('analytics-0003', {
        recordedAt: START + 40_000,
        averageBatteryPercent: 65,
        vehicles: [{ vehicleId: 'vehicle-01', batteryPercent: 55, speedKph: 8 }],
      }),
    ]

    const shortWindow = buildAnalyticsChartModel(samples, {
      ...getChartWindowOption('30s'),
      selectedVehicleId: 'vehicle-01',
      vehicles: [vehicle],
    })
    expect(shortWindow.points).toHaveLength(2)
    expect(shortWindow.points[0]?.recordedAt).toBe(START + 20_000)
    expect(shortWindow.selectedVehicleLabel).toBe('Haedam 01')
    expect(shortWindow.points.at(-1)?.selectedBatteryPercent).toBe(55)
    expect(shortWindow.vehicleBars[0]).toMatchObject({
      vehicleId: 'vehicle-01',
      shortLabel: '01',
      selected: true,
    })
  })
})
