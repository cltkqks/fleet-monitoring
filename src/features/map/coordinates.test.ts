import { isValidWgs84Coordinate, lngLatTuple } from './coordinates'

describe('map coordinates', () => {
  it('accepts finite WGS84 values and rejects invalid input', () => {
    expect(isValidWgs84Coordinate(37.4, 127.1)).toBe(true)
    expect(isValidWgs84Coordinate(90, 180)).toBe(true)
    expect(isValidWgs84Coordinate(-90, -180)).toBe(true)
    expect(isValidWgs84Coordinate(Number.NaN, 127)).toBe(false)
    expect(isValidWgs84Coordinate(37, Number.POSITIVE_INFINITY)).toBe(false)
    expect(isValidWgs84Coordinate(91, 0)).toBe(false)
    expect(isValidWgs84Coordinate(0, 181)).toBe(false)
  })

  it('returns MapLibre [lng, lat] tuples only for valid points', () => {
    expect(lngLatTuple(37.41, 127.12)).toEqual([127.12, 37.41])
    expect(lngLatTuple(Number.NaN, 127.12)).toBeUndefined()
  })
})
