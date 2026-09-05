import { formatClock } from '../presentation/formatters'
import type { FleetTransportStatus } from '../store/fleetStore'
import { getTransportPresentation } from './transportPresentation'
import styles from './ConnectionStatus.module.css'

interface ConnectionStatusProps {
  status: FleetTransportStatus
  lastBatchAt?: number
}

export function ConnectionStatus({ status, lastBatchAt }: ConnectionStatusProps) {
  const detail = getTransportPresentation(status)

  return (
    <p
      aria-live="polite"
      className={styles.status}
      data-state={status}
      data-testid="connection-status"
      title={detail.description}
    >
      <span aria-hidden="true" className={styles.symbol}>
        {detail.symbol}
      </span>
      <span>
        Connection: <strong>{detail.label}</strong>
        {lastBatchAt ? <span className={styles.lastBatch}> · last received {formatClock(lastBatchAt)}</span> : null}
      </span>
    </p>
  )
}
