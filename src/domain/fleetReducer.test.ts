import type {
  Alert,
  AnalyticsSample,
  FleetDomainEvent,
  FleetEventBatch,
  VehicleCommand,
} from './fleet'
import { applyFleetEventBatch } from './fleetReducer'
import {
  MAX_ALERTS,
  MAX_ANALYTICS_SAMPLES,
  MAX_COMMANDS,
  MAX_TRAIL_POINTS,
} from './invariants'
import { createFleetScenario } from '../simulation/fleetScenario'
import { makeAlert, makeAnalyticsSample } from '../test/vehicleFactory'

const START = Date.UTC(2026, 7, 30, 10, 0, 0)

function batch(events: readonly FleetDomainEvent[], occurredAt = START + 1_000): FleetEventBatch {
  return { id: 'batch-test', occurredAt, events }
}

describe('fleet event reducer', () => {
  it('applies a linked event batch atomically without mutating the previous snapshot', () => {
    const snapshot = createFleetScenario({ seed: 'reducer-batch', now: START })
    const current = snapshot.vehicles['vehicle-01']!
    const vehicle = {
      ...current,
      health: 'critical' as const,
      position: {
        ...current.position,
        latitude: current.position.latitude + 0.001,
        sampledAt: START + 1_000,
      },
      telemetry: { ...current.telemetry, sampledAt: START + 1_000 },
      sensors: { ...current.sensors, checkedAt: START + 1_000 },
      lastUpdatedAt: START + 1_000,
    }
    const alert = makeAlert('alert-linked', {
      vehicleId: vehicle.id,
      priority: 'critical',
      code: 'health-critical',
      occurredAt: START + 1_000,
    })
    const analytics = makeAnalyticsSample('analytics-linked', {
      recordedAt: START + 1_000,
      healthCounts: { normal: 6, warning: 2, critical: 2, offline: 2 },
    })
    const result = applyFleetEventBatch(
      snapshot,
      batch([
        {
          id: 'event-vehicle',
          type: 'vehicle-updated',
          cause: 'scenario',
          vehicle,
          occurredAt: START + 1_000,
        },
        {
          id: 'event-health',
          type: 'vehicle-health-changed',
          vehicleId: vehicle.id,
          previousHealth: current.health,
          health: vehicle.health,
          occurredAt: START + 1_000,
        },
        { id: 'event-alert', type: 'alert-raised', alert, occurredAt: START + 1_000 },
        {
          id: 'event-analytics',
          type: 'analytics-sampled',
          sample: analytics,
          occurredAt: START + 1_000,
        },
      ]),
    )

    expect(result.sequence).toBe(snapshot.sequence + 1)
    expect(result.asOf).toBe(START + 1_000)
    expect(result.vehicles[vehicle.id]).toBe(vehicle)
    expect(result.trails[vehicle.id]).toHaveLength((snapshot.trails[vehicle.id]?.length ?? 0) + 1)
    expect(result.alerts.at(-1)).toBe(alert)
    expect(result.analytics.at(-1)).toBe(analytics)
    expect(snapshot.vehicles[vehicle.id]).toBe(current)
    expect(snapshot.alerts).not.toContain(alert)
  })

  it('caps every retained collection and keeps the newest values', () => {
    const snapshot = createFleetScenario({ seed: 'reducer-bounds', now: START })
    const vehicle = snapshot.vehicles['vehicle-01']!
    const alerts: Alert[] = Array.from({ length: MAX_ALERTS + 5 }, (_, index) =>
      makeAlert(`alert-bound-${String(index).padStart(4, '0')}`, { occurredAt: START + index }),
    )
    const analytics: AnalyticsSample[] = Array.from(
      { length: MAX_ANALYTICS_SAMPLES + 5 },
      (_, index) =>
        makeAnalyticsSample(`analytics-bound-${String(index).padStart(4, '0')}`, {
          recordedAt: START + index,
        }),
    )
    const commands: VehicleCommand[] = Array.from({ length: MAX_COMMANDS + 5 }, (_, index) => ({
      id: `command-bound-${String(index).padStart(4, '0')}`,
      vehicleId: vehicle.id,
      kind: 'reroute',
      risk: 'low',
      status: 'succeeded',
      requestedAt: START + index,
      completedAt: START + index + 1,
    }))
    const events: FleetDomainEvent[] = [
      ...alerts.map((alert, index) => ({
        id: `event-alert-${index}` as const,
        type: 'alert-raised' as const,
        alert,
        occurredAt: alert.occurredAt,
      })),
      ...analytics.map((sample, index) => ({
        id: `event-analytics-${index}` as const,
        type: 'analytics-sampled' as const,
        sample,
        occurredAt: sample.recordedAt,
      })),
      ...commands.map((command, index) => ({
        id: `event-command-${index}` as const,
        type: 'command-status-changed' as const,
        command,
        occurredAt: command.completedAt!,
      })),
    ]
    let result = applyFleetEventBatch(snapshot, batch(events, START + 10_000))

    for (let index = 0; index < MAX_TRAIL_POINTS + 5; index += 1) {
      const sampledAt = START + 20_000 + index
      const updated = {
        ...result.vehicles[vehicle.id]!,
        position: {
          ...result.vehicles[vehicle.id]!.position,
          latitude: vehicle.position.latitude + (index + 1) / 100_000,
          sampledAt,
        },
        telemetry: { ...result.vehicles[vehicle.id]!.telemetry, sampledAt },
        sensors: { ...result.vehicles[vehicle.id]!.sensors, checkedAt: sampledAt },
        lastUpdatedAt: sampledAt,
      }
      result = applyFleetEventBatch(
        result,
        batch(
          [
            {
              id: `event-trail-${index}`,
              type: 'vehicle-updated',
              cause: 'tick',
              vehicle: updated,
              occurredAt: sampledAt,
            },
          ],
          sampledAt,
        ),
      )
    }

    expect(result.alerts).toHaveLength(MAX_ALERTS)
    expect(result.alerts.at(-1)).toBe(alerts.at(-1))
    expect(result.analytics).toHaveLength(MAX_ANALYTICS_SAMPLES)
    expect(result.analytics.at(-1)).toBe(analytics.at(-1))
    expect(result.commands).toHaveLength(MAX_COMMANDS)
    expect(result.commands.at(-1)).toBe(commands.at(-1))
    expect(result.trails[vehicle.id]).toHaveLength(MAX_TRAIL_POINTS)
    expect(result.trails[vehicle.id]?.at(-1)?.sampledAt).toBe(START + 20_000 + MAX_TRAIL_POINTS + 4)
  })

  it('upserts command status and operation state without duplicate records', () => {
    const snapshot = createFleetScenario({ seed: 'reducer-upsert', now: START })
    const operation = snapshot.operations[0]!
    const queued: VehicleCommand = {
      id: 'command-upsert',
      vehicleId: operation.vehicleId,
      kind: 'emergency-stop',
      risk: 'high',
      status: 'queued',
      requestedAt: START,
    }
    const sent: VehicleCommand = { ...queued, status: 'sent' }
    const updatedOperation = { ...operation, status: 'completed' as const, updatedAt: START + 1_000 }
    const result = applyFleetEventBatch(
      snapshot,
      batch([
        {
          id: 'event-command-queued',
          type: 'command-status-changed',
          command: queued,
          occurredAt: START,
        },
        {
          id: 'event-command-sent',
          type: 'command-status-changed',
          command: sent,
          occurredAt: START + 1_000,
        },
        {
          id: 'event-operation',
          type: 'operations-item-updated',
          item: updatedOperation,
          occurredAt: START + 1_000,
        },
      ]),
    )

    expect(result.commands).toEqual([sent])
    expect(result.operations).toHaveLength(snapshot.operations.length)
    expect(result.operations.find((item) => item.id === operation.id)).toBe(updatedOperation)
  })
})
