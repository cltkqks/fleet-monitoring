import { getStatusCatalogEntry } from '../../presentation/statusCatalog'
import { HEALTH_STATUSES } from './constants'
import styles from './StatusLegend.module.css'

export function StatusLegend() {
  return (
    <ul aria-label="Vehicle status legend" className={styles.legend}>
      {HEALTH_STATUSES.map((health) => {
        const status = getStatusCatalogEntry(health)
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
      return 'circle'
    case 'triangle':
      return 'triangle'
    case 'diamond':
      return 'diamond'
    case 'ring':
      return 'ring'
  }
}
