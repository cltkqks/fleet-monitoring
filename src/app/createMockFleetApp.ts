import {
  MockFleetRepository,
  type MockFleetRepositoryOptions,
} from '../repositories/MockFleetRepository'
import { createFleetApp, type CreateFleetAppOptions, type FleetApp } from '../store/createFleetApp'

export function createMockFleetApp(
  options: MockFleetRepositoryOptions & Pick<CreateFleetAppOptions, 'capabilities'> = {},
): FleetApp {
  const { capabilities, ...repositoryOptions } = options
  const repository = new MockFleetRepository(repositoryOptions)
  const resolvedCapabilities = {
    demo: true,
    pauseSimulation: true,
    ...capabilities,
  }

  return createFleetApp({
    repository,
    scenarioController: resolvedCapabilities.demo ? repository : undefined,
    capabilities: resolvedCapabilities,
    getDiagnostics: () => repository.getDiagnostics(),
  })
}
