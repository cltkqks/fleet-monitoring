import { OperationsSchedule } from '../features/operations/OperationsSchedule'
import { useFleetStore } from '../store/fleetStore'
import {
  selectOperations,
  selectSelectedVehicleId,
  selectTransportStatus,
  selectVehicleDirectory,
} from '../store/selectors'
import styles from './OperationsPage.module.css'

export function OperationsPage() {
  const items = useFleetStore(selectOperations)
  const vehicles = useFleetStore(selectVehicleDirectory)
  const transportStatus = useFleetStore(selectTransportStatus)
  const selectedVehicleId = useFleetStore(selectSelectedVehicleId)
  const selectVehicle = useFleetStore((state) => state.actions.selectVehicle)
  const updateOperation = useFleetStore((state) => state.actions.updateOperation)

  return (
    <section aria-labelledby="page-heading" className={styles.page}>
      <div className={styles.headingGroup}>
        <h1 id="page-heading">Operations</h1>
        <p>
          The maintenance schedule references the same mock fleet as fleet and insights. Status
          changes go through the adapter and are not sent to a real shop or vehicle.
        </p>
      </div>
      <OperationsSchedule
        items={items}
        onSelectVehicle={selectVehicle}
        onUpdateOperation={updateOperation}
        selectedVehicleId={selectedVehicleId}
        transportStatus={transportStatus}
        vehicles={vehicles}
      />
    </section>
  )
}
