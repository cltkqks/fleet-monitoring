import { makeOperation } from '../test/vehicleFactory'
import {
  canTransitionOperation,
  findOverlappingOperations,
  getOperationScheduleErrors,
} from './operations'

describe('operations invariants', () => {
  it('rejects invalid dates and overlapping active windows', () => {
    const invalid = makeOperation('operation-bad', {
      scheduledFor: 2,
      endsAt: 1,
    })
    expect(getOperationScheduleErrors(invalid)).toEqual([
      'operation operation-bad: endsAt must be after scheduledFor',
    ])

    const first = makeOperation('operation-01', {
      vehicleId: 'vehicle-01',
      status: 'scheduled',
      scheduledFor: 0,
      endsAt: 100,
    })
    const second = makeOperation('operation-02', {
      vehicleId: 'vehicle-01',
      status: 'in-progress',
      scheduledFor: 50,
      endsAt: 150,
    })
    const completed = makeOperation('operation-03', {
      vehicleId: 'vehicle-01',
      status: 'completed',
      scheduledFor: 40,
      endsAt: 80,
    })

    expect(findOverlappingOperations([first, second])).toEqual([
      'operation operation-01 overlaps operation-02 for vehicle-01',
    ])
    expect(findOverlappingOperations([first, completed])).toEqual([])
  })

  it('allows only documented status transitions', () => {
    expect(canTransitionOperation('scheduled', 'in-progress')).toBe(true)
    expect(canTransitionOperation('completed', 'scheduled')).toBe(false)
    expect(canTransitionOperation('blocked', 'scheduled')).toBe(true)
  })
})
