import { Link } from 'react-router-dom'
import type { Alert, VehicleId, VehicleIdentity } from '../../domain/fleet'
import { formatTimestamp } from '../map/statusPresentation'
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
  readonly onSelectVehicle: (vehicleId: VehicleId) => void
}

export function LiveAlertBanner({ alerts, vehicles, onSelectVehicle }: LiveAlertBannerProps) {
  const { liveAlerts, dismiss, dismissAll } = useAnnouncedAlerts(alerts)
  const featured = liveAlerts.at(-1)
  const extraCount = Math.max(0, liveAlerts.length - 1)
  const livePriority = highestAlertPriority(liveAlerts)

  return (
    <section
      aria-atomic="false"
      aria-label="전역 알림"
      aria-live={livePriority === 'critical' ? 'assertive' : 'polite'}
      className={styles.region}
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
            차량 보기
          </button>
          <button onClick={() => dismiss(featured.id)} type="button">
            닫기
          </button>
          {liveAlerts.length > 1 ? (
            <button onClick={dismissAll} type="button">
              모두 닫기
            </button>
          ) : null}
        </div>
      ) : (
        <div className={styles.idle} data-priority="info">
          <AlertPriorityBadge priority="info" />
          <p>새 실시간 알림 없음. 이력은 분석 화면에서 확인할 수 있습니다.</p>
        </div>
      )}
      <Link className={styles.historyLink} to="/insights">
        알림 이력
      </Link>
    </section>
  )
}
