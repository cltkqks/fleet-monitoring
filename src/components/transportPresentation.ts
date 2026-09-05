import type { FleetTransportStatus } from '../store/fleetStore'

export interface TransportPresentation {
  readonly label: string
  readonly symbol: string
  readonly description: string
}

const TRANSPORT_PRESENTATIONS: Record<FleetTransportStatus, TransportPresentation> = {
  stopped: {
    label: 'Stopped',
    symbol: '×',
    description: 'The mock live stream has not started.',
  },
  connecting: {
    label: 'Connecting',
    symbol: '…',
    description: 'Connecting to the mock live stream.',
  },
  live: {
    label: 'Live',
    symbol: '✓',
    description: 'Receiving the mock live stream normally.',
  },
  paused: {
    label: 'Paused',
    symbol: 'Ⅱ',
    description: 'The mock stream is paused. Last received data is shown.',
  },
  error: {
    label: 'Connection error',
    symbol: '!',
    description: 'The mock live stream cannot be updated. The last snapshot is shown.',
  },
}

export function getTransportPresentation(status: FleetTransportStatus): TransportPresentation {
  return TRANSPORT_PRESENTATIONS[status]
}
