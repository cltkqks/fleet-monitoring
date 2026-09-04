import { FleetMonitor } from '../features/map/FleetMonitor'
import { useFleetStore } from '../store/fleetStore'
import {
  selectCommands,
  selectFleetSummary,
  selectSelectedTrail,
  selectSelectedVehicle,
  selectSelectedVehicleId,
  selectServiceArea,
  selectTransportStatus,
  selectVehicles,
} from '../store/selectors'
import styles from './FleetPage.module.css'

export function FleetPage() {
  const vehicles = useFleetStore(selectVehicles)
  const summary = useFleetStore(selectFleetSummary)
  const selectedVehicle = useFleetStore(selectSelectedVehicle)
  const selectedVehicleId = useFleetStore(selectSelectedVehicleId)
  const trail = useFleetStore(selectSelectedTrail)
  const serviceArea = useFleetStore(selectServiceArea)
  const transportStatus = useFleetStore(selectTransportStatus)
  const commands = useFleetStore(selectCommands)
  const selectVehicle = useFleetStore((state) => state.actions.selectVehicle)
  const sendCommand = useFleetStore((state) => state.actions.sendCommand)
  const triggerScenario = useFleetStore((state) => state.actions.triggerScenario)
  const pauseSimulation = useFleetStore((state) => state.actions.pauseSimulation)
  const resumeSimulation = useFleetStore((state) => state.actions.resumeSimulation)

  return (
    <section aria-labelledby="page-heading" className={styles.page}>
      <div className={styles.headingGroup}>
        <h1 id="page-heading">함대 관제 개요</h1>
        <p>
          해담 시험 구역의 요약, 지도, 목록, 상세는 같은 Mock 스트림과 선택 상태를 공유합니다.
        </p>
      </div>
      <FleetMonitor
        commands={commands}
        onSelectVehicle={selectVehicle}
        onSendCommand={sendCommand}
        onTriggerScenario={triggerScenario}
        onPauseSimulation={pauseSimulation}
        onResumeSimulation={resumeSimulation}
        selectedVehicle={selectedVehicle}
        selectedVehicleId={selectedVehicleId}
        serviceArea={serviceArea}
        summary={summary}
        trail={trail}
        transportStatus={transportStatus}
        vehicles={vehicles}
      />
    </section>
  )
}
