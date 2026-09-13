import { Link, useLocation } from 'react-router-dom'
import type { Alert, VehicleId, VehicleIdentity } from '../../domain/fleet'
import { formatDateTime as formatTimestamp } from '../../presentation/formatters'
import { AlertPriorityBadge } from './AlertPriorityBadge'
import {
  getAlertCategoryLabel,
  getAlertVehicleName,
  highestAlertPriority,
} from './alertPresentation'
import { useAnnouncedAlerts } from './useAnnouncedAlerts'
import styles from './LiveAlertBanner.module.css'

interface LiveAlertBannerProps {
  readonly alerts: readonly Alert[]
  readonly vehicles: readonly VehicleIdentity[]
  readonly acknowledgedAlertIds?: readonly Alert['id'][]
  readonly onSelectVehicle: (vehicleId: VehicleId) => void
  readonly onAcknowledge?: (alertId: Alert['id']) => void
}

export function LiveAlertBanner({
  alerts,
  vehicles,
  acknowledgedAlertIds = [],
  onSelectVehicle,
  onAcknowledge,
}: LiveAlertBannerProps) {
  const { pathname } = useLocation()
  const { liveAlerts, dismiss, dismissAll } = useAnnouncedAlerts(alerts, acknowledgedAlertIds)
  const featured = liveAlerts.at(-1)
  const extraCount = Math.max(0, liveAlerts.length - 1)
  const livePriority = highestAlertPriority(liveAlerts)
  const onInsights = pathname.startsWith('/insights')
  const showHistoryLink = !onInsights

  const dismissFeatured = () => {
    if (!featured) {
      return
    }
    onAcknowledge?.(featured.id)
    dismiss(featured.id)
  }

  const dismissEveryLive = () => {
    for (const alert of liveAlerts) {
      onAcknowledge?.(alert.id)
    }
    dismissAll()
  }

  return (
    <section
      aria-atomic="false"
      aria-label="Global alerts"
      aria-live={livePriority === 'critical' ? 'assertive' : 'polite'}
      className={styles.region}
      data-idle={featured ? 'false' : 'true'}
      data-live-count={String(liveAlerts.length)}
      data-testid="live-alert-banner"
    >
      {featured ? (
        <div
          className={styles.liveItem}
          data-priority={featured.priority}
          data-testid={`live-alert-item-${featured.id}`}
        >
          <AlertPriorityBadge priority={featured.priority} />
          <p>
            <strong>{getAlertVehicleName(featured.vehicleId, vehicles)}</strong>
            {' · '}
            {getAlertCategoryLabel(featured.code)}
            {' · '}
            {featured.message}
          </p>
          <time dateTime={new Date(featured.occurredAt).toISOString()}>
            {formatTimestamp(featured.occurredAt)}
          </time>
          {extraCount > 0 ? (
            <span className={styles.extra}>+{extraCount}</span>
          ) : null}
          <button
            onClick={() => onSelectVehicle(featured.vehicleId)}
            type="button"
          >
            View vehicle
          </button>
          <button onClick={dismissFeatured} type="button">
            Dismiss
          </button>
          {liveAlerts.length > 1 ? (
            <button onClick={dismissEveryLive} type="button">
              Dismiss all
            </button>
          ) : null}
        </div>
      ) : (
        <p className={styles.idleStatus}>No new live alerts.</p>
      )}
      {showHistoryLink ? (
        <Link className={styles.historyLink} to="/insights">
          Alert history
        </Link>
      ) : null}
    </section>
  )
}
