import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Tag } from 'antd'
import { useNavigate } from 'react-router-dom'
import { OPERATION_TRANSITIONS } from '../../domain/operations'
import type { OperationsItem, OperationsStatus, VehicleId, VehicleIdentity } from '../../domain/fleet'
import type { FleetTransportStatus } from '../../store/fleetStore'
import { formatDateTime as formatTimestamp } from '../../presentation/formatters'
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

const STATUS_COLORS: Record<OperationsStatus, string> = {
  scheduled: 'blue',
  'in-progress': 'gold',
  blocked: 'red',
  completed: 'green',
}

function OperationStatusTag({ status }: { readonly status: OperationsStatus }) {
  return <Tag color={STATUS_COLORS[status]}>{getOperationStatusLabel(status)}</Tag>
}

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
        error instanceof Error ? error.message : 'Could not change the maintenance status.',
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
          <h2 id="operations-list-heading">Maintenance schedule</h2>
          <p>
            Every item references the same mock vehicle IDs. Maintenance is the operations axis
            instead of charging or dispatch.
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
            Loading the maintenance schedule.
          </p>
        ) : null}
        {errored ? (
          <p className={styles.state} data-testid="operations-error">
            Live connection failed, so the schedule cannot be updated. The list shows the last mock
            snapshot.
          </p>
        ) : null}
        {transportStatus === 'paused' ? (
          <p className={styles.state} data-testid="operations-paused">
            Live updates are paused. Showing the last mock maintenance schedule.
          </p>
        ) : null}
        {visibleItems.length === 0 && !loading ? (
          <p className={styles.state} data-testid="operations-empty">
            No maintenance items match the search and status filters.
          </p>
        ) : (
          <div className={styles.tableWrap}>
            <table
              aria-label="Maintenance schedule"
              className={styles.table}
              data-testid="operations-table"
              onKeyDown={handleKeyDown}
              ref={tableRef}
              tabIndex={-1}
            >
              <thead>
                <tr>
                  <th scope="col">Window</th>
                  <th scope="col">Vehicle</th>
                  <th scope="col">Work</th>
                  <th scope="col">Status</th>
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
                      <td data-label="Window">
                        <time dateTime={new Date(item.scheduledFor).toISOString()}>
                          {formatOperationWindow(item.scheduledFor, item.endsAt)}
                        </time>
                      </td>
                      <td data-label="Vehicle">
                        <span className={styles.identity}>
                          <strong>{getOperationVehicleName(item.vehicleId, vehicles)}</strong>
                          <span>{item.vehicleId}</span>
                        </span>
                      </td>
                      <td data-label="Work">{item.title}</td>
                      <td data-label="Status"><OperationStatusTag status={item.status} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section aria-labelledby="operations-detail-heading" className={styles.detail}>
        <h2 id="operations-detail-heading">Maintenance detail</h2>
        {!selectedItem ? (
          <p className={styles.state} data-testid="operations-detail-empty">
            Select an item to review the vehicle and change status.
          </p>
        ) : (
          <>
            {selectedHidden ? (
              <p className={styles.state} data-testid="operations-selected-hidden">
                The selected item is hidden by the current filters. Detail is kept.
              </p>
            ) : null}
            <dl className={styles.details} data-testid="operations-detail">
              <div>
                <dt>Work</dt>
                <dd>{selectedItem.title}</dd>
              </div>
              <div>
                <dt>Kind</dt>
                <dd>{getOperationKindLabel(selectedItem.kind)}</dd>
              </div>
              <div>
                <dt>Vehicle</dt>
                <dd data-testid="operations-detail-vehicle">
                  {getOperationVehicleName(selectedItem.vehicleId, vehicles)} ({selectedItem.vehicleId})
                </dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd data-testid="operations-detail-status">
                  <OperationStatusTag status={selectedItem.status} />
                </dd>
              </div>
              <div>
                <dt>Window</dt>
                <dd>{formatOperationWindow(selectedItem.scheduledFor, selectedItem.endsAt)}</dd>
              </div>
              <div>
                <dt>Updated</dt>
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
                  Set {getOperationStatusLabel(status)}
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
                Open vehicle detail
              </button>
            </div>
            {selectedVehicleId === selectedItem.vehicleId ? (
              <p className={styles.state}>Same vehicle as the fleet selection.</p>
            ) : null}
            {transportStatus !== 'live' ? (
              <p className={styles.state}>Maintenance status can change only while the connection is live.</p>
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
