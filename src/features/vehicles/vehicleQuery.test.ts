import { makeVehicle } from '../../test/vehicleFactory'
import {
  filterVehicles,
  isQueryActive,
  isSelectedVehicleHidden,
  isVehicleStale,
  pickDefaultVehicleId,
  sortVehiclesById,
  vehicleMatchesQuery,
  vehiclesForMap,
} from './vehicleQuery'

const vehicles = [
  makeVehicle('vehicle-01', { displayName: 'Haedam 01', health: 'normal' }),
  makeVehicle('vehicle-03', { displayName: 'Haedam 03', health: 'warning' }),
  makeVehicle('vehicle-05', { displayName: 'Haedam 05', health: 'critical' }),
  makeVehicle('vehicle-07', { displayName: 'Haedam 07', health: 'offline' }),
  makeVehicle('vehicle-09', { displayName: 'Haedam 09', health: 'warning' }),
]

describe('vehicleQuery', () => {
  it('sorts by stable vehicle id so telemetry ticks cannot reorder rows', () => {
    const shuffled = [vehicles[3], vehicles[0], vehicles[4], vehicles[2], vehicles[1]]
    expect(sortVehiclesById(shuffled).map((vehicle) => vehicle.id)).toEqual([
      'vehicle-01',
      'vehicle-03',
      'vehicle-05',
      'vehicle-07',
      'vehicle-09',
    ])
  })

  it('combines health filter and case-insensitive id or name search', () => {
    const warningNamed = filterVehicles(vehicles, { health: 'warning', query: 'Haedam 0' })
    expect(warningNamed.map((vehicle) => vehicle.id)).toEqual(['vehicle-03', 'vehicle-09'])

    const byId = filterVehicles(vehicles, { health: 'all', query: 'VEHICLE-05' })
    expect(warningNamed).toHaveLength(2)
    expect(byId.map((vehicle) => vehicle.id)).toEqual(['vehicle-05'])
    expect(vehicleMatchesQuery(vehicles[0]!, { health: 'offline', query: '' })).toBe(false)
  })

  it('returns an empty collection for unmatched combined filters', () => {
    const none = filterVehicles(vehicles, { health: 'critical', query: 'Haedam 09' })
    expect(none).toEqual([])
    expect(isQueryActive({ health: 'all', query: '  ' })).toBe(false)
    expect(isQueryActive({ health: 'warning', query: '' })).toBe(true)
  })

  it('keeps selection hidden when the selected vehicle is filtered out', () => {
    const visible = filterVehicles(vehicles, { health: 'warning', query: '' })
    expect(isSelectedVehicleHidden(visible, 'vehicle-05')).toBe(true)
    expect(isSelectedVehicleHidden(visible, 'vehicle-03')).toBe(false)
    expect(isSelectedVehicleHidden(visible, null)).toBe(false)
  })

  it('builds map markers from the list filter and retains a hidden selection', () => {
    const visible = filterVehicles(vehicles, { health: 'warning', query: '' })
    expect(vehiclesForMap(visible, vehicles[0], false).map((vehicle) => vehicle.id)).toEqual([
      'vehicle-03',
      'vehicle-09',
    ])
    expect(
      vehiclesForMap(visible, vehicles[0], true).map((vehicle) => vehicle.id),
    ).toEqual(['vehicle-01', 'vehicle-03', 'vehicle-09'])
    expect(vehiclesForMap(visible, undefined, true)).toEqual(visible)
  })

  it('picks the most urgent vehicle as the default Fleet selection', () => {
    expect(pickDefaultVehicleId(vehicles)).toBe('vehicle-05')
    expect(
      pickDefaultVehicleId([
        makeVehicle('vehicle-02', { health: 'normal' }),
        makeVehicle('vehicle-04', { health: 'warning' }),
        makeVehicle('vehicle-08', { health: 'offline' }),
      ]),
    ).toBe('vehicle-04')
    expect(pickDefaultVehicleId([])).toBeNull()
  })

  it('treats offline health and communication as stale', () => {
    expect(isVehicleStale(vehicles[3]!)).toBe(true)
    expect(isVehicleStale(vehicles[0]!)).toBe(false)
  })
})
