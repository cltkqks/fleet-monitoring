import { createFleetScenario } from '../simulation/fleetScenario'
import { makeAlert, makeAnalyticsSample, makeVehicle } from '../test/vehicleFactory'
import {
  getFleetInvariantErrors,
  getVehicleInvariantErrors,
  MAX_ALERTS,
  MAX_ANALYTICS_SAMPLES,
  MAX_COMMANDS,
} from './invariants'
import type { VehicleCommand } from './fleet'

const START = Date.UTC(2026, 7, 30, 10, 0, 0)

describe('fleet domain invariants', () => {
  it.each([
    [
      'heading',
      makeVehicle('vehicle-01', {
        position: {
          latitude: 37.4,
          longitude: 127.1,
          headingDegrees: Number.NaN,
          sampledAt: START,
        },
      }),
      'heading must be in [0, 360)',
    ],
    [
      'speed',
      makeVehicle('vehicle-01', {
        telemetry: {
          speedKph: Number.NaN,
          batteryPercent: 80,
          communication: 'online',
          sampledAt: START,
        },
      }),
      'speed must be in [0, 120]',
    ],
    [
      'battery',
      makeVehicle('vehicle-01', {
        telemetry: {
          speedKph: 32,
          batteryPercent: Number.POSITIVE_INFINITY,
          communication: 'online',
          sampledAt: START,
        },
      }),
      'battery must be in [0, 100]',
    ],
  ])('rejects non-finite %s telemetry', (_field, vehicle, expected) => {
    const scenario = createFleetScenario({ seed: 'invariant-finite', now: START })

    expect(getVehicleInvariantErrors(vehicle, scenario.serviceArea)).toContain(
      `vehicle-01: ${expected}`,
    )
  })

  it('rejects a charging hold that is still moving', () => {
    const scenario = createFleetScenario({ seed: 'invariant-charging', now: START })
    const vehicle = makeVehicle('vehicle-01', {
      commandHold: 'charging',
      motion: 'moving',
      telemetry: {
        speedKph: 18,
        batteryPercent: 40,
        communication: 'online',
        sampledAt: START,
      },
    })

    expect(getVehicleInvariantErrors(vehicle, scenario.serviceArea)).toContain(
      'vehicle-01: charging hold requires idle motion and 0 speed',
    )
  })

  it('reports every advertised bounded-history overflow', () => {
    const scenario = createFleetScenario({ seed: 'invariant-bounds', now: START })
    const command = (index: number): VehicleCommand => ({
      id: `command-${String(index).padStart(4, '0')}`,
      vehicleId: 'vehicle-01',
      kind: 'reroute',
      risk: 'low',
      status: 'succeeded',
      requestedAt: START + index,
      completedAt: START + index + 1,
    })
    const overflowing = {
      ...scenario,
      alerts: Array.from({ length: MAX_ALERTS + 1 }, (_, index) =>
        makeAlert(`alert-${String(index).padStart(4, '0')}`),
      ),
      analytics: Array.from({ length: MAX_ANALYTICS_SAMPLES + 1 }, (_, index) =>
        makeAnalyticsSample(`analytics-${String(index).padStart(4, '0')}`),
      ),
      commands: Array.from({ length: MAX_COMMANDS + 1 }, (_, index) => command(index)),
    }

    expect(getFleetInvariantErrors(overflowing)).toEqual(
      expect.arrayContaining([
        `fleet: alert history exceeds ${MAX_ALERTS} records`,
        `fleet: analytics history exceeds ${MAX_ANALYTICS_SAMPLES} samples`,
        `fleet: command history exceeds ${MAX_COMMANDS} records`,
      ]),
    )
  })
})
