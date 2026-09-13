import type { HealthStatus } from '../domain/fleet'
import { makeVehicle } from '../test/vehicleFactory'
import {
  buildVehiclePreview,
  getStatusCatalogEntry,
} from './statusCatalog'

const HEALTH_STATUSES: readonly HealthStatus[] = ['normal', 'warning', 'critical', 'offline']

describe('status catalog', () => {
  it('distinguishes all four health states by color, shape, symbol, and label', () => {
    const entries = HEALTH_STATUSES.map((health) => getStatusCatalogEntry(health))

    expect(entries.map((item) => item.label)).toEqual(['Normal', 'Warning', 'Critical', 'Offline'])
    expect(entries.map((item) => item.shape)).toEqual(['circle', 'triangle', 'diamond', 'ring'])
    expect(new Set(entries.map((item) => item.color)).size).toBe(4)
    expect(new Set(entries.map((item) => item.symbol)).size).toBe(4)
  })

  it('builds accessible vehicle preview fields from domain records', () => {
    const vehicle = makeVehicle('vehicle-05', {
      displayName: 'Haedam 05',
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

    expect(preview.accessibleLabel).toContain('Haedam 05')
    expect(preview.accessibleLabel).toContain('Critical')
    expect(preview.speedLabel).toBe('12.4 km/h')
    expect(preview.batteryLabel).toBe('41%')
    expect(preview.lastUpdatedLabel).toMatch(/2026/)
  })
})
