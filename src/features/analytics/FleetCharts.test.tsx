import { fireEvent, render, screen } from '@testing-library/react'
import { makeAnalyticsSample } from '../../test/vehicleFactory'
import { FleetCharts } from './FleetCharts'

const sample = makeAnalyticsSample('analytics-0001', {
  vehicles: [
    { vehicleId: 'vehicle-01', batteryPercent: 88, speedKph: 32 },
    { vehicleId: 'vehicle-05', batteryPercent: 12, speedKph: 4 },
  ],
})

describe('FleetCharts', () => {
  it('renders titles, summary units, and a loading state', () => {
    render(
      <FleetCharts
        samples={[sample]}
        transportStatus="live"
        vehicles={[
          { id: 'vehicle-01', displayName: 'Haedam 01' },
          { id: 'vehicle-05', displayName: 'Haedam 05' },
        ]}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Fleet analytics' })).toBeInTheDocument()
    expect(screen.getByText('Average battery and average speed time series')).toBeInTheDocument()
    expect(screen.getByText('Battery by vehicle from the latest sample')).toBeInTheDocument()
    expect(screen.getByTestId('fleet-charts-summary')).toHaveTextContent('%')
    expect(screen.getByTestId('fleet-charts-summary')).toHaveTextContent('km/h')
    expect(screen.getByTestId('fleet-charts')).toHaveAttribute('data-sample-count', '1')
    expect(screen.getByTestId('fleet-charts')).toHaveAttribute('data-window', '2m')
  })

  it('changes the chart window and overlays a selected vehicle', () => {
    const onSelectVehicle = vi.fn()
    render(
      <FleetCharts
        onSelectVehicle={onSelectVehicle}
        samples={[sample]}
        selectedVehicleId="vehicle-01"
        transportStatus="live"
        vehicles={[
          { id: 'vehicle-01', displayName: 'Haedam 01' },
          { id: 'vehicle-05', displayName: 'Haedam 05' },
        ]}
      />,
    )

    expect(screen.getByText('Average battery and speed vs Haedam 01')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('chart-window-30s'))
    expect(screen.getByTestId('fleet-charts')).toHaveAttribute('data-window', '30s')
    fireEvent.change(screen.getByTestId('chart-vehicle-select'), { target: { value: 'vehicle-05' } })
    expect(onSelectVehicle).toHaveBeenCalledWith('vehicle-05')
  })

  it('shows empty and loading copy instead of a decorative chart', () => {
    const { rerender } = render(<FleetCharts samples={[]} transportStatus="connecting" />)
    expect(screen.getByTestId('fleet-charts-loading')).toBeInTheDocument()

    rerender(<FleetCharts samples={[]} transportStatus="live" />)
    expect(screen.getByTestId('fleet-charts-empty')).toBeInTheDocument()
  })
})

