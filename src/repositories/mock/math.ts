export const round = (value: number, places = 4) => {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

export const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value))
