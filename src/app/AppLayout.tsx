import type { PropsWithChildren } from 'react'
import { ConnectionStatus } from '../components/ConnectionStatus'
import { GlobalNoticeRegion } from '../components/GlobalNoticeRegion'
import { Header } from '../components/Header'
import { useFleetStore } from '../store/fleetStore'
import { selectLastBatchAt, selectTransportStatus } from '../store/selectors'
import { FleetRuntime } from './FleetRuntime'
import styles from './AppLayout.module.css'

export function AppLayout({ children }: PropsWithChildren) {
  const transportStatus = useFleetStore(selectTransportStatus)
  const lastBatchAt = useFleetStore(selectLastBatchAt)

  return (
    <div className={styles.application}>
      <FleetRuntime />
      <a className={styles.skipLink} href="#main-content">
        Skip to main content
      </a>
      <Header />
      <div className={styles.utilityBar}>
        <ConnectionStatus lastBatchAt={lastBatchAt} status={transportStatus} />
        <GlobalNoticeRegion />
      </div>
      <main className={styles.main} id="main-content" tabIndex={-1}>
        {children}
      </main>
    </div>
  )
}
