import type { FleetTransportStatus } from '../store/fleetStore'

export interface TransportPresentation {
  readonly label: string
  readonly symbol: string
  readonly description: string
}

const TRANSPORT_PRESENTATIONS: Record<FleetTransportStatus, TransportPresentation> = {
  stopped: {
    label: '중지됨',
    symbol: '×',
    description: 'Mock 실시간 스트림이 시작되지 않았습니다.',
  },
  connecting: {
    label: '연결 중',
    symbol: '…',
    description: 'Mock 실시간 스트림에 연결하고 있습니다.',
  },
  live: {
    label: '정상',
    symbol: '✓',
    description: 'Mock 실시간 스트림을 정상 수신 중입니다.',
  },
  paused: {
    label: '일시 중지',
    symbol: 'Ⅱ',
    description: 'Mock 스트림이 일시 중지되어 마지막 수신 데이터를 표시합니다.',
  },
  error: {
    label: '연결 오류',
    symbol: '!',
    description: 'Mock 실시간 스트림을 갱신할 수 없어 마지막 스냅샷을 표시합니다.',
  },
}

export function getTransportPresentation(status: FleetTransportStatus): TransportPresentation {
  return TRANSPORT_PRESENTATIONS[status]
}
