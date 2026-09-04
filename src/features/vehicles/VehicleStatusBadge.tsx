import type { HealthStatus } from '../../domain/fleet'
import { getStatusPresentation } from '../map/statusPresentation'
import styles from './VehicleStatusBadge.module.css'

interface VehicleStatusBadgeProps {
  readonly health: HealthStatus
}

export function VehicleStatusBadge({ health }: VehicleStatusBadgeProps) {
  const status = getStatusPresentation(health)

  return (
    <span className={styles.badge} data-health={health}>
      <span aria-hidden="true">{status.symbol}</span>
      {status.label}
    </span>
  )
}
