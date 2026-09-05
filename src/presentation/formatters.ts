const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
  timeZone: 'Asia/Seoul',
})

const CLOCK_FORMATTER = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
  timeZone: 'Asia/Seoul',
})

const SHORT_DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'Asia/Seoul',
})

export function formatDateTime(epochMs: number): string {
  return Number.isFinite(epochMs) ? DATE_TIME_FORMATTER.format(epochMs) : 'Unknown'
}

export function formatClock(epochMs: number): string {
  return Number.isFinite(epochMs) ? CLOCK_FORMATTER.format(epochMs) : 'Unknown'
}

export function formatShortDateTime(epochMs: number): string {
  return Number.isFinite(epochMs) ? SHORT_DATE_TIME_FORMATTER.format(epochMs) : 'Unknown'
}

export function formatDateTimeWindow(start: number, end: number): string {
  return `${formatShortDateTime(start)} – ${formatShortDateTime(end)}`
}

export function formatSpeedKph(speedKph: number): string {
  return Number.isFinite(speedKph) ? `${speedKph.toFixed(1)} km/h` : 'No speed'
}

export function formatBatteryPercent(batteryPercent: number, fractionDigits = 0): string {
  return Number.isFinite(batteryPercent)
    ? `${batteryPercent.toFixed(fractionDigits)}%`
    : 'No battery'
}
