import { memo, useEffect, useRef, type KeyboardEvent, type RefObject } from 'react'
import type { Vehicle, VehicleId } from '../../domain/fleet'
import type { FleetTransportStatus } from '../../store/fleetStore'
import { buildVehiclePreview } from '../../presentation/statusCatalog'
import { VehicleStatusBadge } from './VehicleStatusBadge'
import { isVehicleStale } from './vehicleQuery'
import styles from './VehicleList.module.css'

interface VehicleRowProps {
  readonly vehicle: Vehicle
  readonly selected: boolean
  readonly tabStop: boolean
  readonly onSelect: (vehicleId: VehicleId) => void
}

const VehicleRow = memo(function VehicleRow({
  vehicle,
  selected,
  tabStop,
  onSelect,
}: VehicleRowProps) {
  const preview = buildVehiclePreview(vehicle)
  const stale = isVehicleStale(vehicle)

  return (
    <tr
      aria-selected={selected}
      className={styles.row}
      data-health={vehicle.health}
      data-last-updated={String(vehicle.lastUpdatedAt)}
      data-latitude={String(vehicle.position.latitude)}
      data-longitude={String(vehicle.position.longitude)}
      data-vehicle-id={vehicle.id}
      data-selected={String(selected)}
      data-stale={String(stale)}
      data-testid={`vehicle-row-${vehicle.id}`}
      onClick={() => onSelect(vehicle.id)}
      tabIndex={tabStop ? 0 : -1}
    >
      <th data-label="Vehicle" scope="row">
        <span className={styles.identity}>
          <strong>{vehicle.displayName}</strong>
          <span>{vehicle.id}</span>
        </span>
      </th>
      <td data-label="Status">
        <VehicleStatusBadge health={vehicle.health} />
        <span className={styles.srOnly}>
          {preview.healthLabel}
          {stale ? ', updates stopped' : ''}
        </span>
      </td>
      <td data-label="Speed">{preview.speedLabel}</td>
      <td data-label="Battery">{preview.batteryLabel}</td>
      <td data-label="Last update">
        <time dateTime={new Date(vehicle.lastUpdatedAt).toISOString()}>
          {preview.lastUpdatedLabel}
        </time>
        {stale ? <span className={styles.staleMark}>Updates stopped</span> : null}
      </td>
    </tr>
  )
})

interface VehicleListProps {
  readonly vehicles: readonly Vehicle[]
  readonly selectedVehicleId: VehicleId | null
  readonly selectedHidden: boolean
  readonly selectedLabel?: string
  readonly transportStatus: FleetTransportStatus
  readonly tableRef: RefObject<HTMLTableElement | null>
  readonly onSelectVehicle: (vehicleId: VehicleId | null) => void
  readonly onRevealSelected: () => void
}

export function VehicleList({
  vehicles,
  selectedVehicleId,
  selectedHidden,
  selectedLabel,
  transportStatus,
  tableRef,
  onSelectVehicle,
  onRevealSelected,
}: VehicleListProps) {
  const pendingFocusId = useRef<VehicleId | null>(null)
  const tabStopId = selectedHidden ? vehicles[0]?.id : (selectedVehicleId ?? vehicles[0]?.id)

  useEffect(() => {
    const vehicleId = pendingFocusId.current
    if (!vehicleId) {
      return
    }
    pendingFocusId.current = null
    tableRef.current
      ?.querySelector<HTMLElement>(`[data-testid="vehicle-row-${vehicleId}"]`)
      ?.focus()
  }, [selectedVehicleId, tableRef, vehicles])

  const selectFromKeyboard = (vehicleId: VehicleId) => {
    pendingFocusId.current = vehicleId
    onSelectVehicle(vehicleId)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    if (vehicles.length === 0) {
      return
    }

    const currentIndex = vehicles.findIndex((vehicle) => vehicle.id === selectedVehicleId)
    if (event.key === 'Enter' || event.key === ' ') {
      const focusedId = (event.target as HTMLElement)
        .closest<HTMLTableRowElement>('[data-vehicle-id]')
        ?.dataset.vehicleId as VehicleId | undefined
      if (focusedId) {
        event.preventDefault()
        selectFromKeyboard(focusedId)
      }
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault()
      const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % vehicles.length
      const next = vehicles[nextIndex]
      if (next) {
        selectFromKeyboard(next.id)
      }
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault()
      const previousIndex = currentIndex <= 0 ? vehicles.length - 1 : currentIndex - 1
      const previous = vehicles[previousIndex]
      if (previous) {
        selectFromKeyboard(previous.id)
      }
    }
    if (event.key === 'Escape') {
      onSelectVehicle(null)
      tableRef.current?.focus()
    }
    if (event.key === 'Home') {
      event.preventDefault()
      const first = vehicles[0]
      if (first) {
        selectFromKeyboard(first.id)
      }
    }
    if (event.key === 'End') {
      event.preventDefault()
      const last = vehicles[vehicles.length - 1]
      if (last) {
        selectFromKeyboard(last.id)
      }
    }
  }

  if (transportStatus === 'connecting' && vehicles.length === 0) {
    return (
      <p className={styles.empty} data-testid="vehicle-list-loading">
        Loading the vehicle list.
      </p>
    )
  }

  if (vehicles.length === 0 && !selectedHidden) {
    return (
      <p className={styles.empty} data-testid="vehicle-list-empty">
        {transportStatus === 'error'
          ? 'Live connection failed, so the vehicle list cannot be shown.'
          : 'No vehicles match the search and status filters.'}
      </p>
    )
  }

  return (
    <div className={styles.list}>
      {vehicles.length > 0 && (transportStatus === 'paused' || transportStatus === 'error') ? (
        <p className={styles.dataNotice} data-testid="vehicle-list-transport-state" role="status">
          {transportStatus === 'paused'
            ? 'Live updates paused · showing last received list.'
            : 'Connection error · showing last received list.'}
        </p>
      ) : null}
      {selectedHidden ? (
        <p className={styles.hiddenNotice} data-testid="selected-hidden-notice" role="status">
          Selected {selectedLabel ?? 'vehicle'} is hidden by the current filters. Map selection and
          detail stay in place; the marker remains on the map.{' '}
          <button onClick={onRevealSelected} type="button">
            Reset filters to show it in the list
          </button>
        </p>
      ) : null}
      {vehicles.length === 0 ? null : (
        <div className={styles.tableWrap}>
          <table
            aria-label="Vehicle list"
            className={styles.table}
            data-testid="vehicle-list"
            onKeyDown={handleKeyDown}
            ref={tableRef}
            tabIndex={-1}
          >
            <thead>
              <tr>
                <th scope="col">Vehicle</th>
                <th scope="col">Status</th>
                <th scope="col">Speed</th>
                <th scope="col">Battery</th>
                <th scope="col">Last update</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((vehicle) => (
                <VehicleRow
                  key={vehicle.id}
                  onSelect={onSelectVehicle}
                  selected={vehicle.id === selectedVehicleId}
                  tabStop={vehicle.id === tabStopId}
                  vehicle={vehicle}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
