import { MockFleetRepository } from '../repositories/MockFleetRepository'
import { createMockFleetApp } from '../app/createMockFleetApp'
import { createFleetApp, installFleetAppDiagnostics } from './createFleetApp'

const START = Date.UTC(2026, 7, 30, 10, 0, 0)

describe('createFleetApp', () => {
  afterEach(() => {
    if ('__fleetDiagnostics' in window) {
      delete window.__fleetDiagnostics
    }
  })

  it('composes an injectable store and runtime without mock demo or pause', () => {
    const repository = new MockFleetRepository({
      seed: 'adapter-swap',
      clock: { now: () => START },
    })
    const app = createFleetApp({ repository })

    expect(app.repository).toBe(repository)
    expect(app.capabilities).toEqual({ demo: false, pauseSimulation: false })
    expect(app.store.getState().capabilities).toEqual({ demo: false, pauseSimulation: false })
    expect(() =>
      app.store.getState().actions.triggerScenario({ type: 'normal', vehicleId: 'vehicle-01' }),
    ).toThrow('Demo scenario triggers are not available on this repository.')
  })

  it('lets the mock factory opt into demo, pause, and diagnostics', () => {
    const app = createMockFleetApp({
      seed: 'mock-factory',
      clock: { now: () => START },
    })
    const cleanup = app.runtime.mount()

    expect(app.capabilities).toEqual({ demo: true, pauseSimulation: true })
    app.store.getState().actions.triggerScenario({ type: 'warning', vehicleId: 'vehicle-01' })
    expect(app.store.getState().domain.vehicles['vehicle-01']?.health).toBe('warning')
    app.store.getState().actions.pauseSimulation()
    expect(app.store.getState().transport.status).toBe('paused')

    installFleetAppDiagnostics(app)
    expect(window.__fleetDiagnostics).toMatchObject({ running: false, listenerCount: 1 })
    cleanup()
  })

  it('can hide mock demo on the mock factory without editing the store module', () => {
    const app = createMockFleetApp({
      seed: 'hidden-demo',
      clock: { now: () => START },
      capabilities: { demo: false },
    })

    expect(app.capabilities).toEqual({ demo: false, pauseSimulation: true })
    expect(() =>
      app.store.getState().actions.triggerScenario({ type: 'offline', vehicleId: 'vehicle-01' }),
    ).toThrow('Demo scenario triggers are not available on this repository.')
  })
})
