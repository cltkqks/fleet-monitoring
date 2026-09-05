import { useMemo, useRef, useState } from 'react'
import type { PositionSample, ServiceArea, Vehicle, VehicleCommand, VehicleId } from '../../domain/fleet'
import type { DemoScenarioTrigger, SendVehicleCommandInput } from '../../repositories/FleetRepository'
import type { FleetTransportStatus } from '../../store/fleetStore'
import type { FleetSummary } from '../../store/selectors'
import { MockDemoControls } from '../demo/MockDemoControls'
import { FleetSummaryBar } from '../vehicles/FleetSummaryBar'
import { VehicleDetailPanel } from '../vehicles/VehicleDetailPanel'
import { VehicleFilters } from '../vehicles/VehicleFilters'
import { VehicleList } from '../vehicles/VehicleList'
import {
  DEFAULT_VEHICLE_QUERY,
  filterVehicles,
  isSelectedVehicleHidden,
  sortVehiclesById,
  type VehicleQuery,
} from '../vehicles/vehicleQuery'
import { FleetMap, type FleetMapHandle } from './FleetMap'
import { StatusLegend } from './StatusLegend'
import type { createFleetMapView } from './createFleetMapView'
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
  readonly onPauseSimulation?: () => void
  readonly onResumeSimulation?: () => void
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
  onPauseSimulation,
  onResumeSimulation,
  createView,
}: FleetMonitorProps) {
  const mapRef = useRef<FleetMapHandle>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const tableRef = useRef<HTMLTableElement>(null)
  const [query, setQuery] = useState<VehicleQuery>(DEFAULT_VEHICLE_QUERY)

  const orderedVehicles = useMemo(() => sortVehiclesById(vehicles), [vehicles])
  const visibleVehicles = useMemo(
    () => filterVehicles(orderedVehicles, query),
    [orderedVehicles, query],
  )
  const selectedHidden = isSelectedVehicleHidden(visibleVehicles, selectedVehicleId)
  const demoTarget = orderedVehicles.find((vehicle) => vehicle.id === 'vehicle-01') ?? orderedVehicles[0]

  const resetQuery = () => {
    setQuery(DEFAULT_VEHICLE_QUERY)
    searchInputRef.current?.focus()
  }

  const clearSelection = () => {
    onSelectVehicle(null)
    tableRef.current?.focus()
  }

  return (
    <div className={styles.workspace} data-fleet-workspace="true">
      <div className={styles.overview}>
        <FleetSummaryBar
          healthFilter={query.health}
          onHealthFilterChange={(health) => setQuery((current) => ({ ...current, health }))}
          summary={summary}
          transportStatus={transportStatus}
        />
        {onTriggerScenario && onPauseSimulation && onResumeSimulation ? (
          <MockDemoControls
            onPauseSimulation={onPauseSimulation}
            onResumeSimulation={onResumeSimulation}
            onSelectTarget={(vehicle) => onSelectVehicle(vehicle.id)}
            onTriggerScenario={onTriggerScenario}
            target={demoTarget}
            transportStatus={transportStatus}
          />
        ) : null}
      </div>
      <div className={styles.mapColumn}>
        <FleetMap
          createView={createView}
          onSelectVehicle={onSelectVehicle}
          ref={mapRef}
          selectedVehicleId={selectedVehicleId}
          serviceArea={serviceArea}
          trail={trail}
          transportStatus={transportStatus}
          vehicles={orderedVehicles}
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
      <aside className={styles.dashboard}>
        <VehicleFilters
          onQueryChange={setQuery}
          query={query}
          searchInputRef={searchInputRef}
          totalCount={orderedVehicles.length}
          visibleCount={visibleVehicles.length}
        />
        <VehicleList
          onRevealSelected={resetQuery}
          onSelectVehicle={onSelectVehicle}
          selectedHidden={selectedHidden}
          selectedLabel={selectedVehicle?.displayName}
          selectedVehicleId={selectedVehicleId}
          tableRef={tableRef}
          transportStatus={transportStatus}
          vehicles={visibleVehicles}
        />
        <VehicleDetailPanel
          commands={commands}
          onClearSelection={clearSelection}
          onSendCommand={onSendCommand}
          transportStatus={transportStatus}
          vehicle={selectedVehicle}
        />
      </aside>
    </div>
  )
}
