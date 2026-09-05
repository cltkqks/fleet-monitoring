import {
  CARTO_RASTER_TILE_URL,
  DEFAULT_MAP_STYLE_URL,
  HEADING_ICON_ID,
  HEADING_LAYER_ID,
  TRAIL_LAYER_ID,
  VEHICLE_LAYER_ID,
} from './constants'
import {
  createFallbackStyle,
  createHeadingLayerSpec,
  createTrailLayerSpec,
  createVehicleLayerSpec,
  isStyleOrTileError,
  resolveMapStyleConfig,
} from './mapStyle'

describe('map style and layer specs', () => {
  it('prefers a keyless default style and keeps a raster fallback', () => {
    const config = resolveMapStyleConfig({})
    expect(config.style).toBe(DEFAULT_MAP_STYLE_URL)
    expect(config.fallbackStyle.sources['fleet-basemap']).toMatchObject({
      type: 'raster',
      tiles: [CARTO_RASTER_TILE_URL],
    })
    expect(config.attribution).toContain('OpenStreetMap')
  })

  it('honors optional style and tile environment overrides without requiring a key', () => {
    expect(resolveMapStyleConfig({ VITE_MAP_STYLE_URL: 'https://example.test/style.json' }).style).toBe(
      'https://example.test/style.json',
    )
    const tiled = resolveMapStyleConfig({ VITE_MAP_TILE_URL: 'https://tiles.example/{z}/{x}/{y}.png' })
    expect(tiled.style).toMatchObject({
      sources: {
        'fleet-basemap': { tiles: ['https://tiles.example/{z}/{x}/{y}.png'] },
      },
    })
  })

  it('keeps vehicle and trail layers on stable ids', () => {
    expect(createVehicleLayerSpec().id).toBe(VEHICLE_LAYER_ID)
    expect(createHeadingLayerSpec().id).toBe(HEADING_LAYER_ID)
    expect(createTrailLayerSpec().id).toBe(TRAIL_LAYER_ID)
    expect(createFallbackStyle().layers[0]?.type).toBe('background')
  })

  it('keeps health glyphs axis-aligned and rotates only the heading chevron', () => {
    expect(createVehicleLayerSpec().layout).not.toHaveProperty('icon-rotate')
    expect(createHeadingLayerSpec().layout).toMatchObject({
      'icon-image': HEADING_ICON_ID,
      'icon-rotate': ['get', 'headingDegrees'],
    })
  })

  it('classifies style and tile network failures', () => {
    expect(isStyleOrTileError('Failed to fetch style')).toBe(true)
    expect(isStyleOrTileError('AJAXError: tile')).toBe(true)
    expect(isStyleOrTileError('WebGL context lost')).toBe(false)
  })
})
