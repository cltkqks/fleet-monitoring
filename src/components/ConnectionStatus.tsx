import { formatClock } from '../presentation/formatters'
import type { FleetTransportStatus } from '../store/fleetStore'
import { getTransportPresentation } from './transportPresentation'
import styles from './ConnectionStatus.module.css'

interface ConnectionStatusProps {
  status: FleetTransportStatus
  lastBatchAt?: number
  onPauseSimulation?: () => void
  onResumeSimulation?: () => void
}

export function ConnectionStatus({
  status,
  lastBatchAt,
  onPauseSimulation,
  onResumeSimulation,
}: ConnectionStatusProps) {
  const detail = getTransportPresentation(status)
  const canPause = status === 'live' && Boolean(onPauseSimulation)
  const canResume = status === 'paused' && Boolean(onResumeSimulation)

  return (
    <div className={styles.group}>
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
      {canPause || canResume ? (
        <button
          data-testid="stream-toggle"
          onClick={canResume ? onResumeSimulation : onPauseSimulation}
          type="button"
        >
          {canResume ? 'Resume live' : 'Pause live'}
        </button>
      ) : null}
    </div>
  )
}
