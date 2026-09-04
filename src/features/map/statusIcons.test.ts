import { createAllStatusIconBitmaps, createStatusIconBitmap } from './statusIcons'
import { STATUS_ICON_SIZE } from './constants'

function pixelAt(
  data: Uint8Array,
  x: number,
  y: number,
): readonly [number, number, number, number] {
  const index = (y * STATUS_ICON_SIZE + x) * 4
  return [data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0, data[index + 3] ?? 0]
}

describe('status icon bitmaps', () => {
  it('creates eight distinct status icons including selected variants', () => {
    const icons = createAllStatusIconBitmaps()
    expect(icons).toHaveLength(8)
    expect(new Set(icons.map((icon) => icon.id)).size).toBe(8)
  })

  it('paints opaque pixels near the center for filled statuses and a hole for offline', () => {
    const center = Math.floor(STATUS_ICON_SIZE / 2)
    const normal = createStatusIconBitmap('normal')
    const offline = createStatusIconBitmap('offline')

    expect(pixelAt(normal.data, center, center)[3]).toBe(255)
    expect(pixelAt(offline.data, center, center)[3]).toBe(0)
    expect(pixelAt(offline.data, center, center - 16)[3]).toBe(255)
  })
})
