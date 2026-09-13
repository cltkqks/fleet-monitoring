import {
  LngLatBounds,
  Map as MapLibreMap,
  NavigationControl,
  Popup,
  type GeoJSONSource,
  type GeoJSONSourceSpecification,
  type MapGeoJSONFeature,
  type MapLayerMouseEvent,
  type StyleSpecification,
} from 'maplibre-gl'
import type { ServiceArea, Vehicle, VehicleId } from '../../domain/fleet'
import {
  HEADING_LAYER_ID,
  TRAIL_LAYER_ID,
  TRAIL_SOURCE_ID,
  VEHICLE_LAYER_ID,
  VEHICLE_POINTER_LAYER_IDS,
  VEHICLE_SOURCE_ID,
} from './constants'
import {
  createHeadingLayerSpec,
  createTrailLayerSpec,
  createTrailSourceSpec,
  createVehicleLayerSpec,
  createVehicleSourceSpec,
  EMPTY_FEATURE_COLLECTION,
  isStyleOrTileError,
  type BasemapState,
  type FeatureCollection,
} from './mapStyle'
import { createAllMapIconBitmaps } from './statusIcons'
import { buildVehiclePreview } from '../../presentation/statusCatalog'
import {
  buildTrailFeatureCollection,
  buildVehicleFeatureCollection,
  type LineFeature,
  type PointFeature,
} from './vehicleLayers'

export interface FleetMapView {
  setVehicles(vehicles: readonly Vehicle[], selectedVehicleId: VehicleId | null): void
  setTrail(trail: readonly Vehicle['position'][], selectedVehicleId: VehicleId | null): void
  fitToFleet(): void
  focusSelectedVehicle(): void
  getRenderedVehiclePoint(vehicleId: VehicleId): { x: number; y: number } | null
  isCameraMoving(): boolean
  destroy(): void
}

export interface FleetMapViewOptions {
  readonly container: HTMLElement
  readonly style: string | StyleSpecification
  readonly fallbackStyle: StyleSpecification
  readonly serviceArea: ServiceArea
  readonly prefersReducedMotion: boolean
  readonly onSelectVehicle: (vehicleId: VehicleId | null) => void
  readonly onReady: () => void
  readonly onBasemapStateChange: (state: BasemapState) => void
  readonly onErrorMessage: (message: string | null) => void
}

function asGeoJsonData(
  collection: FeatureCollection,
): NonNullable<GeoJSONSourceSpecification['data']> {
  return collection as NonNullable<GeoJSONSourceSpecification['data']>
}

function hasSetData(source: unknown): source is Pick<GeoJSONSource, 'setData'> {
  return (
    typeof source === 'object' &&
    source !== null &&
    'setData' in source &&
    typeof source.setData === 'function'
  )
}

function readVehicleId(feature: MapGeoJSONFeature | undefined): VehicleId | undefined {
  const raw = feature?.properties?.id ?? feature?.id
  return typeof raw === 'string' && raw.startsWith('vehicle-') ? (raw as VehicleId) : undefined
}

