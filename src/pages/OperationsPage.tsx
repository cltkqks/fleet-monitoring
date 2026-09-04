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
        <h1 id="page-heading">운영</h1>
        <p>
          정비 일정은 관제·분석과 같은 Mock 함대를 참조합니다. 상태 변경은 어댑터를 거치며 실제
          정비소나 차량으로 전달되지 않습니다.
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
