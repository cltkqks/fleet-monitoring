import { makeOperation, makeVehicle } from '../../test/vehicleFactory'
import { filterOperations, isOperationsQueryActive } from './operationsQuery'

const vehicles = [
  makeVehicle('vehicle-01', { displayName: 'Haedam 01' }),
  makeVehicle('vehicle-07', { displayName: 'Haedam 07', health: 'offline' }),
]

const items = [
  makeOperation('operation-01', { vehicleId: 'vehicle-01', status: 'scheduled', title: 'LiDAR scheduled inspection' }),
  makeOperation('operation-07', { vehicleId: 'vehicle-07', status: 'blocked', title: 'Communications module check' }),
]

describe('operationsQuery', () => {
  it('composes status and text search, then returns empty for unmatched queries', () => {
    const blocked = filterOperations(items, vehicles, { status: 'blocked', query: '' })
    expect(blocked.map((item) => item.id)).toEqual(['operation-07'])

    const named = filterOperations(items, vehicles, { status: 'all', query: 'Haedam 01' })
    expect(named.map((item) => item.id)).toEqual(['operation-01'])

    expect(filterOperations(items, vehicles, { status: 'completed', query: 'Haedam 01' })).toEqual([])
    expect(isOperationsQueryActive({ status: 'all', query: '  ' })).toBe(false)
    expect(isOperationsQueryActive({ status: 'blocked', query: '' })).toBe(true)
  })
})
