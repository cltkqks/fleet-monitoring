import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { makeVehicle } from '../../test/vehicleFactory'
import { MockDemoControls } from './MockDemoControls'

describe('MockDemoControls', () => {
  it('targets one vehicle with explicit Mock steps and exposes pause/resume', () => {
    const target = makeVehicle('vehicle-01', { displayName: '해담 01' })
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

    expect(screen.getByText('데모 전용 · Mock')).toBeInTheDocument()
    expect(screen.getByText('실서비스 아님')).toBeInTheDocument()
    expect(screen.getByTestId('demo-target-status')).toHaveTextContent('해담 01 (vehicle-01)')
    fireEvent.click(screen.getByTestId('demo-prepare-normal'))
    fireEvent.click(screen.getByTestId('demo-trigger-warning'))
    fireEvent.click(screen.getByTestId('demo-trigger-critical'))
    expect(onSelectTarget).toHaveBeenCalledTimes(3)
    expect(onTriggerScenario).toHaveBeenNthCalledWith(1, { type: 'normal', vehicleId: 'vehicle-01' })
    expect(onTriggerScenario).toHaveBeenNthCalledWith(2, { type: 'warning', vehicleId: 'vehicle-01' })
    expect(onTriggerScenario).toHaveBeenNthCalledWith(3, {
      type: 'critical-alert',
      vehicleId: 'vehicle-01',
    })
    expect(screen.getByRole('link', { name: '4 알림·차트 확인' })).toHaveAttribute(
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
    fireEvent.click(screen.getByTestId('demo-stream-toggle'))
    expect(onResumeSimulation).toHaveBeenCalledOnce()
  })
})
