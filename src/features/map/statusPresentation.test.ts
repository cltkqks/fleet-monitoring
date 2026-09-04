import { HEALTH_STATUSES } from './constants'
import {
  buildVehiclePreview,
  getStatusPresentation,
  statusIconIdFor,
} from './statusPresentation'
import { makeVehicle } from '../../test/vehicleFactory'

describe('status presentation', () => {
  it('distinguishes all four health states by color, shape, symbol, and label', () => {
    const shapes = HEALTH_STATUSES.map((health) => getStatusPresentation(health))

    expect(shapes.map((item) => item.label)).toEqual(['정상', '주의', '심각', '오프라인'])
    expect(shapes.map((item) => item.shape)).toEqual(['circle', 'triangle', 'diamond', 'ring'])
    expect(new Set(shapes.map((item) => item.color)).size).toBe(4)
    expect(new Set(shapes.map((item) => item.symbol)).size).toBe(4)
    expect(statusIconIdFor('warning', true)).toBe('fleet-status-warning-selected')
  })

  it('builds accessible vehicle preview fields from domain records', () => {
    const vehicle = makeVehicle('vehicle-05', {
      displayName: '해담 05',
      health: 'critical',
      lastUpdatedAt: Date.UTC(2026, 7, 30, 10, 0, 0),
      telemetry: {
        speedKph: 12.4,
        batteryPercent: 41,
        communication: 'degraded',
        sampledAt: Date.UTC(2026, 7, 30, 10, 0, 0),
      },
    })
    const preview = buildVehiclePreview(vehicle)

    expect(preview.accessibleLabel).toContain('해담 05')
    expect(preview.accessibleLabel).toContain('심각')
    expect(preview.speedLabel).toBe('12.4 km/h')
    expect(preview.batteryLabel).toBe('41%')
    expect(preview.lastUpdatedLabel).toMatch(/2026/)
  })
})
