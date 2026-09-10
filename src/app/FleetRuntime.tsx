import { useEffect } from 'react'
import { useFleetApp } from '../store/fleetStore'

export function FleetRuntime() {
  const { runtime } = useFleetApp()
  useEffect(() => runtime.mount(), [runtime])
  return null
}
