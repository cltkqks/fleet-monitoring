import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { makeAlert, makeVehicle } from '../../test/vehicleFactory'
import { LiveAlertBanner } from './LiveAlertBanner'
import { MAX_LIVE_ALERTS } from './useAnnouncedAlerts'

const vehicles = [makeVehicle('vehicle-01'), makeVehicle('vehicle-05', { health: 'critical' })]

describe('LiveAlertBanner', () => {
  it('does not announce snapshot alerts, then shows a new event once', async () => {
    const initial = [makeAlert('alert-initial-01', { priority: 'info', code: 'status-info' })]
    const onSelectVehicle = vi.fn()
    const { rerender } = render(
      <MemoryRouter>
        <LiveAlertBanner alerts={initial} onSelectVehicle={onSelectVehicle} vehicles={vehicles} />
      </MemoryRouter>,
    )

    expect(screen.getByTestId('live-alert-banner')).toHaveAttribute('data-live-count', '0')
    expect(screen.getByTestId('live-alert-banner')).toHaveAttribute('data-idle', 'true')
    expect(screen.getByText(/No new live alerts/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Alert history' })).toBeInTheDocument()
    expect(screen.queryByText(/Review history on the insights screen/)).not.toBeInTheDocument()

    const next = [
      ...initial,
      makeAlert('alert-0002', {
        vehicleId: 'vehicle-05',
        priority: 'critical',
        code: 'health-critical',
        message: 'Haedam 05 reported a critical fault.',
        occurredAt: Date.UTC(2026, 7, 30, 10, 0, 1),
      }),
    ]

    rerender(
      <MemoryRouter>
        <LiveAlertBanner alerts={next} onSelectVehicle={onSelectVehicle} vehicles={vehicles} />
      </MemoryRouter>,
    )
    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByTestId('live-alert-banner')).toHaveAttribute('data-live-count', '1')
    expect(screen.getByTestId('live-alert-banner')).toHaveAttribute('data-idle', 'false')
    expect(screen.getByTestId('live-alert-item-alert-0002')).toBeInTheDocument()
    expect(screen.getByText('Critical')).toBeInTheDocument()
    expect(screen.getAllByTestId(/live-alert-item-/)).toHaveLength(1)

    rerender(
      <MemoryRouter>
        <LiveAlertBanner alerts={next} onSelectVehicle={onSelectVehicle} vehicles={vehicles} />
      </MemoryRouter>,
    )
    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getAllByTestId(/live-alert-item-/)).toHaveLength(1)
  })

  it('hides a live alert after it is acknowledged', async () => {
    const initial = [makeAlert('alert-initial-01', { priority: 'info', code: 'status-info' })]
    const next = [
      ...initial,
      makeAlert('alert-0002', {
        vehicleId: 'vehicle-05',
        priority: 'critical',
        code: 'health-critical',
        occurredAt: Date.UTC(2026, 7, 30, 10, 0, 1),
      }),
    ]
    const { rerender } = render(
      <MemoryRouter>
        <LiveAlertBanner
          acknowledgedAlertIds={[]}
          alerts={initial}
          onSelectVehicle={vi.fn()}
          vehicles={vehicles}
        />
      </MemoryRouter>,
    )

    rerender(
      <MemoryRouter>
        <LiveAlertBanner
          acknowledgedAlertIds={[]}
          alerts={next}
          onSelectVehicle={vi.fn()}
          vehicles={vehicles}
        />
      </MemoryRouter>,
    )
    await act(async () => {
      await Promise.resolve()
    })
    expect(screen.getByTestId('live-alert-banner')).toHaveAttribute('data-live-count', '1')

    rerender(
      <MemoryRouter>
        <LiveAlertBanner
          acknowledgedAlertIds={['alert-0002']}
          alerts={next}
          onSelectVehicle={vi.fn()}
          vehicles={vehicles}
        />
      </MemoryRouter>,
    )
    expect(screen.getByTestId('live-alert-banner')).toHaveAttribute('data-live-count', '0')
  })

  it('bounds the live queue while retaining the newest event and full history input', async () => {
    const initial = [makeAlert('alert-initial-01', { priority: 'info', code: 'status-info' })]
    const { rerender } = render(
      <MemoryRouter>
        <LiveAlertBanner alerts={initial} onSelectVehicle={vi.fn()} vehicles={vehicles} />
      </MemoryRouter>,
    )
    const fresh = Array.from({ length: MAX_LIVE_ALERTS + 3 }, (_, index) =>
      makeAlert(`alert-live-${index}`, {
        vehicleId: 'vehicle-05',
        priority: index % 2 === 0 ? 'warning' : 'critical',
        occurredAt: Date.UTC(2026, 7, 30, 10, 0, index + 1),
      }),
    )

    rerender(
      <MemoryRouter>
        <LiveAlertBanner
          alerts={[...initial, ...fresh]}
          onSelectVehicle={vi.fn()}
          vehicles={vehicles}
        />
      </MemoryRouter>,
    )
    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByTestId('live-alert-banner')).toHaveAttribute(
      'data-live-count',
      String(MAX_LIVE_ALERTS),
    )
    expect(screen.getByTestId(`live-alert-item-${fresh.at(-1)?.id}`)).toBeInTheDocument()
    expect(screen.getByText(`+${MAX_LIVE_ALERTS - 1}`)).toBeInTheDocument()
  })

  it('hides the alert-history link on the insights route while idle', () => {
    render(
      <MemoryRouter initialEntries={['/insights']}>
        <LiveAlertBanner
          alerts={[makeAlert('alert-initial-01', { priority: 'info', code: 'status-info' })]}
          onSelectVehicle={vi.fn()}
          vehicles={vehicles}
        />
      </MemoryRouter>,
    )

    expect(screen.getByTestId('live-alert-banner')).toHaveAttribute('data-idle', 'true')
    expect(screen.queryByRole('link', { name: 'Alert history' })).not.toBeInTheDocument()
  })
})
