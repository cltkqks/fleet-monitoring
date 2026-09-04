import type {
  HealthCounts,
  MotionStatus,
  PositionSample,
  Vehicle,
  VehicleId,
  VehicleIdentity,
} from '../domain/fleet'
import type { FleetStoreState } from './fleetStore'

const EMPTY_TRAIL: readonly PositionSample[] = []

export interface FleetSummary {
  readonly total: number
  readonly health: HealthCounts
  readonly motion: Readonly<Record<MotionStatus, number>>
}

export const EMPTY_FLEET_SUMMARY: FleetSummary = {
  total: 0,
  health: { normal: 0, warning: 0, critical: 0, offline: 0 },
  motion: { moving: 0, idle: 0 },
}

const vehiclesCache = new WeakMap<
  FleetStoreState['domain']['vehicles'],
  readonly Vehicle[]
>()
const summaryCache = new WeakMap<FleetStoreState['domain']['vehicles'], FleetSummary>()
let vehicleDirectorySignature = ''
let vehicleDirectoryCache: readonly VehicleIdentity[] = []

export function selectVehicles(state: FleetStoreState): readonly Vehicle[] {
  const vehicleRecord = state.domain.vehicles
  const cached = vehiclesCache.get(vehicleRecord)
  if (cached) {
    return cached
  }

  const vehicles = Object.values(vehicleRecord)
  vehiclesCache.set(vehicleRecord, vehicles)
  return vehicles
}

export function selectVehicleDirectory(state: FleetStoreState): readonly VehicleIdentity[] {
  const directory = Object.values(state.domain.vehicles)
    .map(({ id, displayName }) => ({ id, displayName }))
    .sort((left, right) => left.id.localeCompare(right.id))
  const signature = directory.map(({ id, displayName }) => `${id}:${displayName}`).join('|')
  if (signature === vehicleDirectorySignature) {
    return vehicleDirectoryCache
  }
  vehicleDirectorySignature = signature
  vehicleDirectoryCache = directory
  return vehicleDirectoryCache
}

export function selectFleetSummary(state: FleetStoreState): FleetSummary {
  const vehicleRecord = state.domain.vehicles
  const cached = summaryCache.get(vehicleRecord)
  if (cached) {
    return cached
  }

  const summary = Object.values(vehicleRecord).reduce<FleetSummary>(
    (current, vehicle) => ({
      total: current.total + 1,
      health: {
        ...current.health,
        [vehicle.health]: current.health[vehicle.health] + 1,
      },
      motion: {
        ...current.motion,
        [vehicle.motion]: current.motion[vehicle.motion] + 1,
      },
    }),
    {
      total: 0,
      health: { normal: 0, warning: 0, critical: 0, offline: 0 },
      motion: { moving: 0, idle: 0 },
    },
  )
  summaryCache.set(vehicleRecord, summary)
  return summary
}

export const selectSelectedVehicle = (state: FleetStoreState) => {
  const selectedId = state.ui.selectedVehicleId
  return selectedId ? state.domain.vehicles[selectedId] : undefined
}

export const selectVehicleById = (vehicleId: VehicleId) => (state: FleetStoreState) =>
  state.domain.vehicles[vehicleId]

export const selectSelectedVehicleId = (state: FleetStoreState) => state.ui.selectedVehicleId

export const selectSelectedTrail = (state: FleetStoreState): readonly PositionSample[] => {
  const selectedId = state.ui.selectedVehicleId
  if (!selectedId) {
    return EMPTY_TRAIL
  }

  return state.domain.trails[selectedId] ?? EMPTY_TRAIL
}

export const selectServiceArea = (state: FleetStoreState) => state.domain.serviceArea

export const selectAlerts = (state: FleetStoreState) => state.domain.alerts
export const selectAcknowledgedAlertIds = (state: FleetStoreState) =>
  state.ui.acknowledgedAlertIds
export const selectAnalytics = (state: FleetStoreState) => state.domain.analytics
export const selectCommands = (state: FleetStoreState) => state.domain.commands
export const selectOperations = (state: FleetStoreState) => state.domain.operations
export const selectTransport = (state: FleetStoreState) => state.transport
export const selectTransportStatus = (state: FleetStoreState) => state.transport.status
export const selectLastBatchAt = (state: FleetStoreState) => state.transport.lastBatchAt
