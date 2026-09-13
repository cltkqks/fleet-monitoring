import type { HealthStatus } from '../../domain/fleet'
import { getStatusCatalogEntry } from '../../presentation/statusCatalog'
import styles from './VehicleStatusBadge.module.css'

interface VehicleStatusBadgeProps {
  readonly health: HealthStatus
}

export function VehicleStatusBadge({ health }: VehicleStatusBadgeProps) {
  const status = getStatusCatalogEntry(health)

  return (
    <span className={styles.badge} data-health={health}>
      <span aria-hidden="true">{status.symbol}</span>
      {status.label}
    </span>
  )
}
