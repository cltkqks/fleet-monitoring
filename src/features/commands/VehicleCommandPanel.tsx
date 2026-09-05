import { useCallback, useRef, useState } from 'react'
import {
  COMMAND_DEFINITIONS,
  commandsForVehicle,
  hasInFlightCommand,
  isHighRiskCommand,
  latestCommandForVehicle,
} from '../../domain/commands'
import type { Vehicle, VehicleCommand, VehicleCommandKind } from '../../domain/fleet'
import type { SendVehicleCommandInput } from '../../repositories/FleetRepository'
import type { FleetTransportStatus } from '../../store/fleetStore'
import { formatTimestamp } from '../map/statusPresentation'
import { ConfirmCommandDialog } from './ConfirmCommandDialog'
import {
  commandButtonLabel,
  getCommandLabel,
  getCommandStatusLabel,
} from './commandPresentation'
import styles from './VehicleCommandPanel.module.css'

interface VehicleCommandPanelProps {
  readonly vehicle: Vehicle
  readonly commands: readonly VehicleCommand[]
  readonly onSendCommand: (input: SendVehicleCommandInput) => void
  readonly transportStatus?: FleetTransportStatus
}

export function VehicleCommandPanel({
  vehicle,
  commands,
  onSendCommand,
  transportStatus = 'live',
}: VehicleCommandPanelProps) {
  const [pendingKind, setPendingKind] = useState<VehicleCommandKind | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const inFlight = hasInFlightCommand(commands, vehicle.id)
  const history = commandsForVehicle(commands, vehicle.id)
  const latest = latestCommandForVehicle(commands, vehicle.id)
  const transportUnavailable = transportStatus !== 'live'
  const disabled = inFlight || transportUnavailable

  const send = useCallback(
    (kind: VehicleCommandKind) => {
      try {
        onSendCommand({ vehicleId: vehicle.id, kind })
        setSendError(null)
      } catch (error) {
        setSendError(error instanceof Error ? error.message : 'Could not start the mock command.')
      }
    },
    [onSendCommand, vehicle.id],
  )

  const requestCommand = (kind: VehicleCommandKind, trigger: HTMLElement) => {
    if (disabled) {
      return
    }
    returnFocusRef.current = trigger
    if (isHighRiskCommand(kind)) {
      setPendingKind(kind)
      return
    }
    send(kind)
  }

  const cancelConfirm = useCallback(() => {
    setPendingKind(null)
  }, [])

  const confirmCommand = () => {
    if (!pendingKind) {
      return
    }
    const kind = pendingKind
    setPendingKind(null)
    send(kind)
  }

  return (
    <section
      aria-labelledby="vehicle-command-heading"
      className={styles.panel}
      data-simulation="true"
      data-testid="vehicle-command-panel"
    >
      <div className={styles.header}>
        <h3 id="vehicle-command-heading">Remote commands · simulation</h3>
      </div>
      <p className={styles.notice}>
        Not sent to a real vehicle. Target: {vehicle.displayName} ({vehicle.id})
      </p>
      {transportUnavailable ? (
        <p className={styles.unavailable} data-testid="command-transport-unavailable">
          Mock commands can run only while the live connection is healthy.
        </p>
      ) : null}
      <div className={styles.actions}>
        {COMMAND_DEFINITIONS.map((definition) => (
          <button
            aria-label={commandButtonLabel(vehicle.displayName, definition.kind)}
            data-kind={definition.kind}
            data-risk={definition.risk}
            data-testid={`command-${definition.kind}`}
            disabled={disabled}
            key={definition.kind}
            onClick={(event) => requestCommand(definition.kind, event.currentTarget)}
            type="button"
          >
            {definition.label}
            <span className={styles.simulation}>Simulation</span>
          </button>
        ))}
      </div>
      {latest ? (
        <p
          aria-live="polite"
          className={styles.status}
          data-status={latest.status}
          data-testid="command-status"
        >
          {getCommandLabel(latest.kind)} · {getCommandStatusLabel(latest.status)}
          {latest.resultMessage ? ` · ${latest.resultMessage}` : ''}
        </p>
      ) : (
        <p className={styles.status} data-testid="command-status-empty">
          No mock command has been sent yet.
        </p>
      )}
      {history.length > 0 ? (
        <ol aria-label="Command history" className={styles.history} data-testid="command-history">
          {history.map((command) => (
            <li
              data-kind={command.kind}
              data-status={command.status}
              data-testid={`command-history-row-${command.id}`}
              key={command.id}
            >
              <time dateTime={new Date(command.requestedAt).toISOString()}>
                {formatTimestamp(command.requestedAt)}
              </time>
              <span>
                {getCommandLabel(command.kind)} · {getCommandStatusLabel(command.status)}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      {latest?.status === 'failed' && !inFlight ? (
        <p className={styles.retry} data-testid="command-retry-hint">
          This mock command failed. Press a button again to retry.
        </p>
      ) : null}
      {sendError ? (
        <p className={styles.error} data-testid="command-send-error">
          {sendError}
        </p>
      ) : null}
      {pendingKind ? (
        <ConfirmCommandDialog
          kind={pendingKind}
          onCancel={cancelConfirm}
          onConfirm={confirmCommand}
          returnFocusRef={returnFocusRef}
          vehicle={vehicle}
        />
      ) : null}
    </section>
  )
}
