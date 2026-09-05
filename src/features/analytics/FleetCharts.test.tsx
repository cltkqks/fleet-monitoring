import { render, screen } from '@testing-library/react'
import { makeAnalyticsSample } from '../../test/vehicleFactory'
import { FleetCharts } from './FleetCharts'

describe('FleetCharts', () => {
  it('renders titles, summary units, and a loading state', () => {
    render(
      <FleetCharts
        samples={[makeAnalyticsSample('analytics-0001')]}
        transportStatus="live"
      />,
    )

    expect(screen.getByRole('heading', { name: 'Fleet analytics' })).toBeInTheDocument()
    expect(screen.getByText('Average battery and average speed time series')).toBeInTheDocument()
    expect(screen.getByTestId('fleet-charts-summary')).toHaveTextContent('%')
    expect(screen.getByTestId('fleet-charts-summary')).toHaveTextContent('km/h')
    expect(screen.getByTestId('fleet-charts')).toHaveAttribute('data-sample-count', '1')
  })

  it('shows empty and loading copy instead of a decorative chart', () => {
    const { rerender } = render(<FleetCharts samples={[]} transportStatus="connecting" />)
    expect(screen.getByTestId('fleet-charts-loading')).toBeInTheDocument()

    rerender(<FleetCharts samples={[]} transportStatus="live" />)
    expect(screen.getByTestId('fleet-charts-empty')).toBeInTheDocument()
  })
})
