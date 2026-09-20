import { useEffect, useMemo, useRef, useState } from 'react'
import { Segmented } from 'antd'
import type {
  DemoScenarioTrigger,
  SendVehicleCommandInput,
} from '../../domain/commands'
import type { PositionSample, ServiceArea, Vehicle, VehicleCommand, VehicleId } from '../../domain/fleet'
import type { FleetTransportStatus } from '../../store/fleetStore'
import type { FleetSummary } from '../../store/selectors'
import { MockDemoControls } from '../demo/MockDemoControls'
import { FleetMap, type FleetMapHandle } from '../map/FleetMap'
import { StatusLegend } from '../map/StatusLegend'
import type { createFleetMapView } from '../map/createFleetMapView'
import { FleetSummaryBar } from '../vehicles/FleetSummaryBar'
import { VehicleDetailPanel } from '../vehicles/VehicleDetailPanel'
import { VehicleFilters } from '../vehicles/VehicleFilters'
import { VehicleList } from '../vehicles/VehicleList'
import {
  DEFAULT_VEHICLE_QUERY,
  filterVehicles,
  isSelectedVehicleHidden,
  pickDefaultVehicleId,
  sortVehiclesById,
  vehiclesForMap,
  type VehicleQuery,
} from '../vehicles/vehicleQuery'
import styles from './FleetMonitor.module.css'

export interface FleetMonitorProps {
  readonly vehicles: readonly Vehicle[]
  readonly summary: FleetSummary
  readonly selectedVehicle?: Vehicle
  readonly selectedVehicleId: VehicleId | null
  readonly trail: readonly PositionSample[]
  readonly serviceArea: ServiceArea
  readonly transportStatus: FleetTransportStatus
  readonly commands?: readonly VehicleCommand[]
  readonly onSelectVehicle: (vehicleId: VehicleId | null) => void
  readonly onSendCommand?: (input: SendVehicleCommandInput) => void
  readonly onTriggerScenario?: (trigger: DemoScenarioTrigger) => void
  readonly createView?: typeof createFleetMapView
}

