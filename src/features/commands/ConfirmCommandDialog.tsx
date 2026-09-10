import { useEffect, useId, useRef, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { Vehicle, VehicleCommandKind } from '../../domain/fleet'
import { getCommandDefinition } from './commandPresentation'
import styles from './ConfirmCommandDialog.module.css'

interface ConfirmCommandDialogProps {
  readonly vehicle: Vehicle
  readonly kind: VehicleCommandKind
  readonly returnFocusRef?: RefObject<HTMLElement | null>
  readonly onCancel: () => void
  readonly onConfirm: () => void
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function ConfirmCommandDialog({
  vehicle,
  kind,
  returnFocusRef,
  onCancel,
  onConfirm,
}: ConfirmCommandDialogProps) {
  const definition = getCommandDefinition(kind)
  const titleId = useId()
  const descriptionId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const previouslyFocused = useRef<HTMLElement | null>(null)

  useEffect(() => {
    previouslyFocused.current =
      returnFocusRef?.current ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    cancelRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCancel()
        return
      }

      if (event.key !== 'Tab') {
        return
      }

      const dialog = dialogRef.current
      if (!dialog) {
        return
      }

      const focusable = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)]
      const first = focusable[0]
      const last = focusable.at(-1)
      if (!first || !last) {
        return
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previouslyFocused.current?.focus()
    }
  }, [onCancel, returnFocusRef])

  return createPortal(
    <div className={styles.backdrop} data-testid="command-confirm-backdrop">
      <div
        aria-describedby={descriptionId}
        aria-labelledby={titleId}
        aria-modal="true"
        className={styles.dialog}
        data-testid="command-confirm-dialog"
        ref={dialogRef}
        role="dialog"
      >
        <h2 id={titleId}>Confirm high-risk mock command</h2>
        <p className={styles.warning} id={descriptionId}>
          This is a simulation and is not sent to a real vehicle. Confirm the target vehicle,
          command, and impact before executing.
        </p>
        <dl className={styles.details}>
          <div>
            <dt>Target vehicle</dt>
            <dd data-testid="command-confirm-vehicle">
              {vehicle.displayName} ({vehicle.id})
            </dd>
          </div>
          <div>
            <dt>Command</dt>
            <dd data-testid="command-confirm-kind">{definition.label}</dd>
          </div>
          <div>
            <dt>Impact</dt>
            <dd data-testid="command-confirm-impact">{definition.impact}</dd>
          </div>
        </dl>
        <div className={styles.actions}>
          <button onClick={onCancel} ref={cancelRef} type="button">
            Cancel
          </button>
          <button data-confirm="true" onClick={onConfirm} type="button">
            Execute
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
