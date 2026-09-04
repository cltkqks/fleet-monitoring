import { memo, useEffect, useRef, type KeyboardEvent, type RefObject } from 'react'
import type { Vehicle, VehicleId } from '../../domain/fleet'
import type { FleetTransportStatus } from '../../store/fleetStore'
import { buildVehiclePreview } from '../map/statusPresentation'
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
      <th scope="row">
        <span className={styles.identity}>
          <strong>{vehicle.displayName}</strong>
          <span>{vehicle.id}</span>
        </span>
      </th>
      <td>
        <VehicleStatusBadge health={vehicle.health} />
        <span className={styles.srOnly}>
          {preview.healthLabel}
          {stale ? ', 갱신 정지' : ''}
        </span>
      </td>
      <td>{preview.speedLabel}</td>
      <td>{preview.batteryLabel}</td>
      <td>
        <time dateTime={new Date(vehicle.lastUpdatedAt).toISOString()}>
          {preview.lastUpdatedLabel}
        </time>
        {stale ? <span className={styles.staleMark}>갱신 정지</span> : null}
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
        차량 목록을 불러오는 중입니다.
      </p>
    )
  }

  if (vehicles.length === 0 && !selectedHidden) {
    return (
      <p className={styles.empty} data-testid="vehicle-list-empty">
        {transportStatus === 'error'
          ? '실시간 연결에 실패해 차량 목록을 표시할 수 없습니다.'
          : '검색과 상태 필터에 맞는 차량이 없습니다.'}
      </p>
    )
  }

  return (
    <div className={styles.list}>
      {vehicles.length > 0 && (transportStatus === 'paused' || transportStatus === 'error') ? (
        <p className={styles.dataNotice} data-testid="vehicle-list-transport-state" role="status">
          {transportStatus === 'paused'
            ? '실시간 갱신 일시 중지 · 마지막 수신 목록을 표시합니다.'
            : '연결 오류 · 마지막 수신 목록을 표시합니다.'}
        </p>
      ) : null}
      {selectedHidden ? (
        <p className={styles.hiddenNotice} data-testid="selected-hidden-notice" role="status">
          선택한 {selectedLabel ?? '차량'}은 현재 필터에 표시되지 않습니다. 지도 선택과 상세
          정보는 유지됩니다.{' '}
          <button onClick={onRevealSelected} type="button">
            필터 초기화하여 목록에서 보기
          </button>
        </p>
      ) : null}
      {vehicles.length === 0 ? null : (
        <div className={styles.tableWrap}>
          <table
            aria-label="차량 목록"
            className={styles.table}
            data-testid="vehicle-list"
            onKeyDown={handleKeyDown}
            ref={tableRef}
            tabIndex={-1}
          >
            <thead>
              <tr>
                <th scope="col">차량</th>
                <th scope="col">상태</th>
                <th scope="col">속도</th>
                <th scope="col">배터리</th>
                <th scope="col">마지막 갱신</th>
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
