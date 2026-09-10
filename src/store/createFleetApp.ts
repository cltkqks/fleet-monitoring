import type { FleetRepository, FleetScenarioController } from '../repositories/FleetRepository'
import {
  createFleetRuntime,
  createFleetStore,
  type FleetRuntime,
  type FleetStore,
  type FleetStoreCapabilities,
} from './fleetStore'

export interface CreateFleetAppOptions {
  readonly repository: FleetRepository
  readonly scenarioController?: FleetScenarioController
  readonly capabilities?: Partial<FleetStoreCapabilities>
  readonly getDiagnostics?: () => unknown
}

export interface FleetApp {
  readonly store: FleetStore
  readonly runtime: FleetRuntime
  readonly capabilities: FleetStoreCapabilities
  readonly repository: FleetRepository
  readonly getDiagnostics?: () => unknown
}

export function createFleetApp(options: CreateFleetAppOptions): FleetApp {
  const capabilities: FleetStoreCapabilities = {
    demo: options.capabilities?.demo ?? Boolean(options.scenarioController),
    pauseSimulation: options.capabilities?.pauseSimulation ?? false,
  }
  const store = createFleetStore(options.repository, {
    scenarioController: capabilities.demo ? options.scenarioController : undefined,
    capabilities,
  })
  const runtime = createFleetRuntime(store, options.repository)

  return {
    store,
    runtime,
    capabilities,
    repository: options.repository,
    getDiagnostics: options.getDiagnostics,
  }
}

export function installFleetAppDiagnostics(app: FleetApp): void {
  if (!import.meta.env.DEV || typeof window === 'undefined' || !app.getDiagnostics) {
    return
  }

  Object.defineProperty(window, '__fleetDiagnostics', {
    configurable: true,
    get: app.getDiagnostics,
  })
}
