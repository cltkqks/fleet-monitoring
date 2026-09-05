import { MOCK_SERVICE_AREA } from './fleetScenario'
import {
  advanceDepotCharge,
  advanceReturnToBase,
  applySuccessfulCommand,
  CHARGE_COMPLETE_PERCENT,
  drainBattery,
  isAtDepot,
  serviceAreaDepot,
} from './commandEffects'
import { makeVehicle } from '../test/vehicleFactory'

const START = Date.UTC(2026, 7, 30, 10, 0, 5)

describe('command effects', () => {
  it('stops a vehicle at speed 0 and can later reroute it', () => {
    const moving = makeVehicle('vehicle-01', { motion: 'moving' })
    const stopped = applySuccessfulCommand(moving, 'emergency-stop', MOCK_SERVICE_AREA, START)

    expect(stopped.commandHold).toBe('stopped')
    expect(stopped.motion).toBe('idle')
    expect(stopped.telemetry.speedKph).toBe(0)

    const rerouted = applySuccessfulCommand(
      stopped,
      'reroute',
      MOCK_SERVICE_AREA,
      START + 1_000,
    )
    expect(rerouted.commandHold).toBe('none')
    expect(rerouted.motion).toBe('moving')
    expect(rerouted.telemetry.speedKph).toBeGreaterThan(0)
    expect(rerouted.position.headingDegrees).not.toBe(stopped.position.headingDegrees)
  })

  it('points return-to-base at the depot and arrives, then charges until resume', () => {
    const moving = makeVehicle('vehicle-01', {
      latitude: 37.382,
      longitude: 127.075,
      telemetry: {
        speedKph: 40,
        batteryPercent: 42,
        communication: 'online',
        sampledAt: START,
      },
    })
    const returning = applySuccessfulCommand(moving, 'return-to-base', MOCK_SERVICE_AREA, START)

    expect(returning.commandHold).toBe('returning')
    expect(returning.motion).toBe('moving')
    expect(returning.telemetry.speedKph).toBe(16)
    expect(isAtDepot(returning.position, MOCK_SERVICE_AREA)).toBe(false)

    let current = returning
    for (let tick = 1; tick <= 40; tick += 1) {
      current = advanceReturnToBase(current, MOCK_SERVICE_AREA, START + tick * 1_000, 1_000)
      if (current.commandHold === 'charging') {
        break
      }
    }

    const depot = serviceAreaDepot(MOCK_SERVICE_AREA)
    expect(current.commandHold).toBe('charging')
    expect(current.motion).toBe('idle')
    expect(current.telemetry.speedKph).toBe(0)
    expect(current.position.latitude).toBeCloseTo(depot.latitude, 5)
    expect(current.position.longitude).toBeCloseTo(depot.longitude, 5)
    expect(isAtDepot(current.position, MOCK_SERVICE_AREA)).toBe(true)

    const batteryOnArrival = current.telemetry.batteryPercent
    current = advanceDepotCharge(current, MOCK_SERVICE_AREA, START + 41_000, 1_000)
    expect(current.commandHold).toBe('charging')
    expect(current.telemetry.batteryPercent).toBeGreaterThan(batteryOnArrival)

    for (let tick = 42; tick <= 200; tick += 1) {
      current = advanceDepotCharge(current, MOCK_SERVICE_AREA, START + tick * 1_000, 1_000)
      if (current.commandHold === 'none') {
        break
      }
    }

    expect(current.commandHold).toBe('none')
    expect(current.motion).toBe('moving')
    expect(current.telemetry.speedKph).toBeGreaterThan(0)
    expect(current.telemetry.batteryPercent).toBeGreaterThanOrEqual(CHARGE_COMPLETE_PERCENT)
    expect(isAtDepot(current.position, MOCK_SERVICE_AREA)).toBe(true)
  })

  it('holds and charges immediately when return-to-base is already at the depot', () => {
    const depot = serviceAreaDepot(MOCK_SERVICE_AREA)
    const atDepot = makeVehicle('vehicle-02', {
      latitude: depot.latitude,
      longitude: depot.longitude,
    })
    const charging = applySuccessfulCommand(atDepot, 'return-to-base', MOCK_SERVICE_AREA, START)

    expect(charging.commandHold).toBe('charging')
    expect(charging.motion).toBe('idle')
    expect(charging.telemetry.speedKph).toBe(0)
    expect(isAtDepot(charging.position, MOCK_SERVICE_AREA)).toBe(true)
  })

  it('drains battery by distance only, so a stationary tick does not decay', () => {
    expect(drainBattery(80, 0)).toBe(80)
    expect(drainBattery(80, 10)).toBeLessThan(80)
    expect(drainBattery(80, 10)).toBeGreaterThan(79)
  })
})
