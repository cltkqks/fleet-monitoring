import { Link } from 'react-router-dom'
import type { Vehicle } from '../../domain/fleet'
import type { DemoScenarioTrigger } from '../../repositories/FleetRepository'
import type { FleetTransportStatus } from '../../store/fleetStore'
import { getStatusPresentation } from '../map/statusPresentation'
import styles from './MockDemoControls.module.css'

interface MockDemoControlsProps {
  readonly target?: Vehicle
  readonly transportStatus: FleetTransportStatus
  readonly onSelectTarget: (vehicle: Vehicle) => void
  readonly onTriggerScenario: (trigger: DemoScenarioTrigger) => void
  readonly onPauseSimulation: () => void
  readonly onResumeSimulation: () => void
}

export function MockDemoControls({
  target,
  transportStatus,
  onSelectTarget,
  onTriggerScenario,
  onPauseSimulation,
  onResumeSimulation,
}: MockDemoControlsProps) {
  const runStep = (type: Extract<DemoScenarioTrigger['type'], 'normal' | 'warning' | 'critical-alert'>) => {
    if (!target) {
      return
    }
    onSelectTarget(target)
    onTriggerScenario({ type, vehicleId: target.id })
  }

  const targetStatus = target ? getStatusPresentation(target.health) : undefined
  const paused = transportStatus === 'paused'

  return (
    <section aria-labelledby="mock-demo-heading" className={styles.panel} data-testid="mock-demo-controls">
      <div className={styles.header}>
        <div>
          <p className={styles.eyebrow}>데모 전용 · Mock</p>
          <h2 id="mock-demo-heading">60–90초 데모 흐름</h2>
        </div>
        <span className={styles.mockBadge}>실서비스 아님</span>
      </div>
      <p className={styles.target} data-testid="demo-target-status">
        고정 대상: <strong>{target ? `${target.displayName} (${target.id})` : '없음'}</strong>
        {targetStatus ? ` · 현재 ${targetStatus.symbol} ${targetStatus.label}` : ''}
      </p>
      <div aria-label="Mock 데모 단계" className={styles.steps} role="group">
        <button
          data-testid="demo-prepare-normal"
          disabled={!target || paused}
          onClick={() => runStep('normal')}
          type="button"
        >
          1 정상 준비
        </button>
        <button
          data-testid="demo-trigger-warning"
          disabled={!target || paused}
          onClick={() => runStep('warning')}
          type="button"
        >
          2 주의 전환
        </button>
        <button
          data-testid="demo-trigger-critical"
          disabled={!target || paused}
          onClick={() => runStep('critical-alert')}
          type="button"
        >
          3 심각·알림
        </button>
        <Link to="/insights">4 알림·차트 확인</Link>
      </div>
      <div className={styles.streamControl}>
        <span>{paused ? '마지막 데이터를 유지 중입니다.' : 'Mock 스트림이 1초마다 갱신됩니다.'}</span>
        <button
          data-testid="demo-stream-toggle"
          onClick={paused ? onResumeSimulation : onPauseSimulation}
          type="button"
        >
          {paused ? '실시간 재개' : '실시간 일시 중지'}
        </button>
      </div>
    </section>
  )
}
