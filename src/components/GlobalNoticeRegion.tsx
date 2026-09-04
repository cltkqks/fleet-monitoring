import { useNavigate } from 'react-router-dom'
import { LiveAlertBanner } from '../features/alerts/LiveAlertBanner'
import { useFleetStore } from '../store/fleetStore'
import { selectAlerts, selectVehicleDirectory } from '../store/selectors'

export function GlobalNoticeRegion() {
  const alerts = useFleetStore(selectAlerts)
  const vehicles = useFleetStore(selectVehicleDirectory)
  const selectVehicle = useFleetStore((state) => state.actions.selectVehicle)
  const navigate = useNavigate()

  return (
    <LiveAlertBanner
      alerts={alerts}
      onSelectVehicle={(vehicleId) => {
        selectVehicle(vehicleId)
        navigate('/fleet')
      }}
      vehicles={vehicles}
    />
  )
}
