import type { Vehicle, VehicleCommand } from '../../domain/fleet'
import type { SendVehicleCommandInput } from '../../domain/commands'
import type { FleetTransportStatus } from '../../store/fleetStore'
import { VehicleCommandPanel } from '../commands/VehicleCommandPanel'
import { formatDateTime as formatTimestamp, formatSpeedKph } from '../../presentation/formatters'
import { buildVehiclePreview, getMotionLabel } from '../../presentation/statusCatalog'
import { VehicleStatusBadge } from './VehicleStatusBadge'
import {
  formatCoordinates,
  formatHeading,
  getCommandHoldLabel,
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
          <h2 id="selected-vehicle-heading">Selected vehicle</h2>
        </div>
        <p className={styles.empty}>Select a map marker or list row to see status.</p>
      </section>
    )
  }

  const preview = buildVehiclePreview(vehicle)
  const stale = isVehicleStale(vehicle)

  return (
    <section aria-labelledby="selected-vehicle-heading" className={styles.panel} data-health={vehicle.health}>
      <div className={styles.header}>
        <h2 id="selected-vehicle-heading">Selected vehicle · {preview.displayName}</h2>
        <button onClick={onClearSelection} type="button">
          Clear selection
        </button>
      </div>
      <div className={styles.content} data-testid="selected-vehicle-panel">
        <dl className={styles.keyFacts}>
          <div>
            <dt>Status</dt>
            <dd>
              <VehicleStatusBadge health={vehicle.health} />
            </dd>
          </div>
          <div>
            <dt>Battery</dt>
            <dd>{preview.batteryLabel}</dd>
          </div>
          <div className={styles.lastUpdate}>
            <dt>Last update</dt>
            <dd data-testid="selected-last-updated">
              {formatTimestamp(vehicle.lastUpdatedAt)}
              {stale ? ' · updates stopped' : ''}
            </dd>
          </div>
        </dl>
        {onSendCommand ? (
          <VehicleCommandPanel
            commands={commands}
            onSendCommand={onSendCommand}
            transportStatus={transportStatus}
            vehicle={vehicle}
          />
        ) : null}
        <details className={styles.telemetry}>
          <summary>More telemetry</summary>
          <dl className={styles.details}>
            <div>
              <dt>ID</dt>
              <dd>{preview.id}</dd>
            </div>
            <div>
              <dt>Motion</dt>
              <dd>{getMotionLabel(vehicle.motion)}</dd>
            </div>
            {vehicle.commandHold !== 'none' ? (
              <div>
                <dt>Hold</dt>
                <dd data-testid="selected-hold">{getCommandHoldLabel(vehicle.commandHold)}</dd>
              </div>
            ) : null}
            <div>
              <dt>Speed</dt>
              <dd data-testid="selected-speed">
                {stale ? `${formatSpeedKph(0)} · comms lost` : preview.speedLabel}
              </dd>
            </div>
            <div>
              <dt>Comms</dt>
              <dd>{getCommunicationLabel(vehicle.telemetry.communication)}</dd>
            </div>
            <div>
              <dt>LiDAR</dt>
              <dd>{getSensorLabel(vehicle.sensors.lidar)}</dd>
            </div>
            <div>
              <dt>Cameras</dt>
              <dd>{getSensorLabel(vehicle.sensors.cameras)}</dd>
            </div>
            <div>
              <dt>Positioning</dt>
              <dd>{getSensorLabel(vehicle.sensors.positioning)}</dd>
            </div>
            <div>
              <dt>Position</dt>
              <dd>{formatCoordinates(vehicle.position.latitude, vehicle.position.longitude)}</dd>
            </div>
            <div>
              <dt>Heading</dt>
              <dd>{formatHeading(vehicle.position.headingDegrees)}</dd>
            </div>
          </dl>
        </details>
      </div>
    </section>
  )
}
