import { getFleetInvariantErrors, MAX_TRAIL_POINTS } from '../domain/invariants'
import type { FleetEventBatch, VehicleId } from '../domain/fleet'
import { MockFleetRepository } from './MockFleetRepository'

const START_TIME = Date.UTC(2026, 7, 30, 9, 0, 0)

describe('MockFleetRepository lifecycle and ticking', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(START_TIME)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('prevents duplicate intervals and stops cleanly', () => {
    const repository = new MockFleetRepository({
      seed: 'lifecycle',
      clock: { now: () => Date.now() },
      intervalMs: 1_000,
    })

    repository.start()
    repository.start()
    expect(repository.isRunning()).toBe(true)
    expect(vi.getTimerCount()).toBe(1)

    vi.advanceTimersByTime(3_000)
    expect(repository.getSnapshot().sequence).toBe(3)

    repository.stop()
    repository.stop()
    expect(repository.isRunning()).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('replaces a running interval when its cadence changes', () => {
    const repository = new MockFleetRepository({
      seed: 'cadence',
      clock: { now: () => Date.now() },
      intervalMs: 1_000,
    })
    repository.start()

    repository.setIntervalMs(500)

    expect(repository.getIntervalMs()).toBe(500)
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(1_500)
    expect(repository.getSnapshot().sequence).toBe(3)
    repository.stop()
  })

  it('unsubscribes idempotently and never calls a cleaned-up listener', () => {
    const repository = new MockFleetRepository({ seed: 'subscription' })
    const listener = vi.fn()
    const unsubscribe = repository.subscribe(listener)

    unsubscribe()
    unsubscribe()
    repository.advanceOneTick()

    expect(listener).not.toHaveBeenCalled()
  })

  it('advances several fake-timer ticks within all bounds', () => {
    const repository = new MockFleetRepository({
      seed: 'many-ticks',
      clock: { now: () => Date.now() },
      intervalMs: 1_000,
    })
    repository.start()

    vi.advanceTimersByTime(8_000)
    const snapshot = repository.getSnapshot()

    expect(snapshot.sequence).toBe(8)
    expect(snapshot.analytics).toHaveLength(9)
    expect(getFleetInvariantErrors(snapshot)).toEqual([])
    expect(
      Object.values(snapshot.vehicles).every(
        (vehicle) =>
          vehicle.telemetry.speedKph >= 0 &&
          vehicle.telemetry.speedKph <= 120 &&
          vehicle.telemetry.batteryPercent >= 0 &&
          vehicle.telemetry.batteryPercent <= 100,
      ),
    ).toBe(true)
  })

  it('does not emit or mutate contradictory telemetry for offline vehicles', () => {
    const repository = new MockFleetRepository({
      seed: 'offline-rule',
      clock: { now: () => Date.now() },
      intervalMs: 1_000,
    })
    const offlineVehicle = Object.values(repository.getSnapshot().vehicles).find(
      (vehicle) => vehicle.health === 'offline',
    )
    if (!offlineVehicle) {
      throw new Error('The scenario must include an offline vehicle.')
    }
    const original = structuredClone(offlineVehicle)
    const batches: FleetEventBatch[] = []
    repository.subscribe((batch) => batches.push(batch))
    repository.start()

    vi.advanceTimersByTime(5_000)
    const current = repository.getSnapshot().vehicles[offlineVehicle.id]
    const offlineUpdates = batches.flatMap((batch) => batch.events).filter(
      (event) => event.type === 'vehicle-updated' && event.vehicle.id === offlineVehicle.id,
    )

    expect(current).toEqual(original)
    expect(offlineUpdates).toEqual([])
    expect(current?.telemetry.speedKph).toBe(0)
    expect(current?.telemetry.communication).toBe('offline')
  })

  it('retains at most 60 ordered positions per vehicle', () => {
    const repository = new MockFleetRepository({
      seed: 'bounded-trails',
      clock: { now: () => Date.now() },
      intervalMs: 1_000,
    })
    const movingVehicle = Object.values(repository.getSnapshot().vehicles).find(
      (vehicle) => vehicle.health === 'normal',
    )
    if (!movingVehicle) {
      throw new Error('The scenario must include a normal vehicle.')
    }
    repository.start()

    vi.advanceTimersByTime(70_000)
    const trail = repository.getSnapshot().trails[movingVehicle.id]

    expect(trail).toHaveLength(MAX_TRAIL_POINTS)
    expect(trail?.at(-1)).toEqual(repository.getSnapshot().vehicles[movingVehicle.id]?.position)
    expect(
      trail?.every(
        (sample, index) => index === 0 || sample.sampledAt > trail[index - 1]!.sampledAt,
      ),
    ).toBe(true)
  })

  it('does not collapse patrol batteries on a short session', () => {
    const repository = new MockFleetRepository({
      seed: 'battery-floor',
      clock: { now: () => Date.now() },
      intervalMs: 1_000,
    })
    const movingVehicle = Object.values(repository.getSnapshot().vehicles).find(
      (vehicle) => vehicle.health === 'normal' && vehicle.commandHold === 'none',
    )
    if (!movingVehicle) {
      throw new Error('The scenario must include a normal patrol vehicle.')
    }
    const startBattery = movingVehicle.telemetry.batteryPercent
    repository.start()

    vi.advanceTimersByTime(70_000)
    const current = repository.getSnapshot().vehicles[movingVehicle.id]

    expect(current?.telemetry.batteryPercent).toBeGreaterThan(startBattery - 0.2)
    expect(current?.telemetry.batteryPercent).toBeLessThanOrEqual(startBattery)
  })
})

describe('MockFleetRepository deterministic demo scenarios', () => {
  it('reproduces multiple ticks with the same seed and injected clock', () => {
    let now = START_TIME
    const clock = { now: () => now }
    const first = new MockFleetRepository({ seed: 'tick-reproduction', clock })
    const second = new MockFleetRepository({ seed: 'tick-reproduction', clock })

    for (let tick = 0; tick < 6; tick += 1) {
      now += 1_000
      first.advanceOneTick()
      second.advanceOneTick()
    }

    expect(first.getSnapshot()).toEqual(second.getSnapshot())
  })

  it('links a warning transition to an alert and analytics sample', () => {
    let now = START_TIME
    const repository = new MockFleetRepository({
      seed: 'warning-trigger',
      clock: { now: () => now },
    })
    const target = Object.values(repository.getSnapshot().vehicles).find(
      (vehicle) => vehicle.health === 'normal',
    )
    if (!target) {
      throw new Error('The scenario must include a normal vehicle.')
    }
    const batches: FleetEventBatch[] = []
    repository.subscribe((batch) => batches.push(batch))
    now += 500

    repository.triggerScenario({ type: 'warning', vehicleId: target.id })

    const lastBatch = batches.at(-1)
    expect(repository.getSnapshot().vehicles[target.id]?.health).toBe('warning')
    expect(lastBatch?.events.map((event) => event.type)).toEqual([
      'vehicle-updated',
      'vehicle-health-changed',
      'alert-raised',
      'analytics-sampled',
    ])
    expect(repository.getSnapshot().alerts.at(-1)?.vehicleId).toBe(target.id)
    expect(repository.getSnapshot().analytics.at(-1)?.healthCounts.warning).toBe(3)
  })

  it('makes an offline trigger atomic and freezes later live samples', () => {
    let now = START_TIME
    const repository = new MockFleetRepository({
      seed: 'offline-trigger',
      clock: { now: () => now },
    })
    const target = Object.values(repository.getSnapshot().vehicles).find(
      (vehicle) => vehicle.health === 'normal',
    )
    if (!target) {
      throw new Error('The scenario must include a normal vehicle.')
    }

    now += 500
    repository.triggerScenario({ type: 'offline', vehicleId: target.id })
    const offlineSnapshot = repository.getSnapshot().vehicles[target.id]
    now += 1_000
    repository.advanceOneTick()

    expect(offlineSnapshot?.health).toBe('offline')
    expect(offlineSnapshot?.motion).toBe('idle')
    expect(offlineSnapshot?.telemetry).toMatchObject({
      speedKph: 0,
      communication: 'offline',
    })
    expect(repository.getSnapshot().vehicles[target.id]).toEqual(offlineSnapshot)
    expect(repository.getSnapshot().alerts.at(-1)?.vehicleId).toBe(target.id)
  })

  it.each([
    ['command-success', 'succeeded'],
    ['command-failure', 'failed'],
  ] as const)('settles the %s trigger through queued and sent states', (trigger, outcome) => {
    let now = START_TIME
    const repository = new MockFleetRepository({
      seed: `scenario-${trigger}`,
      clock: { now: () => now },
    })
    const vehicleId = Object.keys(repository.getSnapshot().vehicles)[0] as VehicleId

    const queued = repository.triggerScenario({ type: trigger, vehicleId })
    expect(queued?.status).toBe('queued')
    expect(repository.getSnapshot().commands.at(-1)?.status).toBe('queued')

    now += 1_000
    repository.advanceOneTick()
    expect(repository.getSnapshot().commands.find((command) => command.id === queued?.id)?.status).toBe(
      'sent',
    )

    now += 1_000
    repository.advanceOneTick()

    const completed = repository.getSnapshot().commands.find(
      (command) => command.id === queued?.id,
    )
    expect(completed?.status).toBe(outcome)
    expect(completed?.vehicleId).toBe(vehicleId)
    expect(completed?.completedAt).toBe(now)
  })

  it('bounds alert, analytics, and command histories during sustained scenarios', () => {
    let now = START_TIME
    const repository = new MockFleetRepository({
      seed: 'bounded-histories',
      clock: { now: () => now },
    })
    const vehicleId = Object.keys(repository.getSnapshot().vehicles)[0] as VehicleId

    for (let index = 0; index < 125; index += 1) {
      now += 1
      repository.triggerScenario({ type: 'warning', vehicleId })
      repository.triggerScenario({ type: 'command-success', vehicleId })
    }
    now += 1_000
    repository.advanceOneTick()
    now += 1_000
    repository.advanceOneTick()

    const snapshot = repository.getSnapshot()
    expect(snapshot.alerts).toHaveLength(100)
    expect(snapshot.analytics).toHaveLength(120)
    expect(snapshot.commands).toHaveLength(50)
    expect(new Set(snapshot.commands.map((command) => command.id)).size).toBe(50)
    expect(snapshot.commands.every((command) => command.status === 'succeeded')).toBe(true)
  })

  it('applies a successful emergency-stop to speed, hold, and alerts, and rejects duplicates', () => {
    let now = START_TIME
    const repository = new MockFleetRepository({
      seed: 'command-stop',
      clock: { now: () => now },
    })
    const vehicleId = 'vehicle-01'
    const before = repository.getSnapshot().vehicles[vehicleId]
    if (!before || before.telemetry.speedKph === 0) {
      throw new Error('The seeded vehicle-01 must be moving before the stop command.')
    }

    const queued = repository.sendCommand({ vehicleId, kind: 'emergency-stop' })
    expect(queued.status).toBe('queued')
    expect(() => repository.sendCommand({ vehicleId, kind: 'reroute' })).toThrow(
      /already in progress/,
    )

    now += 1_000
    repository.advanceOneTick()
    expect(repository.getSnapshot().commands.at(-1)?.status).toBe('sent')

    now += 1_000
    repository.advanceOneTick()
    const snapshot = repository.getSnapshot()
    const stopped = snapshot.vehicles[vehicleId]
    const command = snapshot.commands.find((item) => item.id === queued.id)
    const alert = snapshot.alerts.at(-1)

    expect(command?.status).toBe('succeeded')
    expect(stopped?.commandHold).toBe('stopped')
    expect(stopped?.motion).toBe('idle')
    expect(stopped?.telemetry.speedKph).toBe(0)
    expect(alert?.code).toBe('command-applied')
    expect(alert?.vehicleId).toBe(vehicleId)
    expect(getFleetInvariantErrors(snapshot)).toEqual([])

    now += 1_000
    repository.advanceOneTick()
    expect(repository.getSnapshot().vehicles[vehicleId]?.telemetry.speedKph).toBe(0)
  })

  it('arrives at the depot after return-to-base and then recharges', () => {
    let now = START_TIME
    const repository = new MockFleetRepository({
      seed: 'command-return',
      clock: { now: () => now },
    })
    const vehicleId = 'vehicle-01' as const
    const queued = repository.sendCommand({ vehicleId, kind: 'return-to-base' })

    now += 1_000
    repository.advanceOneTick()
    now += 1_000
    repository.advanceOneTick()

    expect(repository.getSnapshot().commands.find((item) => item.id === queued.id)?.status).toBe(
      'succeeded',
    )
    expect(repository.getSnapshot().vehicles[vehicleId]?.commandHold).toBe('returning')

    let arrived = repository.getSnapshot().vehicles[vehicleId]
    for (let tick = 0; tick < 40; tick += 1) {
      now += 1_000
      repository.advanceOneTick()
      arrived = repository.getSnapshot().vehicles[vehicleId]
      if (arrived?.commandHold === 'charging') {
        break
      }
    }

    expect(arrived?.commandHold).toBe('charging')
    expect(arrived?.motion).toBe('idle')
    expect(arrived?.telemetry.speedKph).toBe(0)
    const batteryOnArrival = arrived?.telemetry.batteryPercent ?? 0

    now += 1_000
    repository.advanceOneTick()
    const charging = repository.getSnapshot().vehicles[vehicleId]

    expect(charging?.commandHold).toBe('charging')
    expect(charging?.telemetry.batteryPercent).toBeGreaterThan(batteryOnArrival)
    expect(getFleetInvariantErrors(repository.getSnapshot())).toEqual([])
  })

  it('restores the fixed demo target to normal before a repeatable incident flow', () => {
    let now = START_TIME
    const repository = new MockFleetRepository({
      seed: 'demo-reset',
      clock: { now: () => now },
    })

    repository.triggerScenario({ type: 'critical-alert', vehicleId: 'vehicle-01' })
    expect(repository.getSnapshot().vehicles['vehicle-01']?.health).toBe('critical')
    now += 1_000
    repository.triggerScenario({ type: 'normal', vehicleId: 'vehicle-01' })
    const restored = repository.getSnapshot().vehicles['vehicle-01']
    expect(restored?.health).toBe('normal')
    expect(restored?.commandHold).toBe('none')
    expect(restored?.telemetry.communication).toBe('online')
    expect(restored?.lastUpdatedAt).toBe(now)
    expect(repository.getSnapshot().analytics.at(-1)?.recordedAt).toBe(now)
  })

  it('fails a command sent to an offline vehicle and rejects unknown operations', () => {
    let now = START_TIME
    const repository = new MockFleetRepository({
      seed: 'command-offline',
      clock: { now: () => now },
    })
    const queued = repository.sendCommand({ vehicleId: 'vehicle-07', kind: 'reroute' })
    now += 1_000
    repository.advanceOneTick()
    now += 1_000
    repository.advanceOneTick()

    const failed = repository.getSnapshot().commands.find((item) => item.id === queued.id)
    expect(failed?.status).toBe('failed')
    expect(repository.getSnapshot().alerts.at(-1)?.code).toBe('command-failed')
    expect(repository.getSnapshot().vehicles['vehicle-07']?.health).toBe('offline')
    expect(() => repository.updateOperation('operation-99', 'completed')).toThrow(/Unknown operation/)
  })
})
