import { useMemo, useRef, useState } from 'react'
import type { Alert, VehicleIdentity } from '../../domain/fleet'
import { formatTimestamp } from '../map/statusPresentation'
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
        <h2 id="alert-history-heading">알림 이력</h2>
        <p>발생 시각, 차량, 범주, 우선순위, 메시지를 Mock 이벤트 이력에서 확인합니다.</p>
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
          검색과 필터에 맞는 알림이 없습니다.
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">발생 시각</th>
                <th scope="col">차량</th>
                <th scope="col">범주</th>
                <th scope="col">우선순위</th>
                <th scope="col">메시지</th>
                <th scope="col">상태</th>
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
                    <td>
                      <time dateTime={new Date(alert.occurredAt).toISOString()}>
                        {formatTimestamp(alert.occurredAt)}
                      </time>
                    </td>
                    <td>
                      <button
                        className={styles.vehicleButton}
                        onClick={() => onSelectAlert(alert)}
                        type="button"
                      >
                        {vehicleName}
                        <span>{alert.vehicleId}</span>
                      </button>
                    </td>
                    <td>{getAlertCategoryLabel(alert.code)}</td>
                    <td>
                      <AlertPriorityBadge priority={alert.priority} />
                    </td>
                    <td>{alert.message}</td>
                    <td>
                      <span data-testid={`alert-status-${alert.id}`}>
                        {acknowledged ? '확인됨' : '신규'}
                      </span>
                      <button
                        disabled={acknowledged}
                        onClick={() => onAcknowledge(alert.id)}
                        type="button"
                      >
                        확인
                      </button>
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
