import type { CommunicationStatus, SensorStatus, VehicleCommandHold } from '../../domain/fleet'
import { getCommandLabel } from '../../presentation/commandCatalog'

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

const commandHoldLabels: Record<VehicleCommandHold, string> = {
  none: 'None',
  stopped: getCommandLabel('emergency-stop'),
  returning: 'Returning to depot',
  charging: 'Charging at depot',
}

export function getCommunicationLabel(status: CommunicationStatus): string {
  return communicationLabels[status]
}

export function getSensorLabel(status: SensorStatus): string {
  return sensorLabels[status]
}

export function getCommandHoldLabel(hold: VehicleCommandHold): string {
  return commandHoldLabels[hold]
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
