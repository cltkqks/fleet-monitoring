import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { OPERATION_TRANSITIONS } from '../../domain/operations'
import type { OperationsItem, OperationsStatus, VehicleId, VehicleIdentity } from '../../domain/fleet'
import type { FleetTransportStatus } from '../../store/fleetStore'
import { formatTimestamp } from '../map/statusPresentation'
import { OperationsFilters } from './OperationsFilters'
import {
  formatOperationWindow,
  getOperationKindLabel,
  getOperationStatusLabel,
} from './operationsPresentation'
import {
  compareOperationsBySchedule,
  DEFAULT_OPERATIONS_QUERY,
  filterOperations,
  getOperationVehicleName,
  type OperationsQuery,
} from './operationsQuery'
import styles from './OperationsSchedule.module.css'

interface OperationsScheduleProps {
  readonly items: readonly OperationsItem[]
  readonly vehicles: readonly VehicleIdentity[]
  readonly transportStatus: FleetTransportStatus
  readonly selectedVehicleId: VehicleId | null
  readonly onSelectVehicle: (vehicleId: VehicleId) => void
  readonly onUpdateOperation: (itemId: OperationsItem['id'], status: OperationsStatus) => void
}

export function OperationsSchedule({
  items,
  vehicles,
  transportStatus,
  selectedVehicleId,
  onSelectVehicle,
  onUpdateOperation,
}: OperationsScheduleProps) {
  const navigate = useNavigate()
  const searchInputRef = useRef<HTMLInputElement>(null)
  const tableRef = useRef<HTMLTableElement>(null)
  const [query, setQuery] = useState<OperationsQuery>(DEFAULT_OPERATIONS_QUERY)
  const [selectedItemId, setSelectedItemId] = useState<OperationsItem['id'] | null>(null)
  const [updateError, setUpdateError] = useState<string | null>(null)

  const orderedItems = useMemo(
    () => [...items].sort(compareOperationsBySchedule),
    [items],
  )
  const visibleItems = useMemo(
    () => filterOperations(orderedItems, vehicles, query),
    [orderedItems, query, vehicles],
  )
  const selectedItem =
    orderedItems.find((item) => item.id === selectedItemId) ??
    orderedItems.find((item) => item.vehicleId === selectedVehicleId) ??
    visibleItems[0] ??
    orderedItems[0]

  const selectItem = (item: OperationsItem) => {
    setSelectedItemId(item.id)
    onSelectVehicle(item.vehicleId)
  }

  const selectFromKeyboard = (item: OperationsItem) => {
    selectItem(item)
    queueMicrotask(() => {
      tableRef.current
        ?.querySelector<HTMLElement>(`[data-testid="operation-row-${item.id}"]`)
        ?.focus()
    })
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    if (visibleItems.length === 0) {
      return
    }

    const currentIndex = visibleItems.findIndex((item) => item.id === selectedItem?.id)
    if (event.key === 'Enter' || event.key === ' ') {
      const focusedId = (event.target as HTMLElement)
        .closest<HTMLTableRowElement>('[data-operation-id]')
        ?.dataset.operationId
      const focusedItem = visibleItems.find((item) => item.id === focusedId)
      if (focusedItem) {
        event.preventDefault()
        selectFromKeyboard(focusedItem)
      }
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault()
      const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % visibleItems.length
      const next = visibleItems[nextIndex]
      if (next) {
        selectFromKeyboard(next)
      }
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault()
      const previousIndex = currentIndex <= 0 ? visibleItems.length - 1 : currentIndex - 1
      const previous = visibleItems[previousIndex]
      if (previous) {
        selectFromKeyboard(previous)
      }
    }
    if (event.key === 'Home') {
      event.preventDefault()
      const first = visibleItems[0]
      if (first) {
        selectFromKeyboard(first)
      }
    }
    if (event.key === 'End') {
      event.preventDefault()
      const last = visibleItems.at(-1)
      if (last) {
        selectFromKeyboard(last)
      }
    }
  }

  const changeStatus = (status: OperationsStatus) => {
    if (!selectedItem) {
      return
    }
    try {
      onUpdateOperation(selectedItem.id, status)
      setUpdateError(null)
    } catch (error) {
      setUpdateError(
        error instanceof Error ? error.message : '정비 상태를 변경하지 못했습니다.',
      )
    }
  }

  const loading = transportStatus === 'connecting'
  const errored = transportStatus === 'error'
  const nextStatuses = selectedItem ? OPERATION_TRANSITIONS[selectedItem.status] : []
  const selectedHidden =
    Boolean(selectedItem) && !visibleItems.some((item) => item.id === selectedItem?.id)

  return (
    <div className={styles.schedule} data-testid="operations-schedule">
      <section aria-labelledby="operations-list-heading" className={styles.list}>
        <div className={styles.header}>
          <h2 id="operations-list-heading">정비 일정</h2>
          <p>
            모든 일정은 동일 Mock 차량 ID를 참조합니다. 충전·배차 대신 정비 일정을 운영 축으로
            사용합니다.
          </p>
        </div>
        <OperationsFilters
          onQueryChange={setQuery}
          query={query}
          searchInputRef={searchInputRef}
          totalCount={orderedItems.length}
          visibleCount={visibleItems.length}
        />
        {loading && items.length === 0 ? (
          <p className={styles.state} data-testid="operations-loading">
            정비 일정을 불러오는 중입니다.
          </p>
        ) : null}
        {errored ? (
          <p className={styles.state} data-testid="operations-error">
            실시간 연결에 실패해 정비 일정을 갱신할 수 없습니다. 목록은 마지막 Mock 스냅샷을
            표시합니다.
          </p>
        ) : null}
        {transportStatus === 'paused' ? (
          <p className={styles.state} data-testid="operations-paused">
            실시간 갱신이 일시 중지되어 마지막 Mock 정비 일정을 표시합니다.
          </p>
        ) : null}
        {visibleItems.length === 0 && !loading ? (
          <p className={styles.state} data-testid="operations-empty">
            검색과 상태 필터에 맞는 정비 일정이 없습니다.
          </p>
        ) : (
          <div className={styles.tableWrap}>
            <table
              aria-label="정비 일정"
              className={styles.table}
              data-testid="operations-table"
              onKeyDown={handleKeyDown}
              ref={tableRef}
              tabIndex={-1}
            >
              <thead>
                <tr>
                  <th scope="col">일정</th>
                  <th scope="col">차량</th>
                  <th scope="col">작업</th>
                  <th scope="col">상태</th>
                </tr>
              </thead>
              <tbody>
                {visibleItems.map((item, index) => {
                  const selected = item.id === selectedItem?.id
                  return (
                    <tr
                      aria-selected={selected}
                      data-selected={String(selected)}
                      data-operation-id={item.id}
                      data-status={item.status}
                      data-testid={`operation-row-${item.id}`}
                      data-vehicle-id={item.vehicleId}
                      key={item.id}
                      onClick={() => selectItem(item)}
                      tabIndex={selected || (index === 0 && !selectedItem) ? 0 : -1}
                    >
                      <td>
                        <time dateTime={new Date(item.scheduledFor).toISOString()}>
                          {formatOperationWindow(item.scheduledFor, item.endsAt)}
                        </time>
                      </td>
                      <td>
                        <span className={styles.identity}>
                          <strong>{getOperationVehicleName(item.vehicleId, vehicles)}</strong>
                          <span>{item.vehicleId}</span>
                        </span>
                      </td>
                      <td>{item.title}</td>
                      <td>{getOperationStatusLabel(item.status)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section aria-labelledby="operations-detail-heading" className={styles.detail}>
        <h2 id="operations-detail-heading">정비 상세</h2>
        {!selectedItem ? (
          <p className={styles.state} data-testid="operations-detail-empty">
            일정을 선택하면 차량과 상태 변경을 확인할 수 있습니다.
          </p>
        ) : (
          <>
            {selectedHidden ? (
              <p className={styles.state} data-testid="operations-selected-hidden">
                선택한 일정은 현재 필터에 표시되지 않습니다. 상세는 유지됩니다.
              </p>
            ) : null}
            <dl className={styles.details} data-testid="operations-detail">
              <div>
                <dt>작업</dt>
                <dd>{selectedItem.title}</dd>
              </div>
              <div>
                <dt>종류</dt>
                <dd>{getOperationKindLabel(selectedItem.kind)}</dd>
              </div>
              <div>
                <dt>차량</dt>
                <dd data-testid="operations-detail-vehicle">
                  {getOperationVehicleName(selectedItem.vehicleId, vehicles)} ({selectedItem.vehicleId})
                </dd>
              </div>
              <div>
                <dt>상태</dt>
                <dd data-testid="operations-detail-status">
                  {getOperationStatusLabel(selectedItem.status)}
                </dd>
              </div>
              <div>
                <dt>일정</dt>
                <dd>{formatOperationWindow(selectedItem.scheduledFor, selectedItem.endsAt)}</dd>
              </div>
              <div>
                <dt>갱신</dt>
                <dd>{formatTimestamp(selectedItem.updatedAt)}</dd>
              </div>
            </dl>
            <div className={styles.actions}>
              {nextStatuses.map((status) => (
                <button
                  data-testid={`operation-transition-${status}`}
                  disabled={transportStatus !== 'live'}
                  key={status}
                  onClick={() => changeStatus(status)}
                  type="button"
                >
                  {getOperationStatusLabel(status)} 상태로 변경
                </button>
              ))}
              <button
                data-testid="operations-open-vehicle"
                onClick={() => {
                  onSelectVehicle(selectedItem.vehicleId)
                  navigate('/fleet')
                }}
                type="button"
              >
                차량 상세 보기
              </button>
            </div>
            {selectedVehicleId === selectedItem.vehicleId ? (
              <p className={styles.state}>관제 선택과 같은 차량입니다.</p>
            ) : null}
            {transportStatus !== 'live' ? (
              <p className={styles.state}>연결 상태가 정상일 때만 정비 상태를 변경할 수 있습니다.</p>
            ) : null}
            {updateError ? (
              <p className={styles.error} data-testid="operations-update-error">
                {updateError}
              </p>
            ) : null}
          </>
        )}
      </section>
    </div>
  )
}
