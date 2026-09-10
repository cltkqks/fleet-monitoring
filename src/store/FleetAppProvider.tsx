import type { PropsWithChildren } from 'react'
import type { FleetApp } from './createFleetApp'
import { FleetAppContext } from './fleetAppContext'

export function FleetAppProvider({ app, children }: PropsWithChildren<{ app: FleetApp }>) {
  return <FleetAppContext.Provider value={app}>{children}</FleetAppContext.Provider>
}
