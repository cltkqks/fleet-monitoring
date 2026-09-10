import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { createMockFleetApp } from '../app/createMockFleetApp'
import type { FleetApp } from '../store/createFleetApp'
import { FleetAppProvider } from '../store/FleetAppProvider'

const START = Date.UTC(2026, 7, 30, 10, 0, 0)

export function renderWithFleetApp(
  ui: ReactElement,
  options: { app?: FleetApp; path?: string } = {},
) {
  const app =
    options.app ??
    createMockFleetApp({
      seed: 'vitest-app',
      clock: { now: () => START },
    })

  const view = render(
    <FleetAppProvider app={app}>
      {options.path ? <MemoryRouter initialEntries={[options.path]}>{ui}</MemoryRouter> : ui}
    </FleetAppProvider>,
  )

  return { ...view, app }
}
