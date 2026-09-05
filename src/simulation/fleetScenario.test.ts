import { getFleetInvariantErrors, getVehicleInvariantErrors } from '../domain/invariants'
import { makeVehicle } from '../test/vehicleFactory'
import { createAnalyticsSample, createFleetScenario, FLEET_SIZE } from './fleetScenario'

const START_TIME = Date.UTC(2026, 7, 30, 0, 0, 0)

describe('deterministic fleet scenario', () => {
  it('reproduces the complete snapshot with the same seed and clock', () => {
    const first = createFleetScenario({ seed: 'repeatable-seed', now: START_TIME })
    const second = createFleetScenario({ seed: 'repeatable-seed', now: START_TIME })
    const different = createFleetScenario({ seed: 'different-seed', now: START_TIME })

    expect(first).toEqual(second)
    expect(first.vehicles).not.toEqual(different.vehicles)
  })

  it('creates 12 fictional vehicles with all four health states and valid ranges', () => {
    const snapshot = createFleetScenario({ seed: 20260830, now: START_TIME })
    const vehicles = Object.values(snapshot.vehicles)

    expect(vehicles).toHaveLength(FLEET_SIZE)
    expect(new Set(vehicles.map((vehicle) => vehicle.health))).toEqual(
      new Set(['normal', 'warning', 'critical', 'offline']),
    )
    expect(vehicles.every((vehicle) => vehicle.id.startsWith('vehicle-'))).toBe(true)
    expect(vehicles.every((vehicle) => vehicle.displayName.startsWith('Haedam '))).toBe(true)
    expect(new Set(snapshot.alerts.map((alert) => alert.priority))).toEqual(
      new Set(['info', 'warning', 'critical']),
    )

    for (const vehicle of vehicles) {
      expect(getVehicleInvariantErrors(vehicle, snapshot.serviceArea)).toEqual([])
      expect(vehicle.telemetry.batteryPercent).toBeGreaterThanOrEqual(0)
      expect(vehicle.telemetry.batteryPercent).toBeLessThanOrEqual(100)
      expect(vehicle.telemetry.speedKph).toBeGreaterThanOrEqual(0)
      expect(vehicle.telemetry.speedKph).toBeLessThanOrEqual(120)
    }
  })

  it('keeps alert, command, operation, and trail vehicle references valid', () => {
    const snapshot = createFleetScenario({ seed: 'references', now: START_TIME })

    expect(getFleetInvariantErrors(snapshot)).toEqual([])
    expect(snapshot.operations).toHaveLength(FLEET_SIZE)
    expect(snapshot.operations.every((item) => item.kind === 'maintenance')).toBe(true)
    expect(snapshot.alerts.length).toBeGreaterThan(0)
  })

  it('derives analytics from online vehicles and keeps health counts independent', () => {
    const online = makeVehicle('vehicle-01', {
      telemetry: {
        speedKph: 30,
        batteryPercent: 80,
        communication: 'online',
        sampledAt: START_TIME,
      },
    })
    const warning = makeVehicle('vehicle-02', {
      health: 'warning',
      telemetry: {
        speedKph: 10,
        batteryPercent: 60,
        communication: 'degraded',
        sampledAt: START_TIME,
      },
    })
    const offline = makeVehicle('vehicle-03', {
      health: 'offline',
      telemetry: {
        speedKph: 0,
        batteryPercent: 5,
        communication: 'offline',
        sampledAt: START_TIME,
      },
    })

    const sample = createAnalyticsSample(
      [online, warning, offline],
      'analytics-derived',
      START_TIME,
    )

    expect(sample).toMatchObject({
      vehicleCount: 3,
      onlineVehicleCount: 2,
      averageBatteryPercent: 70,
      averageSpeedKph: 20,
      healthCounts: { normal: 1, warning: 1, critical: 0, offline: 1 },
      vehicles: [
        { vehicleId: 'vehicle-01', batteryPercent: 80, speedKph: 30 },
        { vehicleId: 'vehicle-02', batteryPercent: 60, speedKph: 10 },
        { vehicleId: 'vehicle-03', batteryPercent: 5, speedKph: 0 },
      ],
    })
  })
})
