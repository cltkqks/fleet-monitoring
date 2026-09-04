export function isValidWgs84Coordinate(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  )
}

export function lngLatTuple(
  latitude: number,
  longitude: number,
): readonly [number, number] | undefined {
  if (!isValidWgs84Coordinate(latitude, longitude)) {
    return undefined
  }

  return [longitude, latitude]
}
