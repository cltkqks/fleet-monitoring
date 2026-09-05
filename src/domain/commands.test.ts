import {
  commandsForVehicle,
  getCommandRisk,
  hasInFlightCommand,
  isHighRiskCommand,
  latestCommandForVehicle,
} from './commands'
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

  it('lists a vehicle command history newest first', () => {
    const commands: VehicleCommand[] = [
      {
        id: 'command-0001',
        vehicleId: 'vehicle-01',
        kind: 'reroute',
        status: 'succeeded',
        risk: 'low',
        requestedAt: 1,
        completedAt: 2,
      },
      {
        id: 'command-0002',
        vehicleId: 'vehicle-02',
        kind: 'emergency-stop',
        status: 'succeeded',
        risk: 'high',
        requestedAt: 3,
        completedAt: 4,
      },
      {
        id: 'command-0003',
        vehicleId: 'vehicle-01',
        kind: 'return-to-base',
        status: 'queued',
        risk: 'high',
        requestedAt: 5,
      },
    ]

    expect(commandsForVehicle(commands, 'vehicle-01').map((command) => command.id)).toEqual([
      'command-0003',
      'command-0001',
    ])
    expect(latestCommandForVehicle(commands, 'vehicle-01')?.id).toBe('command-0003')
    expect(commandsForVehicle(commands, 'vehicle-03')).toEqual([])
  })
})
