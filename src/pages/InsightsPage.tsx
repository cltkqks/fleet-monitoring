import { useNavigate } from 'react-router-dom'
import { AlertHistory } from '../features/alerts/AlertHistory'
import { FleetCharts } from '../features/analytics/FleetCharts'
import { useFleetStore } from '../store/fleetStore'
import {
  selectAcknowledgedAlertIds,
  selectAlerts,
  selectAnalytics,
  selectTransportStatus,
  selectVehicleDirectory,
} from '../store/selectors'
import styles from './InsightsPage.module.css'

export function InsightsPage() {
  const alerts = useFleetStore(selectAlerts)
  const analytics = useFleetStore(selectAnalytics)
  const vehicles = useFleetStore(selectVehicleDirectory)
  const transportStatus = useFleetStore(selectTransportStatus)
  const acknowledgedAlertIds = useFleetStore(selectAcknowledgedAlertIds)
  const selectVehicle = useFleetStore((state) => state.actions.selectVehicle)
  const acknowledgeAlert = useFleetStore((state) => state.actions.acknowledgeAlert)
  const navigate = useNavigate()

  return (
    <section aria-labelledby="page-heading" className={styles.page}>
      <div className={styles.headingGroup}>
        <h1 id="page-heading">알림·분석</h1>
        <p>
          알림 이력과 차트는 관제 화면과 같은 Mock 이벤트 스트림에서 파생됩니다. 알림을 선택하면
          해당 차량 상세로 이동합니다.
        </p>
      </div>
      <div className={styles.workspace}>
        <FleetCharts samples={analytics} transportStatus={transportStatus} />
        <AlertHistory
          acknowledgedAlertIds={acknowledgedAlertIds}
          alerts={alerts}
          onAcknowledge={acknowledgeAlert}
          onSelectAlert={(alert) => {
            selectVehicle(alert.vehicleId)
            navigate('/fleet')
          }}
          vehicles={vehicles}
        />
      </div>
    </section>
  )
}
