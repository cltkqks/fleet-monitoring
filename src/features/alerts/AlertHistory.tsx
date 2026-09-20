import { useMemo, useRef, useState } from 'react'
import type { Alert, VehicleIdentity } from '../../domain/fleet'
import { formatDateTime as formatTimestamp } from '../../presentation/formatters'
import { AlertHistoryFilters } from './AlertHistoryFilters'
import { AlertPriorityBadge } from './AlertPriorityBadge'
import { compareAlertsNewestFirst, getAlertCategoryLabel, getAlertVehicleName } from './alertPresentation'
import {
  DEFAULT_ALERT_QUERY,
  filterAlerts,
  isAlertAcknowledged,
  type AlertQuery,
} from './alertQuery'
import styles from './AlertHistory.module.css'

interface AlertHistoryProps {
  readonly alerts: readonly Alert[]
  readonly vehicles: readonly VehicleIdentity[]
  readonly acknowledgedAlertIds: readonly Alert['id'][]
  readonly onAcknowledge: (alertId: Alert['id']) => void
  readonly onSelectAlert: (alert: Alert) => void
}

export function AlertHistory({
  alerts,
  vehicles,
  acknowledgedAlertIds,
  onAcknowledge,
  onSelectAlert,
}: AlertHistoryProps) {
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState<AlertQuery>(DEFAULT_ALERT_QUERY)

  const orderedAlerts = useMemo(
    () => [...alerts].sort(compareAlertsNewestFirst),
    [alerts],
  )
  const visibleAlerts = useMemo(
    () => filterAlerts(orderedAlerts, vehicles, query, acknowledgedAlertIds),
    [acknowledgedAlertIds, orderedAlerts, query, vehicles],
  )

  return (
    <section aria-labelledby="alert-history-heading" className={styles.history} data-testid="alert-history">
      <div className={styles.header}>
        <h2 id="alert-history-heading">Alert history</h2>
        <p>Review occurrence time, vehicle, category, priority, and message from the mock event history.</p>
      </div>
      <AlertHistoryFilters
        onQueryChange={setQuery}
        query={query}
        searchInputRef={searchInputRef}
        totalCount={orderedAlerts.length}
        visibleCount={visibleAlerts.length}
      />
      {visibleAlerts.length === 0 ? (
        <p className={styles.empty} data-testid="alert-history-empty">
          No alerts match the search and filters.
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Occurred</th>
                <th scope="col">Vehicle</th>
                <th scope="col">Category</th>
                <th scope="col">Priority</th>
                <th scope="col">Message</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {visibleAlerts.map((alert) => {
                const acknowledged = isAlertAcknowledged(alert.id, acknowledgedAlertIds)
                const vehicleName = getAlertVehicleName(alert.vehicleId, vehicles)

                return (
                  <tr
                    data-alert-id={alert.id}
                    data-priority={alert.priority}
                    data-testid={`alert-history-row-${alert.id}`}
                    data-vehicle-id={alert.vehicleId}
                    key={alert.id}
                  >
                    <td data-label="Occurred">
                      <time dateTime={new Date(alert.occurredAt).toISOString()}>
                        {formatTimestamp(alert.occurredAt)}
                      </time>
                    </td>
                    <td data-label="Vehicle">
                      <button
                        className={styles.vehicleButton}
                        onClick={() => onSelectAlert(alert)}
                        type="button"
                      >
                        {vehicleName}
                        <span>{alert.vehicleId}</span>
                      </button>
                    </td>
                    <td data-label="Category">{getAlertCategoryLabel(alert.code)}</td>
                    <td data-label="Priority">
                      <AlertPriorityBadge priority={alert.priority} />
                    </td>
                    <td data-label="Message">{alert.message}</td>
                    <td data-label="Status">
                      <div className={styles.statusActions}>
                        <span data-testid={`alert-status-${alert.id}`}>
                          {acknowledged ? 'Acknowledged' : 'New'}
                        </span>
                        <button
                          disabled={acknowledged}
                          onClick={() => onAcknowledge(alert.id)}
                          type="button"
                        >
                          Acknowledge
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
