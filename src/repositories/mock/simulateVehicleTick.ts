import type { FleetSnapshot, Vehicle } from '../../domain/fleet'
import {
  advanceDepotCharge,
  advanceReturnToBase,
  drainBattery,
  normalizeHeading,
} from '../../simulation/commandEffects'
import { createSensorHealth } from '../../simulation/fleetScenario'
import type { SeededRandom } from '../../simulation/prng'
import { clamp, round } from './math'

export interface VehicleTickInput {
  readonly vehicle: Vehicle
  readonly sampledAt: number
  readonly tickNumber: number
  readonly intervalMs: number
  readonly serviceArea: FleetSnapshot['serviceArea']
  readonly random: SeededRandom
}

/** Advances one live vehicle for a simulation tick (motion, holds, sensors). */
export function simulateVehicleTick({
  vehicle,
  sampledAt,
  tickNumber,
  intervalMs,
  serviceArea,
  random,
}: VehicleTickInput): Vehicle {
  const sensorVariant = tickNumber + Number(vehicle.id.split('-').at(-1) ?? 0)
  const communication =
    vehicle.health === 'normal'
      ? 'online'
      : vehicle.health === 'warning' && tickNumber % 3 !== 0
        ? 'online'
        : 'degraded'

  if (vehicle.commandHold === 'stopped') {
    return {
      ...vehicle,
      motion: 'idle',
      position: { ...vehicle.position, sampledAt },
      telemetry: {
        ...vehicle.telemetry,
        speedKph: 0,
        communication,
        sampledAt,
      },
      sensors: createSensorHealth(vehicle.health, sampledAt, sensorVariant),
      lastUpdatedAt: sampledAt,
    }
  }

  if (vehicle.commandHold === 'charging') {
    const charging = advanceDepotCharge(vehicle, serviceArea, sampledAt, intervalMs)
    return {
      ...charging,
      telemetry: {
        ...charging.telemetry,
        communication,
        sampledAt,
      },
      sensors: createSensorHealth(charging.health, sampledAt, sensorVariant),
      lastUpdatedAt: sampledAt,
    }
  }

  if (vehicle.commandHold === 'returning') {
    const returning = advanceReturnToBase(vehicle, serviceArea, sampledAt, intervalMs)
    return {
      ...returning,
      telemetry: {
        ...returning.telemetry,
        communication,
        sampledAt,
      },
      sensors: createSensorHealth(returning.health, sampledAt, sensorVariant),
      lastUpdatedAt: sampledAt,
    }
  }

  const intervalHours = intervalMs / 3_600_000
  const speedBounds =
    vehicle.health === 'normal'
      ? ([18, 62] as const)
      : vehicle.health === 'warning'
        ? ([8, 42] as const)
        : ([0, 22] as const)
  const speedKph = round(
    clamp(vehicle.telemetry.speedKph + random.between(-2.8, 2.8), speedBounds[0], speedBounds[1]),
    2,
  )
  let headingDegrees = normalizeHeading(vehicle.position.headingDegrees + random.between(-8, 8))
  const distanceKm = speedKph * intervalHours
  const headingRadians = (headingDegrees * Math.PI) / 180
  let latitude = vehicle.position.latitude + (Math.cos(headingRadians) * distanceKm) / 111.32
  let longitude =
    vehicle.position.longitude +
    (Math.sin(headingRadians) * distanceKm) /
      (111.32 * Math.cos((vehicle.position.latitude * Math.PI) / 180))
  const { bounds } = serviceArea

  if (latitude < bounds.south || latitude > bounds.north) {
    latitude = clamp(latitude, bounds.south, bounds.north)
    headingDegrees = normalizeHeading(180 - headingDegrees)
  }
  if (longitude < bounds.west || longitude > bounds.east) {
    longitude = clamp(longitude, bounds.west, bounds.east)
    headingDegrees = normalizeHeading(360 - headingDegrees)
  }

  return {
    ...vehicle,
    motion: speedKph > 1 ? 'moving' : 'idle',
    position: {
      latitude: round(latitude, 6),
      longitude: round(longitude, 6),
      headingDegrees: normalizeHeading(round(headingDegrees, 2)),
      sampledAt,
    },
    telemetry: {
      speedKph,
      batteryPercent: drainBattery(vehicle.telemetry.batteryPercent, distanceKm),
      communication,
      sampledAt,
    },
    sensors: createSensorHealth(vehicle.health, sampledAt, sensorVariant),
    lastUpdatedAt: sampledAt,
  }
}
