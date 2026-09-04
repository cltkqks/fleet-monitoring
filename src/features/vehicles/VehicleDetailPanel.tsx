import type { Vehicle, VehicleCommand } from '../../domain/fleet'
import type { SendVehicleCommandInput } from '../../repositories/FleetRepository'
import type { FleetTransportStatus } from '../../store/fleetStore'
import { VehicleCommandPanel } from '../commands/VehicleCommandPanel'
import {
  buildVehiclePreview,
  formatSpeedKph,
  formatTimestamp,
  getMotionLabel,
} from '../map/statusPresentation'
import { VehicleStatusBadge } from './VehicleStatusBadge'
import {
  formatCoordinates,
  formatHeading,
  getCommunicationLabel,
  getSensorLabel,
} from './vehiclePresentation'
import { isVehicleStale } from './vehicleQuery'
import styles from './VehicleDetailPanel.module.css'

interface VehicleDetailPanelProps {
  readonly vehicle?: Vehicle
  readonly commands?: readonly VehicleCommand[]
  readonly onClearSelection: () => void
  readonly onSendCommand?: (input: SendVehicleCommandInput) => void
  readonly transportStatus?: FleetTransportStatus
}

export function VehicleDetailPanel({
  vehicle,
  commands = [],
  onClearSelection,
  onSendCommand,
  transportStatus = 'live',
}: VehicleDetailPanelProps) {
  if (!vehicle) {
    return (
      <section aria-labelledby="selected-vehicle-heading" className={styles.panel}>
        <div className={styles.header}>
          <h2 id="selected-vehicle-heading">선택 차량</h2>
        </div>
        <p className={styles.empty}>지도 마커나 목록에서 차량을 선택하면 상태 정보가 표시됩니다.</p>
      </section>
    )
  }

  const preview = buildVehiclePreview(vehicle)
  const stale = isVehicleStale(vehicle)

  return (
    <section aria-labelledby="selected-vehicle-heading" className={styles.panel} data-health={vehicle.health}>
      <div className={styles.header}>
        <h2 id="selected-vehicle-heading">선택 차량 · {preview.displayName}</h2>
        <button onClick={onClearSelection} type="button">
          선택 해제
        </button>
      </div>
      {onSendCommand ? (
        <VehicleCommandPanel
          commands={commands}
          onSendCommand={onSendCommand}
          transportStatus={transportStatus}
          vehicle={vehicle}
        />
      ) : null}
      <dl className={styles.details} data-testid="selected-vehicle-panel">
        <div>
          <dt>ID</dt>
          <dd>{preview.id}</dd>
        </div>
        <div>
          <dt>상태</dt>
          <dd>
            <VehicleStatusBadge health={vehicle.health} />
          </dd>
        </div>
        <div>
          <dt>운행</dt>
          <dd>{getMotionLabel(vehicle.motion)}</dd>
        </div>
        <div>
          <dt>배터리</dt>
          <dd>{preview.batteryLabel}</dd>
        </div>
        <div>
          <dt>속도</dt>
          <dd data-testid="selected-speed">
            {stale ? `${formatSpeedKph(0)} · 통신 끊김` : preview.speedLabel}
          </dd>
        </div>
        <div>
          <dt>통신</dt>
          <dd>{getCommunicationLabel(vehicle.telemetry.communication)}</dd>
        </div>
        <div>
          <dt>LiDAR</dt>
          <dd>{getSensorLabel(vehicle.sensors.lidar)}</dd>
        </div>
        <div>
          <dt>카메라</dt>
          <dd>{getSensorLabel(vehicle.sensors.cameras)}</dd>
        </div>
        <div>
          <dt>측위</dt>
          <dd>{getSensorLabel(vehicle.sensors.positioning)}</dd>
        </div>
        <div>
          <dt>위치</dt>
          <dd>{formatCoordinates(vehicle.position.latitude, vehicle.position.longitude)}</dd>
        </div>
        <div>
          <dt>진행 방향</dt>
          <dd>{formatHeading(vehicle.position.headingDegrees)}</dd>
        </div>
        <div>
          <dt>마지막 갱신</dt>
          <dd data-testid="selected-last-updated">
            {formatTimestamp(vehicle.lastUpdatedAt)}
            {stale ? ' · 갱신 정지' : ''}
          </dd>
        </div>
      </dl>
    </section>
  )
}
