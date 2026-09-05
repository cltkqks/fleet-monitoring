import {
  createAllMapIconBitmaps,
  createAllStatusIconBitmaps,
  createHeadingIconBitmap,
  createStatusIconBitmap,
} from './statusIcons'
import { HEADING_ICON_ID, HEADING_ICON_SIZE, STATUS_ICON_SIZE } from './constants'

function pixelAt(
  data: Uint8Array,
  size: number,
  x: number,
  y: number,
): readonly [number, number, number, number] {
  const index = (y * size + x) * 4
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

    expect(pixelAt(normal.data, STATUS_ICON_SIZE, center, center)[3]).toBe(255)
    expect(pixelAt(offline.data, STATUS_ICON_SIZE, center, center)[3]).toBe(0)
    expect(pixelAt(offline.data, STATUS_ICON_SIZE, center, center - 16)[3]).toBe(255)
  })

  it('paints a north-pointing heading chevron outside the health glyph center', () => {
    const heading = createHeadingIconBitmap()
    const center = Math.floor(HEADING_ICON_SIZE / 2)

    expect(heading.id).toBe(HEADING_ICON_ID)
    expect(heading.width).toBe(HEADING_ICON_SIZE)
    expect(pixelAt(heading.data, HEADING_ICON_SIZE, center, 8)[3]).toBe(255)
    expect(pixelAt(heading.data, HEADING_ICON_SIZE, center, center)[3]).toBe(0)
    expect(createAllMapIconBitmaps().at(-1)?.id).toBe(HEADING_ICON_ID)
  })
})
