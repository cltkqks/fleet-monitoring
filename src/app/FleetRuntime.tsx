import { useEffect } from 'react'
import { fleetRuntime } from '../store/fleetStore'

export function FleetRuntime() {
  useEffect(() => fleetRuntime.mount(), [])
  return null
}
