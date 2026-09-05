import { fireEvent, render, screen } from '@testing-library/react'
import { makeVehicle } from '../../test/vehicleFactory'
import { ConfirmCommandDialog } from './ConfirmCommandDialog'

describe('ConfirmCommandDialog', () => {
  it('focuses cancel by default, returns focus, and does not confirm on Escape', () => {
    const onCancel = vi.fn()
    const onConfirm = vi.fn()
    const trigger = document.createElement('button')
    trigger.textContent = 'open'
    document.body.append(trigger)
    trigger.focus()

    const { unmount } = render(
      <ConfirmCommandDialog
        kind="emergency-stop"
        onCancel={onCancel}
        onConfirm={onConfirm}
        vehicle={makeVehicle('vehicle-01', { displayName: 'Haedam 01' })}
      />,
    )

    expect(screen.getByTestId('command-confirm-dialog')).toBeInTheDocument()
    expect(screen.getByTestId('command-confirm-vehicle')).toHaveTextContent('Haedam 01')
    expect(screen.getByTestId('command-confirm-kind')).toHaveTextContent('Emergency stop')
    expect(screen.getByTestId('command-confirm-impact')).toHaveTextContent(/speed/)
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()

    unmount()
    expect(trigger).toHaveFocus()
    trigger.remove()
  })
})
