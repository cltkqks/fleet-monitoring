import { createFleetScenario } from '../../simulation/fleetScenario'
import { makeVehicle } from '../../test/vehicleFactory'
import { buildTrailFeatureCollection, buildVehicleFeatureCollection } from './vehicleLayers'

const NOW = Date.UTC(2026, 7, 30, 10, 0, 0)

describe('vehicle and trail layer builders', () => {
  it('maps every valid vehicle to a stable GeoJSON feature id', () => {
    const snapshot = createFleetScenario({ now: NOW })
    const vehicles = Object.values(snapshot.vehicles)
    const result = buildVehicleFeatureCollection(vehicles, 'vehicle-05')

    expect(result.collection.features).toHaveLength(12)
    expect(result.skippedVehicleIds).toEqual([])
    expect(result.collection.features.map((feature) => feature.id)).toEqual(
      vehicles.map((vehicle) => vehicle.id),
    )
    expect(result.collection.features.find((feature) => feature.id === 'vehicle-05')?.properties.selected).toBe(
      true,
    )
    expect(result.collection.features[0]?.properties.headingDegrees).toBe(
      vehicles[0]?.position.headingDegrees,
    )
    expect(new Set(result.collection.features.map((feature) => feature.properties.health))).toEqual(
      new Set(['normal', 'warning', 'critical', 'offline']),
    )
  })

  it('omits invalid coordinates instead of emitting unplottable features', () => {
    const vehicles = [
      makeVehicle('vehicle-01', { latitude: 37.4, longitude: 127.1 }),
      makeVehicle('vehicle-02', { latitude: Number.NaN, longitude: 127.1 }),
      makeVehicle('vehicle-03', {
        position: {
          latitude: 37.4,
          longitude: Number.POSITIVE_INFINITY,
          headingDegrees: 0,
          sampledAt: NOW,
        },
      }),
    ]
    const result = buildVehicleFeatureCollection(vehicles, null)

    expect(result.collection.features.map((feature) => feature.id)).toEqual(['vehicle-01'])
    expect(result.skippedVehicleIds).toEqual(['vehicle-02', 'vehicle-03'])
  })

  it('builds a polyline from mock trail history and clears it when selection is empty', () => {
    const trail = [
      { latitude: 37.4, longitude: 127.1, headingDegrees: 0, sampledAt: NOW },
      { latitude: 37.401, longitude: 127.102, headingDegrees: 10, sampledAt: NOW + 1_000 },
      { latitude: Number.NaN, longitude: 127.103, headingDegrees: 10, sampledAt: NOW + 2_000 },
      { latitude: 37.403, longitude: 127.104, headingDegrees: 12, sampledAt: NOW + 3_000 },
    ]
    const selected = buildTrailFeatureCollection(trail, 'vehicle-01')
    const cleared = buildTrailFeatureCollection(trail, null)
    const tooShort = buildTrailFeatureCollection(trail.slice(0, 1), 'vehicle-01')

    expect(selected.pointCount).toBe(3)
    expect(selected.collection.features[0]?.geometry.coordinates).toEqual([
      [127.1, 37.4],
      [127.102, 37.401],
      [127.104, 37.403],
    ])
    expect(cleared.collection.features).toEqual([])
    expect(tooShort.collection.features).toEqual([])
  })

  it('replaces trail coordinates instead of accumulating a previous vehicle layer', () => {
    const first = buildTrailFeatureCollection(
      [
        { latitude: 37.4, longitude: 127.1, headingDegrees: 0, sampledAt: NOW },
        { latitude: 37.41, longitude: 127.11, headingDegrees: 0, sampledAt: NOW + 1_000 },
      ],
      'vehicle-01',
    )
    const second = buildTrailFeatureCollection(
      [
        { latitude: 37.42, longitude: 127.12, headingDegrees: 0, sampledAt: NOW },
        { latitude: 37.43, longitude: 127.13, headingDegrees: 0, sampledAt: NOW + 1_000 },
      ],
      'vehicle-02',
    )

    expect(first.collection.features[0]?.id).toBe('vehicle-01-trail')
    expect(second.collection.features[0]?.id).toBe('vehicle-02-trail')
    expect(second.collection.features[0]?.geometry.coordinates).toEqual([
      [127.12, 37.42],
      [127.13, 37.43],
    ])
  })
})
