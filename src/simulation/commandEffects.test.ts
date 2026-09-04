import { MOCK_SERVICE_AREA } from './fleetScenario'
import { applySuccessfulCommand } from './commandEffects'
import { makeVehicle } from '../test/vehicleFactory'

describe('command effects', () => {
  it('stops a vehicle at speed 0 and can later reroute it', () => {
    const moving = makeVehicle('vehicle-01', { motion: 'moving' })
    const stopped = applySuccessfulCommand(
      moving,
      'emergency-stop',
      MOCK_SERVICE_AREA,
      Date.UTC(2026, 7, 30, 10, 0, 5),
    )

    expect(stopped.commandHold).toBe('stopped')
    expect(stopped.motion).toBe('idle')
    expect(stopped.telemetry.speedKph).toBe(0)

    const rerouted = applySuccessfulCommand(
      stopped,
      'reroute',
      MOCK_SERVICE_AREA,
      Date.UTC(2026, 7, 30, 10, 0, 6),
    )
    expect(rerouted.commandHold).toBe('none')
    expect(rerouted.motion).toBe('moving')
    expect(rerouted.telemetry.speedKph).toBeGreaterThan(0)
    expect(rerouted.position.headingDegrees).not.toBe(stopped.position.headingDegrees)
  })
})
