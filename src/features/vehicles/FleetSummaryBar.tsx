import { useState } from 'react'
import type { FleetSummary } from '../../store/selectors'
import type { FleetTransportStatus } from '../../store/fleetStore'
import { getTransportPresentation } from '../../components/transportPresentation'
import { getMotionLabel, getStatusCatalogEntry } from '../../presentation/statusCatalog'
import type { HealthFilter } from './vehicleQuery'
import { HEALTH_FILTER_ORDER } from './vehicleQuery'
import styles from './FleetSummaryBar.module.css'

const HEALTH_FILTERS = HEALTH_FILTER_ORDER.filter((value): value is Exclude<HealthFilter, 'all'> => value !== 'all')

interface FleetSummaryBarProps {
  readonly summary: FleetSummary
  readonly healthFilter: HealthFilter
  readonly transportStatus: FleetTransportStatus
  readonly className?: string
  readonly onHealthFilterChange: (health: HealthFilter) => void
}

export function FleetSummaryBar({
  summary,
  healthFilter,
  transportStatus,
  className,
  onHealthFilterChange,
}: FleetSummaryBarProps) {
  const [showAllMetrics, setShowAllMetrics] = useState(false)
  const toggleHealth = (health: Exclude<HealthFilter, 'all'>) => {
    onHealthFilterChange(healthFilter === health ? 'all' : health)
  }

  return (
    <section
      aria-labelledby="fleet-summary-heading"
      className={className ? `${styles.summary} ${className}` : styles.summary}
    >
      <div className={styles.header}>
        <h2 id="fleet-summary-heading">Fleet status</h2>
        <p className={styles.transport} data-status={transportStatus}>
          {getTransportPresentation(transportStatus).label}
        </p>
      </div>
      <ul className={styles.metrics} data-expanded={showAllMetrics} data-testid="fleet-summary">
        <li className={styles.total}>
          <span className={styles.label}>Total</span>
          <strong data-testid="kpi-total">{summary.total}</strong>
        </li>
        {HEALTH_FILTERS.map((health) => {
          const presentation = getStatusCatalogEntry(health)
          const pressed = healthFilter === health
          return (
            <li key={health}>
              <button
                aria-pressed={pressed}
                className={styles.kpiButton}
                data-health={health}
                data-testid={`kpi-health-${health}`}
                onClick={() => toggleHealth(health)}
                type="button"
              >
                <span className={styles.kpiLabel}>
                  <span aria-hidden="true">{presentation.symbol}</span>
                  {presentation.label}
                </span>
                <strong data-testid={`kpi-count-${health}`}>{summary.health[health]}</strong>
              </button>
            </li>
          )
        })}
        <li className={styles.motion}>
          <span className={styles.label}>{getMotionLabel('moving')}</span>
          <strong data-testid="kpi-motion-moving">{summary.motion.moving}</strong>
        </li>
        <li className={styles.motion}>
          <span className={styles.label}>{getMotionLabel('idle')}</span>
          <strong data-testid="kpi-motion-idle">{summary.motion.idle}</strong>
        </li>
      </ul>
      <button
        aria-expanded={showAllMetrics}
        className={styles.moreMetrics}
        onClick={() => setShowAllMetrics((current) => !current)}
        type="button"
      >
        {showAllMetrics ? 'Show fewer metrics' : 'Show all metrics'}
      </button>
    </section>
  )
}
