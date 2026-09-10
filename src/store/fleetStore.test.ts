import { getFleetInvariantErrors, MAX_ALERTS } from '../domain/invariants'
import type { VehicleId } from '../domain/fleet'
import { MockFleetRepository } from '../repositories/MockFleetRepository'
import { createFleetRuntime, createFleetStore } from './fleetStore'
import {
  selectFleetSummary,
  selectSelectedVehicle,
  selectVehicleDirectory,
} from './selectors'

const START_TIME = Date.UTC(2026, 7, 30, 10, 0, 0)

describe('fleet Zustand store', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('summarizes health and motion independently and preserves selector identity', () => {
    const repository = new MockFleetRepository({
      seed: 'summary',
      clock: { now: () => START_TIME },
    })
    const store = createFleetStore(repository)
    const firstSummary = selectFleetSummary(store.getState())
    const vehicleId = Object.keys(store.getState().domain.vehicles)[0] as VehicleId
    const domainBeforeSelection = store.getState().domain

    store.getState().actions.selectVehicle(vehicleId)
    const secondSummary = selectFleetSummary(store.getState())

    expect(firstSummary.total).toBe(12)
    expect(firstSummary.health).toEqual({ normal: 7, warning: 2, critical: 1, offline: 2 })
    expect(firstSummary.motion.moving + firstSummary.motion.idle).toBe(firstSummary.total)
    expect(secondSummary).toBe(firstSummary)
    expect(store.getState().domain).toBe(domainBeforeSelection)
    expect(selectSelectedVehicle(store.getState())?.id).toBe(vehicleId)
  })

  it('applies repository batches atomically while retaining valid vehicle references', () => {
    let now = START_TIME
    const repository = new MockFleetRepository({
      seed: 'store-events',
      clock: { now: () => now },
    })
    const store = createFleetStore(repository)
    const runtime = createFleetRuntime(store, repository)
    const cleanup = runtime.mount()
    const vehicleId = Object.keys(store.getState().domain.vehicles)[0] as VehicleId
    store.getState().actions.selectVehicle(vehicleId)
    now += 1_000

    repository.triggerScenario({ type: 'critical-alert', vehicleId })
    const operation = store.getState().domain.operations.find((item) => item.status === 'scheduled')
    if (!operation) {
      throw new Error('The scenario must include a scheduled operations item.')
    }
    now += 1_000
    repository.updateOperation(operation.id, 'completed')

    const state = store.getState()
    expect(state.domain.vehicles[vehicleId]?.health).toBe('critical')
    expect(state.domain.alerts.at(-1)?.vehicleId).toBe(vehicleId)
    expect(state.domain.analytics.at(-1)?.healthCounts.critical).toBe(2)
    expect(state.domain.operations.find((item) => item.id === operation.id)?.status).toBe(
      'completed',
    )
    expect(state.ui.selectedVehicleId).toBe(vehicleId)
    expect(getFleetInvariantErrors(state.domain)).toEqual([])
    cleanup()
  })

  it('keeps acknowledge in the UI slice and applies a demo scenario through the store action', () => {
    let now = START_TIME
    const repository = new MockFleetRepository({
      seed: 'acknowledge',
      clock: { now: () => now },
    })
    const store = createFleetStore(repository, { scenarioController: repository })
    const runtime = createFleetRuntime(store, repository)
    const cleanup = runtime.mount()
    const alertId = store.getState().domain.alerts[0]?.id
    const domainBefore = store.getState().domain
    if (!alertId) {
      throw new Error('The scenario must include an alert.')
    }

    store.getState().actions.acknowledgeAlert(alertId)
    expect(store.getState().domain).toBe(domainBefore)
    expect(store.getState().ui.acknowledgedAlertIds).toEqual([alertId])

    now += 500
    store.getState().actions.triggerScenario({ type: 'warning', vehicleId: 'vehicle-01' })
    expect(store.getState().domain.vehicles['vehicle-01']?.health).toBe('warning')
    expect(store.getState().domain.alerts.at(-1)?.vehicleId).toBe('vehicle-01')
    cleanup()
  })

  it('prunes acknowledgement ids when bounded alert history evicts their records', () => {
    let now = START_TIME
    const repository = new MockFleetRepository({
      seed: 'acknowledge-bound',
      clock: { now: () => now },
    })
    const store = createFleetStore(repository, { scenarioController: repository })
    const runtime = createFleetRuntime(store, repository)
    const cleanup = runtime.mount()
    const oldestAlertId = store.getState().domain.alerts[0]?.id
    if (!oldestAlertId) {
      throw new Error('The scenario must include an initial alert.')
    }
    store.getState().actions.acknowledgeAlert(oldestAlertId)

    for (let index = 0; index < MAX_ALERTS; index += 1) {
      now += 1
      repository.triggerScenario({ type: 'warning', vehicleId: 'vehicle-01' })
    }

    expect(store.getState().domain.alerts).toHaveLength(MAX_ALERTS)
    expect(store.getState().domain.alerts.some((alert) => alert.id === oldestAlertId)).toBe(false)
    expect(store.getState().ui.acknowledgedAlertIds).not.toContain(oldestAlertId)
    cleanup()
  })

  it('reference-counts duplicate mounts and removes the listener on final cleanup', () => {
    vi.useFakeTimers()
    vi.setSystemTime(START_TIME)
    const repository = new MockFleetRepository({
      seed: 'strict-mode',
      clock: { now: () => Date.now() },
    })
    const store = createFleetStore(repository)
    const runtime = createFleetRuntime(store, repository)
    const firstCleanup = runtime.mount()
    const secondCleanup = runtime.mount()

    expect(vi.getTimerCount()).toBe(1)
    repository.advanceOneTick()
    expect(store.getState().domain.sequence).toBe(1)

    firstCleanup()
    expect(vi.getTimerCount()).toBe(1)
    repository.advanceOneTick()
    expect(store.getState().domain.sequence).toBe(2)

    secondCleanup()
    secondCleanup()
    expect(vi.getTimerCount()).toBe(0)
    expect(store.getState().transport.status).toBe('stopped')

    repository.advanceOneTick()
    expect(repository.getSnapshot().sequence).toBe(3)
    expect(store.getState().domain.sequence).toBe(2)
  })

  it('pauses and resumes one interval without duplicating the runtime listener', () => {
    vi.useFakeTimers()
    vi.setSystemTime(START_TIME)
    const repository = new MockFleetRepository({
      seed: 'pause-resume',
      clock: { now: () => Date.now() },
    })
    const store = createFleetStore(repository, { scenarioController: repository })
    const runtime = createFleetRuntime(store, repository)
    const cleanup = runtime.mount()
    const directoryBefore = selectVehicleDirectory(store.getState())

    expect(repository.getDiagnostics()).toMatchObject({ running: true, listenerCount: 1 })
    expect(vi.getTimerCount()).toBe(1)
    store.getState().actions.pauseSimulation()
    expect(store.getState().transport.status).toBe('paused')
    expect(repository.getDiagnostics()).toMatchObject({ running: false, listenerCount: 1 })
    expect(vi.getTimerCount()).toBe(0)

    vi.advanceTimersByTime(2_000)
    expect(store.getState().domain.sequence).toBe(0)
    store.getState().actions.resumeSimulation()
    expect(store.getState().transport.status).toBe('live')
    expect(repository.getDiagnostics()).toMatchObject({ running: true, listenerCount: 1 })
    expect(vi.getTimerCount()).toBe(1)

    vi.advanceTimersByTime(1_000)
    expect(store.getState().domain.sequence).toBe(1)
    expect(selectVehicleDirectory(store.getState())).toBe(directoryBefore)
    cleanup()
    expect(repository.getDiagnostics()).toMatchObject({ running: false, listenerCount: 0 })
    expect(vi.getTimerCount()).toBe(0)
  })

  it('keeps transport paused when a command or scenario batch arrives', () => {
    vi.useFakeTimers()
    vi.setSystemTime(START_TIME)
    const repository = new MockFleetRepository({
      seed: 'pause-batch',
      clock: { now: () => Date.now() },
    })
    const store = createFleetStore(repository, { scenarioController: repository })
    const runtime = createFleetRuntime(store, repository)
    const cleanup = runtime.mount()

    store.getState().actions.pauseSimulation()
    expect(store.getState().transport.status).toBe('paused')

    const pausedAt = Date.now()
    store.getState().actions.triggerScenario({ type: 'warning', vehicleId: 'vehicle-01' })
    expect(store.getState().transport.status).toBe('paused')
    expect(store.getState().domain.vehicles['vehicle-01']?.health).toBe('warning')
    expect(store.getState().transport.lastBatchAt).toBe(pausedAt)

    const operation = store.getState().domain.operations.find((item) => item.status === 'scheduled')
    if (!operation) {
      throw new Error('The scenario must include a scheduled operations item.')
    }
    vi.setSystemTime(pausedAt + 1_000)
    store.getState().actions.updateOperation(operation.id, 'in-progress')
    expect(store.getState().transport.status).toBe('paused')
    expect(store.getState().domain.operations.find((item) => item.id === operation.id)?.status).toBe(
      'in-progress',
    )
    expect(store.getState().transport.lastBatchAt).toBe(pausedAt + 1_000)

    const sequenceWhilePaused = store.getState().domain.sequence
    vi.advanceTimersByTime(2_000)
    expect(store.getState().domain.sequence).toBe(sequenceWhilePaused)
    expect(repository.getDiagnostics()).toMatchObject({ running: false, listenerCount: 1 })
    cleanup()
  })

  it('rejects demo triggers and pause when those capabilities are off', () => {
    const repository = new MockFleetRepository({
      seed: 'no-capabilities',
      clock: { now: () => START_TIME },
    })
    const store = createFleetStore(repository, {
      scenarioController: repository,
      capabilities: { demo: false, pauseSimulation: false },
    })

    expect(store.getState().capabilities).toEqual({ demo: false, pauseSimulation: false })
    expect(() =>
      store.getState().actions.triggerScenario({ type: 'warning', vehicleId: 'vehicle-01' }),
    ).toThrow('Demo scenario triggers are not available on this repository.')
    expect(() => store.getState().actions.pauseSimulation()).toThrow(
      'Pause is not available on this repository.',
    )
    expect(() => store.getState().actions.resumeSimulation()).toThrow(
      'Pause is not available on this repository.',
    )
  })
})
