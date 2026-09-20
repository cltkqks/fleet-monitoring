import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { DemoScenarioTrigger } from '../../domain/commands'
import type { Vehicle } from '../../domain/fleet'
import type { FleetTransportStatus } from '../../store/fleetStore'
import { getStatusCatalogEntry } from '../../presentation/statusCatalog'
import styles from './MockDemoControls.module.css'

interface MockDemoControlsProps {
  readonly target?: Vehicle
  readonly transportStatus: FleetTransportStatus
  readonly onSelectTarget: (vehicle: Vehicle) => void
  readonly onTriggerScenario: (trigger: DemoScenarioTrigger) => void
}

export function MockDemoControls({
  target,
  transportStatus,
  onSelectTarget,
  onTriggerScenario,
}: MockDemoControlsProps) {
  const [expanded, setExpanded] = useState(false)
  const runStep = (
    type: Extract<DemoScenarioTrigger['type'], 'normal' | 'warning' | 'critical-alert' | 'offline'>,
  ) => {
    if (!target) {
      return
    }
    onSelectTarget(target)
    onTriggerScenario({ type, vehicleId: target.id })
  }

  const targetStatus = target ? getStatusCatalogEntry(target.health) : undefined
  const paused = transportStatus === 'paused'

  return (
    <section aria-labelledby="mock-demo-heading" className={styles.panel} data-testid="mock-demo-controls">
      <div className={styles.meta}>
        <p className={styles.eyebrow}>Demo only · Mock</p>
        <h2 className={styles.heading} id="mock-demo-heading">
          60–90 second demo flow
        </h2>
        <span className={styles.mockBadge}>Not a live service</span>
        <button
          aria-controls="mock-demo-steps"
          aria-expanded={expanded}
          className={styles.mobileToggle}
          onClick={() => setExpanded((current) => !current)}
          type="button"
        >
          {expanded ? 'Hide demo controls' : 'Show demo controls'}
        </button>
      </div>
      <p className={styles.target} data-testid="demo-target-status">
        Fixed target: <strong>{target ? `${target.displayName} (${target.id})` : 'None'}</strong>
        {targetStatus ? ` · currently ${targetStatus.symbol} ${targetStatus.label}` : ''}
      </p>
      <div aria-label="Mock demo steps" className={styles.steps} data-expanded={expanded} id="mock-demo-steps" role="group">
        <button
          data-testid="demo-prepare-normal"
          disabled={!target || paused}
          onClick={() => runStep('normal')}
          type="button"
        >
          1 Prepare normal
        </button>
        <button
          data-testid="demo-trigger-warning"
          disabled={!target || paused}
          onClick={() => runStep('warning')}
          type="button"
        >
          2 Switch to warning
        </button>
        <button
          data-testid="demo-trigger-critical"
          disabled={!target || paused}
          onClick={() => runStep('critical-alert')}
          type="button"
        >
          3 Critical + alert
        </button>
        <button
          data-testid="demo-trigger-offline"
          disabled={!target || paused}
          onClick={() => runStep('offline')}
          type="button"
        >
          Force offline
        </button>
        <Link to="/insights">4 Open alerts & charts</Link>
      </div>
    </section>
  )
}
