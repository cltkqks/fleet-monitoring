import { fireEvent, render, screen } from '@testing-library/react'
import { makeVehicle } from '../../test/vehicleFactory'
import { VehicleCommandPanel } from './VehicleCommandPanel'

describe('VehicleCommandPanel', () => {
  it('does not send a high-risk command until confirm, and sends reroute immediately', () => {
    const onSendCommand = vi.fn()
    render(
      <VehicleCommandPanel
        commands={[]}
        onSendCommand={onSendCommand}
        vehicle={makeVehicle('vehicle-01', { displayName: 'Haedam 01' })}
      />,
    )

    fireEvent.click(screen.getByTestId('command-emergency-stop'))
    expect(onSendCommand).not.toHaveBeenCalled()
    expect(screen.getByTestId('command-confirm-dialog')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByTestId('command-confirm-dialog')).not.toBeInTheDocument()
    expect(onSendCommand).not.toHaveBeenCalled()
    expect(screen.getByTestId('command-emergency-stop')).toHaveFocus()

    fireEvent.click(screen.getByTestId('command-reroute'))
    expect(onSendCommand).toHaveBeenCalledWith({ vehicleId: 'vehicle-01', kind: 'reroute' })
  })

  it('disables commands while one is in flight', () => {
    const onSendCommand = vi.fn()
    render(
      <VehicleCommandPanel
        commands={[
          {
            id: 'command-0001',
            vehicleId: 'vehicle-01',
            kind: 'emergency-stop',
            status: 'queued',
            risk: 'high',
            requestedAt: 1,
          },
        ]}
        onSendCommand={onSendCommand}
        vehicle={makeVehicle('vehicle-01')}
      />,
    )

    expect(screen.getByTestId('command-emergency-stop')).toBeDisabled()
    expect(screen.getByTestId('command-reroute')).toBeDisabled()
    expect(screen.getByTestId('command-status')).toHaveAttribute('data-status', 'queued')
    expect(screen.getByTestId('command-history')).toBeInTheDocument()
    expect(screen.getByTestId('command-history-row-command-0001')).toHaveTextContent('Emergency stop')
    fireEvent.click(screen.getByTestId('command-reroute'))
    expect(onSendCommand).not.toHaveBeenCalled()
  })

  it('disables Mock commands while the stream is paused', () => {
    render(
      <VehicleCommandPanel
        commands={[]}
        onSendCommand={vi.fn()}
        transportStatus="paused"
        vehicle={makeVehicle('vehicle-01')}
      />,
    )

    expect(screen.getByTestId('command-reroute')).toBeDisabled()
    expect(screen.getByTestId('command-transport-unavailable')).toHaveTextContent(
      'Mock commands can run only while the live connection is healthy',
    )
  })
})
