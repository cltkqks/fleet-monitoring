import { useNavigate } from 'react-router-dom'
import { LiveAlertBanner } from '../features/alerts/LiveAlertBanner'
import { useFleetStore } from '../store/fleetStore'
import { selectAcknowledgedAlertIds, selectAlerts, selectVehicleDirectory } from '../store/selectors'

export function GlobalNoticeRegion() {
  const alerts = useFleetStore(selectAlerts)
  const vehicles = useFleetStore(selectVehicleDirectory)
  const acknowledgedAlertIds = useFleetStore(selectAcknowledgedAlertIds)
  const selectVehicle = useFleetStore((state) => state.actions.selectVehicle)
  const acknowledgeAlert = useFleetStore((state) => state.actions.acknowledgeAlert)
  const navigate = useNavigate()

  return (
    <LiveAlertBanner
      acknowledgedAlertIds={acknowledgedAlertIds}
      alerts={alerts}
      onAcknowledge={acknowledgeAlert}
      onSelectVehicle={(vehicleId) => {
        selectVehicle(vehicleId)
        navigate('/fleet')
      }}
      vehicles={vehicles}
    />
  )
}
