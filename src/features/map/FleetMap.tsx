import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from 'react'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { PositionSample, ServiceArea, Vehicle, VehicleId } from '../../domain/fleet'
import type { FleetTransportStatus } from '../../store/fleetStore'
import { createFleetMapView, type FleetMapView } from './createFleetMapView'
import { resolveMapStyleConfig, type BasemapState } from './mapStyle'
import { buildTrailFeatureCollection, buildVehicleFeatureCollection } from './vehicleLayers'
import styles from './FleetMap.module.css'

export interface FleetMapHandle {
  fitToFleet(): void
  focusSelectedVehicle(): void
}

export interface FleetMapProps {
  readonly vehicles: readonly Vehicle[]
  readonly selectedVehicleId: VehicleId | null
  readonly trail: readonly PositionSample[]
  readonly serviceArea: ServiceArea
  readonly transportStatus: FleetTransportStatus
  readonly onSelectVehicle: (vehicleId: VehicleId | null) => void
  readonly createView?: typeof createFleetMapView
}

export const FleetMap = forwardRef<FleetMapHandle, FleetMapProps>(function FleetMap(
  {
    vehicles,
    selectedVehicleId,
    trail,
    serviceArea,
    transportStatus,
    onSelectVehicle,
    createView = createFleetMapView,
  },
  ref,
) {
  const headingId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<FleetMapView | undefined>(undefined)
  const selectRef = useRef(onSelectVehicle)
  const [mapReady, setMapReady] = useState(false)
  const [basemapState, setBasemapState] = useState<BasemapState>('loading')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  selectRef.current = onSelectVehicle

  const vehicleLayer = buildVehicleFeatureCollection(vehicles, selectedVehicleId)
  const trailLayer = buildTrailFeatureCollection(trail, selectedVehicleId)

  useImperativeHandle(
    ref,
    () => ({
      fitToFleet() {
        viewRef.current?.fitToFleet()
      },
      focusSelectedVehicle() {
        viewRef.current?.focusSelectedVehicle()
      },
    }),
    [],
  )

  const serviceAreaRef = useRef(serviceArea)
  serviceAreaRef.current = serviceArea

  useEffect(() => {
    const container = containerRef.current
    if (!container) {
      return undefined
    }

    const styleConfig = resolveMapStyleConfig(import.meta.env)
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const view = createView({
      container,
      style: styleConfig.style,
      fallbackStyle: styleConfig.fallbackStyle,
      serviceArea: serviceAreaRef.current,
      prefersReducedMotion,
      onSelectVehicle: (vehicleId) => selectRef.current(vehicleId),
      onReady: () => setMapReady(true),
      onBasemapStateChange: setBasemapState,
      onErrorMessage: setErrorMessage,
    })
    viewRef.current = view
    const diagnostics: FleetMapDiagnostics = {
      getRenderedVehiclePoint: (vehicleId) =>
        view.getRenderedVehiclePoint(vehicleId as VehicleId),
      isCameraMoving: () => view.isCameraMoving(),
    }
    if (import.meta.env.DEV) {
      window.__fleetMapDiagnostics = diagnostics
    }

    return () => {
      if (window.__fleetMapDiagnostics === diagnostics) {
        delete window.__fleetMapDiagnostics
      }
      view.destroy()
      viewRef.current = undefined
      setMapReady(false)
    }
  }, [createView])

  useEffect(() => {
    viewRef.current?.setVehicles(vehicles, selectedVehicleId)
  }, [vehicles, selectedVehicleId])

  useEffect(() => {
    viewRef.current?.setTrail(trail, selectedVehicleId)
  }, [trail, selectedVehicleId])

  const isLoading = !mapReady || transportStatus === 'connecting'
  const isEmpty = mapReady && vehicles.length === 0
  const hasInvalidCoordinates = vehicleLayer.skippedVehicleIds.length > 0
  const transportMessage =
    transportStatus === 'paused'
      ? '실시간 갱신이 일시 중지되었습니다. 마지막 수신 위치를 표시합니다.'
      : transportStatus === 'error'
        ? '실시간 연결 오류로 마지막 수신 위치를 표시합니다.'
        : null

  return (
    <section aria-labelledby={headingId} className={styles.mapSection}>
      <div className={styles.mapHeader}>
        <h2 id={headingId}>실시간 지도</h2>
        <p className={styles.mapMeta}>
          {serviceArea.name} · 표시 {vehicleLayer.collection.features.length}대
          {hasInvalidCoordinates ? ` · 좌표 제외 ${vehicleLayer.skippedVehicleIds.length}대` : ''}
        </p>
      </div>
      <div className={styles.mapFrame}>
        <div
          aria-label="차량 위치 지도"
          className={styles.mapCanvas}
          data-basemap-state={basemapState}
          data-map-ready={String(mapReady)}
          data-testid="fleet-map"
          data-trail-length={String(trailLayer.pointCount)}
          data-vehicle-count={String(vehicleLayer.collection.features.length)}
          ref={containerRef}
          role="region"
        />
        {isLoading ? (
          <p className={styles.overlay} data-testid="map-loading">
            지도를 불러오는 중입니다.
          </p>
        ) : null}
        {isEmpty ? (
          <p className={styles.overlay} data-testid="map-empty">
            표시할 차량이 없습니다.
          </p>
        ) : null}
        {errorMessage ? (
          <p className={styles.banner} data-testid="map-error" role="status">
            {errorMessage}
          </p>
        ) : null}
        {transportMessage ? (
          <p className={styles.transportBanner} data-testid="map-transport-state" role="status">
            {transportMessage}
          </p>
        ) : null}
      </div>
    </section>
  )
})
