import { HEALTH_STATUSES } from './constants'
import { getStatusPresentation } from './statusPresentation'
import styles from './StatusLegend.module.css'

export function StatusLegend() {
  return (
    <ul aria-label="차량 상태 범례" className={styles.legend}>
      {HEALTH_STATUSES.map((health) => {
        const status = getStatusPresentation(health)
        return (
          <li className={styles.item} data-health={health} key={health}>
            <span aria-hidden="true" className={styles.symbol}>
              {status.symbol}
            </span>
            <span>
              {status.label}
              <span className={styles.shape}> · {shapeLabel(status.shape)}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function shapeLabel(shape: 'circle' | 'triangle' | 'diamond' | 'ring'): string {
  switch (shape) {
    case 'circle':
      return '원'
    case 'triangle':
      return '삼각형'
    case 'diamond':
      return '마름모'
    case 'ring':
      return '고리'
  }
}