export function FleetMonitor({
  vehicles,
  summary,
  selectedVehicle,
  selectedVehicleId,
  trail,
  serviceArea,
  transportStatus,
  commands = [],
  onSelectVehicle,
  onSendCommand,
  onTriggerScenario,
  createView,
}: FleetMonitorProps) {
  const mapRef = useRef<FleetMapHandle>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const tableRef = useRef<HTMLTableElement>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  const revealSelectedRef = useRef(false)
  const defaultSelectionSeededRef = useRef(false)
  const [query, setQuery] = useState<VehicleQuery>(DEFAULT_VEHICLE_QUERY)
  const [mobileView, setMobileView] = useState<'map' | 'vehicles'>('map')

  const orderedVehicles = useMemo(() => sortVehiclesById(vehicles), [vehicles])
  const visibleVehicles = useMemo(
    () => filterVehicles(orderedVehicles, query),
    [orderedVehicles, query],
  )
  const selectedHidden = isSelectedVehicleHidden(visibleVehicles, selectedVehicleId)
  const mapVehicles = useMemo(
    () => vehiclesForMap(visibleVehicles, selectedVehicle, selectedHidden),
    [visibleVehicles, selectedVehicle, selectedHidden],
  )
  const demoTarget = orderedVehicles.find((vehicle) => vehicle.id === 'vehicle-01') ?? orderedVehicles[0]

  useEffect(() => {
    if (!revealSelectedRef.current || mobileView !== 'vehicles') {
      return
    }
    revealSelectedRef.current = false
    requestAnimationFrame(() => {
      const detail = detailRef.current
      const scrollContainer = detail?.closest('main')
      if (!detail || !scrollContainer) {
        return
      }
      const top = detail.getBoundingClientRect().top - scrollContainer.getBoundingClientRect().top
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      scrollContainer.scrollTo({
        top: scrollContainer.scrollTop + top - 8,
        behavior: reducedMotion ? 'instant' : 'smooth',
      })
    })
  }, [mobileView, selectedVehicleId])

  useEffect(() => {
    if (defaultSelectionSeededRef.current || selectedVehicleId !== null || orderedVehicles.length === 0) {
      return
    }
    const defaultId = pickDefaultVehicleId(orderedVehicles)
    if (!defaultId) {
      return
    }
    defaultSelectionSeededRef.current = true
    onSelectVehicle(defaultId)
  }, [orderedVehicles, onSelectVehicle, selectedVehicleId])

  const resetQuery = () => {
    setQuery(DEFAULT_VEHICLE_QUERY)
    searchInputRef.current?.focus()
  }

  const clearSelection = () => {
    onSelectVehicle(null)
    tableRef.current?.focus()
  }

  const selectAndReveal = (vehicleId: VehicleId | null) => {
    onSelectVehicle(vehicleId)
    if (vehicleId && window.matchMedia('(max-width: 48rem)').matches) {
      revealSelectedRef.current = true
      setMobileView('vehicles')
    }
  }

  return (
    <div className={styles.workspace} data-fleet-workspace="true" data-mobile-view={mobileView}>
      <div className={styles.overview} data-fleet-overview="true">
        <FleetSummaryBar
          healthFilter={query.health}
          onHealthFilterChange={(health) => setQuery((current) => ({ ...current, health }))}
          summary={summary}
          transportStatus={transportStatus}
        />
        {onTriggerScenario ? (
          <MockDemoControls
            onSelectTarget={(vehicle) => selectAndReveal(vehicle.id)}
            onTriggerScenario={onTriggerScenario}
            target={demoTarget}
            transportStatus={transportStatus}
          />
        ) : null}
      </div>
      <div className={styles.mobileViewPicker}>
        <Segmented
          aria-label="Fleet view"
          block
          onChange={(value) => setMobileView(value as 'map' | 'vehicles')}
          options={[{ label: 'Map', value: 'map' }, { label: 'Vehicles', value: 'vehicles' }]}
          value={mobileView}
        />
      </div>
      <div className={styles.mapColumn}>
        <FleetMap
          createView={createView}
          fleetTotal={orderedVehicles.length}
          onSelectVehicle={selectAndReveal}
          ref={mapRef}
          selectedRetainedOutsideFilter={selectedHidden}
          selectedVehicleId={selectedVehicleId}
          serviceArea={serviceArea}
          trail={trail}
          transportStatus={transportStatus}
          vehicles={mapVehicles}
        />
        <div className={styles.toolbar}>
          <StatusLegend />
          <div className={styles.controls}>
            <button onClick={() => mapRef.current?.fitToFleet()} type="button">
              Fit to fleet
            </button>
            <button
              disabled={!selectedVehicle}
              onClick={() => mapRef.current?.focusSelectedVehicle()}
              type="button"
            >
              View selected vehicle
            </button>
          </div>
        </div>
      </div>
      <aside className={styles.dashboard} data-fleet-dashboard="true">
        <VehicleFilters
          onQueryChange={setQuery}
          query={query}
          searchInputRef={searchInputRef}
          totalCount={orderedVehicles.length}
          visibleCount={visibleVehicles.length}
        />
        <VehicleList
          onRevealSelected={resetQuery}
          onSelectVehicle={selectAndReveal}
          selectedHidden={selectedHidden}
          selectedLabel={selectedVehicle?.displayName}
          selectedVehicleId={selectedVehicleId}
          tableRef={tableRef}
          transportStatus={transportStatus}
          vehicles={visibleVehicles}
        />
        <div className={styles.detailSlot} ref={detailRef}>
          <VehicleDetailPanel
            commands={commands}
            onClearSelection={clearSelection}
            onSendCommand={onSendCommand}
            transportStatus={transportStatus}
            vehicle={selectedVehicle}
          />
        </div>
      </aside>
    </div>
  )
}
