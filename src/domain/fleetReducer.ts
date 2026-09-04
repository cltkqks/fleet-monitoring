import {
  MAX_ALERTS,
  MAX_ANALYTICS_SAMPLES,
  MAX_COMMANDS,
  MAX_TRAIL_POINTS,
} from './invariants'
import type {
  FleetDomainEvent,
  FleetEventBatch,
  FleetSnapshot,
  PositionSample,
  VehicleId,
} from './fleet'

function appendBounded<T>(items: readonly T[], item: T, maximum: number): readonly T[] {
  const next = [...items, item]
  return next.length > maximum ? next.slice(next.length - maximum) : next
}

function replaceById<T extends { readonly id: string }>(items: readonly T[], item: T): readonly T[] {
  const index = items.findIndex((candidate) => candidate.id === item.id)
  if (index === -1) {
    return [...items, item]
  }

  return items.map((candidate, candidateIndex) => (candidateIndex === index ? item : candidate))
}

function upsertBounded<T extends { readonly id: string }>(
  items: readonly T[],
  item: T,
  maximum: number,
): readonly T[] {
  return appendBounded(
    items.filter((candidate) => candidate.id !== item.id),
    item,
    maximum,
  )
}

function positionsDiffer(left: PositionSample | undefined, right: PositionSample) {
  return left?.latitude !== right.latitude || left.longitude !== right.longitude
}

export function reduceFleetEvents(
  snapshot: FleetSnapshot,
  events: readonly FleetDomainEvent[],
): FleetSnapshot {
  return events.reduce<FleetSnapshot>((current, event) => {
    switch (event.type) {
      case 'vehicle-updated': {
        const vehicleId = event.vehicle.id
        const currentTrail = current.trails[vehicleId] ?? []
        const shouldAppendTrail =
          event.vehicle.health !== 'offline' &&
          positionsDiffer(currentTrail.at(-1), event.vehicle.position)

        return {
          ...current,
          vehicles: { ...current.vehicles, [vehicleId]: event.vehicle },
          trails: shouldAppendTrail
            ? {
                ...current.trails,
                [vehicleId]: appendBounded(
                  currentTrail,
                  event.vehicle.position,
                  MAX_TRAIL_POINTS,
                ),
              }
            : current.trails,
        }
      }
      case 'alert-raised':
        return {
          ...current,
          alerts: appendBounded(current.alerts, event.alert, MAX_ALERTS),
        }
      case 'analytics-sampled':
        return {
          ...current,
          analytics: appendBounded(
            current.analytics,
            event.sample,
            MAX_ANALYTICS_SAMPLES,
          ),
        }
      case 'command-status-changed':
        return {
          ...current,
          commands: upsertBounded(current.commands, event.command, MAX_COMMANDS),
        }
      case 'operations-item-updated':
        return {
          ...current,
          operations: replaceById(current.operations, event.item),
        }
      case 'vehicle-health-changed':
        return current
    }
  }, snapshot)
}

export function applyFleetEventBatch(
  snapshot: FleetSnapshot,
  batch: FleetEventBatch,
): FleetSnapshot {
  const reduced = reduceFleetEvents(snapshot, batch.events)

  return {
    ...reduced,
    sequence: snapshot.sequence + 1,
    asOf: batch.occurredAt,
  }
}

export function createTrailRecord(
  entries: readonly [VehicleId, readonly PositionSample[]][],
): Readonly<Record<VehicleId, readonly PositionSample[]>> {
  return Object.fromEntries(entries) as Record<VehicleId, readonly PositionSample[]>
}
