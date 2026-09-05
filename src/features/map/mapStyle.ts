import type { GeoJSONSourceSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl'
import {
  CARTO_RASTER_TILE_URL,
  DEFAULT_MAP_STYLE_URL,
  MAP_GLYPHS_URL,
  HEADING_ICON_ID,
  HEADING_LAYER_ID,
  TRAIL_LAYER_ID,
  TRAIL_SOURCE_ID,
  VEHICLE_LAYER_ID,
  VEHICLE_SOURCE_ID,
} from './constants'

export type BasemapState = 'loading' | 'live' | 'degraded' | 'fallback' | 'error'

export interface MapStyleConfig {
  readonly style: string | StyleSpecification
  readonly fallbackStyle: StyleSpecification
  readonly attribution: string
}

export interface FeatureCollection<T = unknown> {
  readonly type: 'FeatureCollection'
  readonly features: readonly T[]
}

const OSM_CARTO_ATTRIBUTION = '© OpenStreetMap contributors © CARTO'

export const EMPTY_FEATURE_COLLECTION: FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
}

export function createFallbackStyle(): StyleSpecification {
  return {
    version: 8,
    name: 'fleet-fallback',
    glyphs: MAP_GLYPHS_URL,
    sources: {},
    layers: [
      {
        id: 'fallback-background',
        type: 'background',
        paint: {
          'background-color': '#d5e0e6',
        },
      },
    ],
  }
}

export function createRasterStyle(
  tileUrl: string,
  attribution = OSM_CARTO_ATTRIBUTION,
): StyleSpecification {
  return {
    version: 8,
    name: 'fleet-raster',
    glyphs: MAP_GLYPHS_URL,
    sources: {
      'fleet-basemap': {
        type: 'raster',
        tiles: [tileUrl],
        tileSize: 256,
        attribution,
      },
    },
    layers: [
      {
        id: 'fleet-basemap',
        type: 'raster',
        source: 'fleet-basemap',
      },
    ],
  }
}

export function resolveMapStyleConfig(
  env: {
    readonly VITE_MAP_STYLE_URL?: string
    readonly VITE_MAP_TILE_URL?: string
  } = {},
): MapStyleConfig {
  const styleUrl = env.VITE_MAP_STYLE_URL?.trim()
  const tileUrl = env.VITE_MAP_TILE_URL?.trim()

  if (styleUrl) {
    return {
      style: styleUrl,
      fallbackStyle: createFallbackStyle(),
      attribution: OSM_CARTO_ATTRIBUTION,
    }
  }

  if (tileUrl) {
    return {
      style: createRasterStyle(tileUrl),
      fallbackStyle: createFallbackStyle(),
      attribution: OSM_CARTO_ATTRIBUTION,
    }
  }

  return {
    style: DEFAULT_MAP_STYLE_URL,
    fallbackStyle: createRasterStyle(CARTO_RASTER_TILE_URL),
    attribution: OSM_CARTO_ATTRIBUTION,
  }
}

export function createVehicleSourceSpec(
  data: FeatureCollection = EMPTY_FEATURE_COLLECTION,
): GeoJSONSourceSpecification {
  return {
    type: 'geojson',
    data: data as GeoJSONSourceSpecification['data'],
    promoteId: 'id',
  }
}

export function createTrailSourceSpec(
  data: FeatureCollection = EMPTY_FEATURE_COLLECTION,
): GeoJSONSourceSpecification {
  return {
    type: 'geojson',
    data: data as GeoJSONSourceSpecification['data'],
  }
}

export function createTrailLayerSpec(): LayerSpecification {
  return {
    id: TRAIL_LAYER_ID,
    type: 'line',
    source: TRAIL_SOURCE_ID,
    layout: {
      'line-cap': 'round',
      'line-join': 'round',
    },
    paint: {
      'line-color': '#0b4f78',
      'line-width': 4.5,
      'line-opacity': 0.95,
    },
  }
}

export function createVehicleLayerSpec(): LayerSpecification {
  return {
    id: VEHICLE_LAYER_ID,
    type: 'symbol',
    source: VEHICLE_SOURCE_ID,
    layout: {
      'icon-image': ['get', 'iconId'],
      'icon-size': 0.9,
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
  }
}

export function createHeadingLayerSpec(): LayerSpecification {
  return {
    id: HEADING_LAYER_ID,
    type: 'symbol',
    source: VEHICLE_SOURCE_ID,
    layout: {
      'icon-image': HEADING_ICON_ID,
      'icon-size': 1,
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-rotate': ['get', 'headingDegrees'],
      'icon-rotation-alignment': 'map',
      'icon-pitch-alignment': 'map',
    },
  }
}

export function isStyleOrTileError(message: string): boolean {
  const normalized = message.toLowerCase()
  return (
    normalized.includes('style') ||
    normalized.includes('tile') ||
    normalized.includes('source') ||
    normalized.includes('failed to fetch') ||
    normalized.includes('network') ||
    normalized.includes('ajax')
  )
}
