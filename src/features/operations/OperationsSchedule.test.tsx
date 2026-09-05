import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { makeOperation, makeVehicle } from '../../test/vehicleFactory'
import { OperationsSchedule } from './OperationsSchedule'

const vehicles = [
  makeVehicle('vehicle-01', { displayName: 'Haedam 01' }),
  makeVehicle('vehicle-07', { displayName: 'Haedam 07', health: 'offline' }),
]

const items = [
  makeOperation('operation-01', {
    vehicleId: 'vehicle-01',
    status: 'scheduled',
    title: 'LiDAR scheduled inspection',
  }),
  makeOperation('operation-07', {
    vehicleId: 'vehicle-07',
    status: 'blocked',
    title: 'Communications module check',
  }),
]

describe('OperationsSchedule', () => {
  it('filters the maintenance list, resets focus, and changes status through the callback', () => {
    const onSelectVehicle = vi.fn()
    const onUpdateOperation = vi.fn()
    render(
      <MemoryRouter>
        <OperationsSchedule
          items={items}
          onSelectVehicle={onSelectVehicle}
          onUpdateOperation={onUpdateOperation}
          selectedVehicleId={null}
          transportStatus="live"
          vehicles={vehicles}
        />
      </MemoryRouter>,
    )

    expect(screen.getByTestId('operation-filter-count')).toHaveTextContent('Showing 2 of 2')
    screen.getByTestId('operation-row-operation-01').focus()
    fireEvent.keyDown(screen.getByTestId('operation-row-operation-01'), { key: 'Enter' })
    expect(onSelectVehicle).toHaveBeenCalledWith('vehicle-01')
    screen.getByTestId('operation-row-operation-07').focus()
    fireEvent.keyDown(screen.getByTestId('operation-row-operation-07'), { key: ' ' })
    expect(onSelectVehicle).toHaveBeenLastCalledWith('vehicle-07')
    fireEvent.click(screen.getByTestId('operation-status-filter-blocked'))
    expect(screen.getByTestId('operation-row-operation-07')).toBeInTheDocument()
    expect(screen.queryByTestId('operation-row-operation-01')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Maintenance search'), { target: { value: 'no-such-item' } })
    expect(screen.getByTestId('operations-empty')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }))
    expect(screen.getByLabelText('Maintenance search')).toHaveValue('')
    expect(screen.getByLabelText('Maintenance search')).toHaveFocus()
    expect(screen.getByTestId('operation-filter-count')).toHaveTextContent('Showing 2 of 2')

    fireEvent.click(screen.getByTestId('operation-row-operation-01'))
    expect(onSelectVehicle).toHaveBeenCalledWith('vehicle-01')
    expect(screen.getByTestId('operations-detail-vehicle')).toHaveTextContent('vehicle-01')

    fireEvent.click(screen.getByTestId('operation-transition-in-progress'))
    expect(onUpdateOperation).toHaveBeenCalledWith('operation-01', 'in-progress')
  })

  it('shows loading and error copy for transport states', () => {
    const { rerender } = render(
      <MemoryRouter>
        <OperationsSchedule
          items={[]}
          onSelectVehicle={vi.fn()}
          onUpdateOperation={vi.fn()}
          selectedVehicleId={null}
          transportStatus="connecting"
          vehicles={vehicles}
        />
      </MemoryRouter>,
    )

    expect(screen.getByTestId('operations-loading')).toBeInTheDocument()

    rerender(
      <MemoryRouter>
        <OperationsSchedule
          items={items}
          onSelectVehicle={vi.fn()}
          onUpdateOperation={vi.fn()}
          selectedVehicleId={null}
          transportStatus="error"
          vehicles={vehicles}
        />
      </MemoryRouter>,
    )
    expect(screen.getByTestId('operations-error')).toBeInTheDocument()
  })

  it('opens the operation linked to the shared selected vehicle and disables paused updates', () => {
    render(
      <MemoryRouter>
        <OperationsSchedule
          items={items}
          onSelectVehicle={vi.fn()}
          onUpdateOperation={vi.fn()}
          selectedVehicleId="vehicle-07"
          transportStatus="paused"
          vehicles={vehicles}
        />
      </MemoryRouter>,
    )

    expect(screen.getByTestId('operations-detail-vehicle')).toHaveTextContent('vehicle-07')
    expect(screen.getByTestId('operations-paused')).toBeInTheDocument()
    expect(screen.getByTestId('operation-transition-scheduled')).toBeDisabled()
  })
})
