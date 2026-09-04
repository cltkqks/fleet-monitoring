import type { CommunicationStatus, SensorStatus } from '../../domain/fleet'

const communicationLabels: Record<CommunicationStatus, string> = {
  online: '통신 정상',
  degraded: '통신 불안정',
  offline: '통신 끊김',
}

const sensorLabels: Record<SensorStatus, string> = {
  healthy: '정상',
  degraded: '저하',
  failed: '실패',
  unavailable: '불가',
}

export function getCommunicationLabel(status: CommunicationStatus): string {
  return communicationLabels[status]
}

export function getSensorLabel(status: SensorStatus): string {
  return sensorLabels[status]
}

export function formatHeading(degrees: number): string {
  if (!Number.isFinite(degrees)) {
    return '방향 없음'
  }

  return `${degrees.toFixed(0)}°`
}

export function formatCoordinates(latitude: number, longitude: number): string {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return '좌표 없음'
  }

  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
}
