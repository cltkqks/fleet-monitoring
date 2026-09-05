import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { makeVehicle } from '../../test/vehicleFactory'
import { MockDemoControls } from './MockDemoControls'

describe('MockDemoControls', () => {
  it('targets one vehicle with explicit Mock steps and exposes pause/resume', () => {
    const target = makeVehicle('vehicle-01', { displayName: 'Haedam 01' })
    const onSelectTarget = vi.fn()
    const onTriggerScenario = vi.fn()
    const onPauseSimulation = vi.fn()
    const onResumeSimulation = vi.fn()
    const { rerender } = render(
      <MemoryRouter>
        <MockDemoControls
          onPauseSimulation={onPauseSimulation}
          onResumeSimulation={onResumeSimulation}
          onSelectTarget={onSelectTarget}
          onTriggerScenario={onTriggerScenario}
          target={target}
          transportStatus="live"
        />
      </MemoryRouter>,
    )

    expect(screen.getByText('Demo only · Mock')).toBeInTheDocument()
    expect(screen.getByText('Not a live service')).toBeInTheDocument()
    expect(screen.getByTestId('demo-target-status')).toHaveTextContent('Haedam 01 (vehicle-01)')
    fireEvent.click(screen.getByTestId('demo-prepare-normal'))
    fireEvent.click(screen.getByTestId('demo-trigger-warning'))
    fireEvent.click(screen.getByTestId('demo-trigger-critical'))
    fireEvent.click(screen.getByTestId('demo-trigger-offline'))
    expect(onSelectTarget).toHaveBeenCalledTimes(4)
    expect(onTriggerScenario).toHaveBeenNthCalledWith(1, { type: 'normal', vehicleId: 'vehicle-01' })
    expect(onTriggerScenario).toHaveBeenNthCalledWith(2, { type: 'warning', vehicleId: 'vehicle-01' })
    expect(onTriggerScenario).toHaveBeenNthCalledWith(3, {
      type: 'critical-alert',
      vehicleId: 'vehicle-01',
    })
    expect(onTriggerScenario).toHaveBeenNthCalledWith(4, {
      type: 'offline',
      vehicleId: 'vehicle-01',
    })
    expect(screen.getByRole('link', { name: '4 Open alerts & charts' })).toHaveAttribute(
      'href',
      '/insights',
    )

    fireEvent.click(screen.getByTestId('demo-stream-toggle'))
    expect(onPauseSimulation).toHaveBeenCalledOnce()

    rerender(
      <MemoryRouter>
        <MockDemoControls
          onPauseSimulation={onPauseSimulation}
          onResumeSimulation={onResumeSimulation}
          onSelectTarget={onSelectTarget}
          onTriggerScenario={onTriggerScenario}
          target={target}
          transportStatus="paused"
        />
      </MemoryRouter>,
    )
    expect(screen.getByTestId('demo-trigger-critical')).toBeDisabled()
    expect(screen.getByTestId('demo-trigger-offline')).toBeDisabled()
    fireEvent.click(screen.getByTestId('demo-stream-toggle'))
    expect(onResumeSimulation).toHaveBeenCalledOnce()
  })
})
