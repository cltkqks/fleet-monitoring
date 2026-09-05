import { useEffect, useRef, useState } from 'react'
import type { Alert } from '../../domain/fleet'

export const MAX_LIVE_ALERTS = 5

function uniqueById(alerts: readonly Alert[]): Alert[] {
  const seen = new Set<string>()
  const unique: Alert[] = []
  for (const alert of alerts) {
    if (seen.has(alert.id)) {
      continue
    }
    seen.add(alert.id)
    unique.push(alert)
  }
  return unique
}

export function useAnnouncedAlerts(
  alerts: readonly Alert[],
  acknowledgedAlertIds: readonly Alert['id'][] = [],
) {
  const seenIdsRef = useRef<Set<string> | null>(null)
  const [liveAlerts, setLiveAlerts] = useState<readonly Alert[]>([])

  if (seenIdsRef.current === null) {
    seenIdsRef.current = new Set(alerts.map((alert) => alert.id))
  }

  useEffect(() => {
    const seenIds = seenIdsRef.current
    if (!seenIds) {
      return
    }

    const fresh = alerts.filter((alert) => !seenIds.has(alert.id))
    if (fresh.length === 0) {
      return
    }

    seenIdsRef.current = new Set(alerts.map((alert) => alert.id))

    setLiveAlerts((current) =>
      uniqueById([...current, ...fresh]).slice(-MAX_LIVE_ALERTS),
    )
  }, [alerts])

  const acknowledged = new Set(acknowledgedAlertIds)
  const visibleLiveAlerts = liveAlerts.filter((alert) => !acknowledged.has(alert.id))

  const dismiss = (alertId: Alert['id']) => {
    setLiveAlerts((current) => current.filter((alert) => alert.id !== alertId))
  }

  const dismissAll = () => {
    setLiveAlerts([])
  }

  return { liveAlerts: visibleLiveAlerts, dismiss, dismissAll }
}
