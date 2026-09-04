import type { PositionSample, Vehicle, VehicleId } from '../../domain/fleet'
import { lngLatTuple } from './coordinates'
import { type FeatureCollection } from './mapStyle'
import { statusIconIdFor } from './statusPresentation'

export interface VehicleFeatureProperties {
  readonly id: VehicleId
  readonly displayName: string
  readonly health: Vehicle['health']
  readonly headingDegrees: number
  readonly iconId: string
  readonly statusLabel: string
  readonly accessibleLabel: string
  readonly selected: boolean
}

export interface PointFeature {
  readonly type: 'Feature'
  readonly id: VehicleId
  readonly geometry: {
    readonly type: 'Point'
    readonly coordinates: [number, number]
  }
  readonly properties: VehicleFeatureProperties
}

export interface LineFeature {
  readonly type: 'Feature'
  readonly id: string
  readonly properties: { readonly vehicleId: VehicleId }
  readonly geometry: {
    readonly type: 'LineString'
    readonly coordinates: [number, number][]
  }
}

export interface VehicleLayerResult {
  readonly collection: FeatureCollection<PointFeature>
  readonly skippedVehicleIds: readonly VehicleId[]
}

export interface TrailLayerResult {
  readonly collection: FeatureCollection<LineFeature>
  readonly pointCount: number
}

export function buildVehicleFeatureCollection(
  vehicles: readonly Vehicle[],
  selectedVehicleId: VehicleId | null,
): VehicleLayerResult {
  const skippedVehicleIds: VehicleId[] = []
  const features: PointFeature[] = []

  for (const vehicle of vehicles) {
    const coordinates = lngLatTuple(vehicle.position.latitude, vehicle.position.longitude)
    if (!coordinates) {
      skippedVehicleIds.push(vehicle.id)
      continue
    }

    const selected = vehicle.id === selectedVehicleId
    features.push({
      type: 'Feature',
      id: vehicle.id,
      geometry: {
        type: 'Point',
        coordinates: [coordinates[0], coordinates[1]],
      },
      properties: {
        id: vehicle.id,
        displayName: vehicle.displayName,
        health: vehicle.health,
        headingDegrees: Number.isFinite(vehicle.position.headingDegrees)
          ? vehicle.position.headingDegrees
          : 0,
        iconId: statusIconIdFor(vehicle.health, selected),
        statusLabel: vehicle.health,
        accessibleLabel: `${vehicle.displayName} ${vehicle.id}`,
        selected,
      },
    })
  }

  return {
    collection: {
      type: 'FeatureCollection',
      features,
    },
    skippedVehicleIds,
  }
}

export function buildTrailFeatureCollection(
  trail: readonly PositionSample[],
  vehicleId: VehicleId | null,
): TrailLayerResult {
  if (!vehicleId) {
    return { collection: { type: 'FeatureCollection', features: [] }, pointCount: 0 }
  }

  const coordinates: [number, number][] = []
  for (const sample of trail) {
    const point = lngLatTuple(sample.latitude, sample.longitude)
    if (!point) {
      continue
    }
    coordinates.push([point[0], point[1]])
  }

  if (coordinates.length < 2) {
    return { collection: { type: 'FeatureCollection', features: [] }, pointCount: coordinates.length }
  }

  return {
    collection: {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: `${vehicleId}-trail`,
          properties: { vehicleId },
          geometry: {
            type: 'LineString',
            coordinates,
          },
        },
      ],
    },
    pointCount: coordinates.length,
  }
}
