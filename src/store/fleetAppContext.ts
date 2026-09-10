import { createContext } from 'react'
import type { FleetApp } from './createFleetApp'

export const FleetAppContext = createContext<FleetApp | null>(null)
