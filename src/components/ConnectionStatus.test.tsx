import { fireEvent, render, screen } from '@testing-library/react'
import { ConnectionStatus } from './ConnectionStatus'

describe('ConnectionStatus', () => {
  it('pauses and resumes the mock stream from the shell', () => {
    const onPauseSimulation = vi.fn()
    const onResumeSimulation = vi.fn()
    const { rerender } = render(
      <ConnectionStatus
        lastBatchAt={Date.UTC(2026, 8, 5, 6, 42, 0)}
        onPauseSimulation={onPauseSimulation}
        onResumeSimulation={onResumeSimulation}
        status="live"
      />,
    )

    expect(screen.getByTestId('connection-status')).toHaveAttribute('data-state', 'live')
    fireEvent.click(screen.getByTestId('stream-toggle'))
    expect(onPauseSimulation).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: 'Pause live' })).toBeInTheDocument()

    rerender(
      <ConnectionStatus
        lastBatchAt={Date.UTC(2026, 8, 5, 6, 42, 0)}
        onPauseSimulation={onPauseSimulation}
        onResumeSimulation={onResumeSimulation}
        status="paused"
      />,
    )
    expect(screen.getByTestId('connection-status')).toHaveAttribute('data-state', 'paused')
    fireEvent.click(screen.getByRole('button', { name: 'Resume live' }))
    expect(onResumeSimulation).toHaveBeenCalledOnce()
  })

  it('hides the stream toggle while connecting', () => {
    render(<ConnectionStatus onPauseSimulation={() => {}} onResumeSimulation={() => {}} status="connecting" />)

    expect(screen.getByTestId('connection-status')).toHaveAttribute('data-state', 'connecting')
    expect(screen.queryByTestId('stream-toggle')).not.toBeInTheDocument()
  })
})