export function createFleetMapView(options: FleetMapViewOptions): FleetMapView {
  const {
    container,
    style,
    fallbackStyle,
    serviceArea,
    prefersReducedMotion,
    onSelectVehicle,
    onReady,
    onBasemapStateChange,
    onErrorMessage,
  } = options

  let map: MapLibreMap | undefined
  let popup: Popup | undefined
  let destroyed = false
  let layersReady = false
  let styleReady = false
  let hasFittedInitialView = false
  let fallbackApplied = false
  let pendingVehicles: readonly Vehicle[] = []
  let pendingSelectedId: VehicleId | null = null
  let pendingTrail: FeatureCollection<LineFeature> | FeatureCollection = EMPTY_FEATURE_COLLECTION
  let pendingVehicleCollection: FeatureCollection<PointFeature> | FeatureCollection =
    EMPTY_FEATURE_COLLECTION
  const animationDuration = prefersReducedMotion ? 0 : 650
  let resizeObserver: ResizeObserver | undefined

  const getVehicleSource = () => {
    const source = map?.getSource(VEHICLE_SOURCE_ID)
    return hasSetData(source) ? source : undefined
  }

  const getTrailSource = () => {
    const source = map?.getSource(TRAIL_SOURCE_ID)
    return hasSetData(source) ? source : undefined
  }

  const ensureImages = () => {
    if (!map) {
      return
    }
    for (const icon of createAllMapIconBitmaps()) {
      if (!map.hasImage(icon.id)) {
        map.addImage(
          icon.id,
          { width: icon.width, height: icon.height, data: icon.data },
          { pixelRatio: 2 },
        )
      }
    }
  }

  const ensureLayers = () => {
    if (!map) {
      return
    }

    if (!map.getSource(TRAIL_SOURCE_ID)) {
      map.addSource(TRAIL_SOURCE_ID, createTrailSourceSpec(pendingTrail))
    }
    if (!map.getLayer(TRAIL_LAYER_ID)) {
      map.addLayer(createTrailLayerSpec())
    }
    if (!map.getSource(VEHICLE_SOURCE_ID)) {
      map.addSource(VEHICLE_SOURCE_ID, createVehicleSourceSpec(pendingVehicleCollection))
    }
    if (!map.getLayer(VEHICLE_LAYER_ID)) {
      map.addLayer(createVehicleLayerSpec())
    }
    if (!map.getLayer(HEADING_LAYER_ID)) {
      map.addLayer(createHeadingLayerSpec())
    }

    layersReady = true
  }

  const flushSources = () => {
    if (!layersReady) {
      return
    }
    getVehicleSource()?.setData(asGeoJsonData(pendingVehicleCollection))
    getTrailSource()?.setData(asGeoJsonData(pendingTrail))
  }

  const syncPopup = (vehicles: readonly Vehicle[], selectedVehicleId: VehicleId | null) => {
    if (!map || !popup) {
      return
    }

    const selected = selectedVehicleId
      ? vehicles.find((vehicle) => vehicle.id === selectedVehicleId)
      : undefined
    if (!selected) {
      popup.remove()
      return
    }

    const preview = buildVehiclePreview(selected)
    const content = document.createElement('div')
    content.className = 'fleet-map-popup'
    const title = document.createElement('p')
    const strong = document.createElement('strong')
    strong.textContent = preview.displayName
    title.append(strong)
    content.append(
      title,
      ...[
        preview.id,
        `${preview.healthLabel} · ${preview.motionLabel}`,
        `Speed ${preview.speedLabel}`,
        `Last update ${preview.lastUpdatedLabel}`,
      ].map((line) => {
        const paragraph = document.createElement('p')
        paragraph.textContent = line
        return paragraph
      }),
    )
    popup.setLngLat([selected.position.longitude, selected.position.latitude]).setDOMContent(content)
    if (!popup.isOpen()) {
      popup.addTo(map)
    }
  }

  const fitToCoordinates = (vehicles: readonly Vehicle[]) => {
    if (!map) {
      return
    }

    const bounds = new LngLatBounds()
    let hasPoint = false
    for (const vehicle of vehicles) {
      const { latitude, longitude } = vehicle.position
      if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
        bounds.extend([longitude, latitude])
        hasPoint = true
      }
    }

    if (!hasPoint) {
      bounds.extend([serviceArea.bounds.west, serviceArea.bounds.south])
      bounds.extend([serviceArea.bounds.east, serviceArea.bounds.north])
    }

    if (bounds.isEmpty()) {
      return
    }

    map.fitBounds(bounds, {
      padding: 56,
      maxZoom: 14.5,
      duration: animationDuration,
    })
  }

  const fitInitialFleetIfReady = () => {
    if (!styleReady || hasFittedInitialView || pendingVehicles.length === 0) {
      return
    }

    hasFittedInitialView = true
    fitToCoordinates(pendingVehicles)
  }

  const getRenderedVehiclePoint = (vehicleId: VehicleId) => {
    if (!map || !layersReady) {
      return null
    }

    const vehicle = pendingVehicles.find((candidate) => candidate.id === vehicleId)
    if (!vehicle) {
      return null
    }

    const { latitude, longitude } = vehicle.position
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return null
    }

    const point = map.project([longitude, latitude])
    const rendered = map
      .queryRenderedFeatures(point, { layers: [...VEHICLE_POINTER_LAYER_IDS] })
      .some((feature) => readVehicleId(feature) === vehicleId)

    return rendered ? { x: point.x, y: point.y } : null
  }

  const handleError = (event: { error?: { message?: string }; sourceId?: string }) => {
    if (destroyed) {
      return
    }

    const message = event.error?.message ?? 'The map could not be loaded.'
    if (!isStyleOrTileError(message) && !event.sourceId) {
      onBasemapStateChange('error')
      onErrorMessage(message)
      return
    }

    if (!fallbackApplied) {
      fallbackApplied = true
      styleReady = false
      onBasemapStateChange('fallback')
      onErrorMessage('The basemap could not be loaded. Vehicle positions are still shown.')
      map?.setStyle(fallbackStyle, { diff: false })
      return
    }

    if (event.sourceId) {
      onBasemapStateChange('degraded')
      onErrorMessage('Some map tiles could not be loaded. Vehicle positions are still shown.')
      return
    }

    onBasemapStateChange('error')
    onErrorMessage(message)
  }

  try {
    map = new MapLibreMap({
      container,
      style,
      attributionControl: {
        compact: true,
        customAttribution: 'Haedam test district · Mock fleet',
      },
      canvasContextAttributes: {
        antialias: true,
        failIfMajorPerformanceCaveat: false,
      },
      fadeDuration: prefersReducedMotion ? 0 : 300,
    })
    popup = new Popup({
      closeButton: true,
      closeOnClick: false,
      focusAfterOpen: false,
      maxWidth: '18rem',
    })
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    resizeObserver = new ResizeObserver(() => {
      if (!destroyed) {
        map?.resize()
      }
    })
    resizeObserver.observe(container)
  } catch (error) {
    resizeObserver?.disconnect()
    resizeObserver = undefined
    onBasemapStateChange('error')
    onErrorMessage(error instanceof Error ? error.message : 'The WebGL map could not be initialized.')
    onReady()
    return {
      setVehicles() {},
      setTrail() {},
      fitToFleet() {},
      focusSelectedVehicle() {},
      getRenderedVehiclePoint() {
        return null
      },
      isCameraMoving() {
        return false
      },
      destroy() {
        destroyed = true
      },
    }
  }

  map.on('error', handleError)
  for (const layerId of VEHICLE_POINTER_LAYER_IDS) {
    map.on('mouseenter', layerId, () => {
      map?.getCanvas().style.setProperty('cursor', 'pointer')
    })
    map.on('mouseleave', layerId, () => {
      map?.getCanvas().style.setProperty('cursor', '')
    })
    map.on('click', layerId, (event: MapLayerMouseEvent) => {
      const vehicleId = readVehicleId(event.features?.[0])
      if (vehicleId) {
        onSelectVehicle(vehicleId)
      }
    })
  }
  popup.on('close', () => {
    if (!destroyed && pendingSelectedId !== null) {
      onSelectVehicle(null)
    }
  })

  const setupStyle = () => {
    if (destroyed || !map) {
      return
    }
    styleReady = true
    layersReady = false
    ensureImages()
    ensureLayers()
    flushSources()
    map.resize()
    fitInitialFleetIfReady()
    if (!fallbackApplied) {
      onBasemapStateChange('live')
      onErrorMessage(null)
    }
    onReady()
  }

  map.on('load', setupStyle)
  map.on('style.load', () => {
    if (destroyed) {
      return
    }
    styleReady = true
    layersReady = false
    ensureImages()
    ensureLayers()
    flushSources()
    map?.resize()
    fitInitialFleetIfReady()
  })

  return {
    setVehicles(vehicles, selectedVehicleId) {
      if (destroyed) {
        return
      }
      pendingVehicles = vehicles
      pendingSelectedId = selectedVehicleId
      pendingVehicleCollection = buildVehicleFeatureCollection(vehicles, selectedVehicleId).collection
      flushSources()
      syncPopup(vehicles, selectedVehicleId)
      fitInitialFleetIfReady()
    },
    setTrail(trail, selectedVehicleId) {
      if (destroyed) {
        return
      }
      pendingTrail = buildTrailFeatureCollection(trail, selectedVehicleId).collection
      flushSources()
    },
    fitToFleet() {
      if (destroyed) {
        return
      }
      fitToCoordinates(pendingVehicles)
    },
    focusSelectedVehicle() {
      if (destroyed) {
        return
      }
      const selected = pendingSelectedId
        ? pendingVehicles.find((vehicle) => vehicle.id === pendingSelectedId)
        : undefined
      if (!selected || !map) {
        return
      }
      map.easeTo({
        center: [selected.position.longitude, selected.position.latitude],
        zoom: Math.max(map.getZoom(), 14),
        duration: animationDuration,
      })
    },
    getRenderedVehiclePoint,
    isCameraMoving() {
      return map?.isMoving() ?? false
    },
    destroy() {
      destroyed = true
      resizeObserver?.disconnect()
      resizeObserver = undefined
      popup?.remove()
      popup = undefined
      map?.remove()
      map = undefined
    },
  }
}
