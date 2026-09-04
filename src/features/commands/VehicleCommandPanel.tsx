import { useCallback, useRef, useState } from 'react'
import {
  COMMAND_DEFINITIONS,
  hasInFlightCommand,
  isHighRiskCommand,
  latestCommandForVehicle,
} from '../../domain/commands'
import type { Vehicle, VehicleCommand, VehicleCommandKind } from '../../domain/fleet'
import type { SendVehicleCommandInput } from '../../repositories/FleetRepository'
import type { FleetTransportStatus } from '../../store/fleetStore'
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
  const latest = latestCommandForVehicle(commands, vehicle.id)
  const transportUnavailable = transportStatus !== 'live'
  const disabled = inFlight || transportUnavailable

  const send = useCallback(
    (kind: VehicleCommandKind) => {
      try {
        onSendCommand({ vehicleId: vehicle.id, kind })
        setSendError(null)
      } catch (error) {
        setSendError(error instanceof Error ? error.message : 'Mock 명령을 시작하지 못했습니다.')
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
        <h3 id="vehicle-command-heading">원격 명령 · 시뮬레이션</h3>
      </div>
      <p className={styles.notice}>
        실제 차량으로 전송되지 않습니다. 대상: {vehicle.displayName} ({vehicle.id})
      </p>
      {transportUnavailable ? (
        <p className={styles.unavailable} data-testid="command-transport-unavailable">
          실시간 연결이 정상일 때만 Mock 명령을 실행할 수 있습니다.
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
            <span className={styles.simulation}>시뮬레이션</span>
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
          아직 전송한 Mock 명령이 없습니다.
        </p>
      )}
      {latest?.status === 'failed' && !inFlight ? (
        <p className={styles.retry} data-testid="command-retry-hint">
          실패한 Mock 명령입니다. 버튼을 다시 눌러 재시도할 수 있습니다.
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
