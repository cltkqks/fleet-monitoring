import type { AlertPriority } from '../../domain/fleet'
import { getAlertPriorityPresentation } from './alertPresentation'
import styles from './AlertPriorityBadge.module.css'

interface AlertPriorityBadgeProps {
  readonly priority: AlertPriority
}

export function AlertPriorityBadge({ priority }: AlertPriorityBadgeProps) {
  const presentation = getAlertPriorityPresentation(priority)

  return (
    <span className={styles.badge} data-priority={priority}>
      <span aria-hidden="true">{presentation.symbol}</span>
      {presentation.label}
    </span>
  )
}
