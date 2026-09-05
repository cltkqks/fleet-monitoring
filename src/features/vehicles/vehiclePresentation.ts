import type { CommunicationStatus, SensorStatus } from '../../domain/fleet'

const communicationLabels: Record<CommunicationStatus, string> = {
  online: 'Comms OK',
  degraded: 'Comms degraded',
  offline: 'Comms lost',
}

const sensorLabels: Record<SensorStatus, string> = {
  healthy: 'Healthy',
  degraded: 'Degraded',
  failed: 'Failed',
  unavailable: 'Unavailable',
}

export function getCommunicationLabel(status: CommunicationStatus): string {
  return communicationLabels[status]
}

export function getSensorLabel(status: SensorStatus): string {
  return sensorLabels[status]
}

export function formatHeading(degrees: number): string {
  if (!Number.isFinite(degrees)) {
    return 'No heading'
  }

  return `${degrees.toFixed(0)}°`
}

export function formatCoordinates(latitude: number, longitude: number): string {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return 'No coordinates'
  }

  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
}
