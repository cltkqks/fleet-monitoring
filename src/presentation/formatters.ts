const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
  timeZone: 'Asia/Seoul',
})

const CLOCK_FORMATTER = new Intl.DateTimeFormat('ko-KR', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
  timeZone: 'Asia/Seoul',
})

const SHORT_DATE_TIME_FORMATTER = new Intl.DateTimeFormat('ko-KR', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'Asia/Seoul',
})

export function formatDateTime(epochMs: number): string {
  return Number.isFinite(epochMs) ? DATE_TIME_FORMATTER.format(epochMs) : '알 수 없음'
}

export function formatClock(epochMs: number): string {
  return Number.isFinite(epochMs) ? CLOCK_FORMATTER.format(epochMs) : '알 수 없음'
}

export function formatShortDateTime(epochMs: number): string {
  return Number.isFinite(epochMs) ? SHORT_DATE_TIME_FORMATTER.format(epochMs) : '알 수 없음'
}

export function formatDateTimeWindow(start: number, end: number): string {
  return `${formatShortDateTime(start)} – ${formatShortDateTime(end)}`
}

export function formatSpeedKph(speedKph: number): string {
  return Number.isFinite(speedKph) ? `${speedKph.toFixed(1)} km/h` : '속도 없음'
}

export function formatBatteryPercent(batteryPercent: number, fractionDigits = 0): string {
  return Number.isFinite(batteryPercent)
    ? `${batteryPercent.toFixed(fractionDigits)}%`
    : '배터리 없음'
}
