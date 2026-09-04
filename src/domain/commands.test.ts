import { getCommandRisk, hasInFlightCommand, isHighRiskCommand } from './commands'
import type { VehicleCommand } from './fleet'

describe('command catalog', () => {
  it('marks emergency-stop and return-to-base as high risk', () => {
    expect(isHighRiskCommand('emergency-stop')).toBe(true)
    expect(isHighRiskCommand('return-to-base')).toBe(true)
    expect(isHighRiskCommand('reroute')).toBe(false)
    expect(getCommandRisk('emergency-stop')).toBe('high')
    expect(getCommandRisk('reroute')).toBe('low')
  })

  it('detects in-flight commands per vehicle', () => {
    const commands: VehicleCommand[] = [
      {
        id: 'command-0001',
        vehicleId: 'vehicle-01',
        kind: 'emergency-stop',
        status: 'sent',
        risk: 'high',
        requestedAt: 1,
      },
      {
        id: 'command-0002',
        vehicleId: 'vehicle-02',
        kind: 'reroute',
        status: 'succeeded',
        risk: 'low',
        requestedAt: 1,
        completedAt: 2,
      },
    ]

    expect(hasInFlightCommand(commands, 'vehicle-01')).toBe(true)
    expect(hasInFlightCommand(commands, 'vehicle-02')).toBe(false)
  })
})
