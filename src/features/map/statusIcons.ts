import type { HealthStatus } from '../../domain/fleet'
import {
  HEADING_ICON_ID,
  HEADING_ICON_SIZE,
  HEALTH_STATUSES,
  STATUS_ICON_SIZE,
  type MapIconId,
  type StatusIconId,
  STATUS_ICON_IDS,
} from './constants'
import { getStatusPresentation, type MarkerShape } from './statusPresentation'

type Rgba = readonly [number, number, number, number]

const WHITE: Rgba = [255, 255, 255, 255]
const SELECTED_HALO: Rgba = [0, 110, 174, 255]
const HEADING_FILL: Rgba = [11, 79, 120, 255]

function parseHex(color: string): Rgba {
  const value = color.replace('#', '')
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
    255,
  ]
}

function setPixel(data: Uint8ClampedArray, size: number, x: number, y: number, rgba: Rgba) {
  if (x < 0 || y < 0 || x >= size || y >= size) {
    return
  }

  const index = (y * size + x) * 4
  data[index] = rgba[0]
  data[index + 1] = rgba[1]
  data[index + 2] = rgba[2]
  data[index + 3] = rgba[3]
}

function fillWhere(
  data: Uint8ClampedArray,
  size: number,
  rgba: Rgba,
  predicate: (x: number, y: number, cx: number, cy: number) => boolean,
) {
  const cx = (size - 1) / 2
  const cy = (size - 1) / 2
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (predicate(x, y, cx, cy)) {
        setPixel(data, size, x, y, rgba)
      }
    }
  }
}

function shapePredicate(shape: MarkerShape, radius: number) {
  const radiusSquared = radius * radius
  return (x: number, y: number, cx: number, cy: number) => {
    const dx = x - cx
    const dy = y - cy
    switch (shape) {
      case 'circle':
        return dx * dx + dy * dy <= radiusSquared
      case 'ring': {
        const distanceSquared = dx * dx + dy * dy
        const inner = radius * 0.55
        return distanceSquared <= radiusSquared && distanceSquared >= inner * inner
      }
      case 'triangle': {
        const normalizedX = dx / radius
        const normalizedY = (cy - y) / radius
        return normalizedY >= -0.65 && normalizedY <= 1 && Math.abs(normalizedX) <= (1 - normalizedY) * 0.9
      }
      case 'diamond':
        return Math.abs(dx) / radius + Math.abs(dy) / radius <= 1
    }
  }
}

export interface StatusIconBitmap {
  readonly id: MapIconId
  readonly width: number
  readonly height: number
  readonly data: Uint8Array
}

export function createStatusIconBitmap(
  health: HealthStatus,
  selected = false,
): StatusIconBitmap {
  const size = STATUS_ICON_SIZE
  const presentation = getStatusPresentation(health)
  const fill = parseHex(presentation.color)
  const data = new Uint8ClampedArray(size * size * 4)

  if (selected) {
    fillWhere(data, size, SELECTED_HALO, shapePredicate('circle', size * 0.48))
  }

  fillWhere(data, size, WHITE, shapePredicate(presentation.shape, size * (selected ? 0.36 : 0.4)))
  fillWhere(data, size, fill, shapePredicate(presentation.shape, size * (selected ? 0.28 : 0.32)))

  const id = selected ? presentation.selectedIconId : presentation.iconId
  return { id, width: size, height: size, data: new Uint8Array(data.buffer.slice(0)) }
}

export function createHeadingIconBitmap(): StatusIconBitmap {
  const size = HEADING_ICON_SIZE
  const data = new Uint8ClampedArray(size * size * 4)
  const cx = (size - 1) / 2
  const isChevron = (x: number, y: number, inflate: number) => {
    const tipY = 2 - inflate
    const baseY = 16 + inflate
    const halfBase = 7 + inflate
    if (y < tipY || y > baseY) {
      return false
    }
    const spread = (y - tipY) / Math.max(baseY - tipY, 1)
    return Math.abs(x - cx) <= spread * halfBase + 0.5
  }

  fillWhere(data, size, WHITE, (x, y) => isChevron(x, y, 1.5))
  fillWhere(data, size, HEADING_FILL, (x, y) => isChevron(x, y, 0))

  return { id: HEADING_ICON_ID, width: size, height: size, data: new Uint8Array(data.buffer.slice(0)) }
}

export function createAllStatusIconBitmaps(): readonly StatusIconBitmap[] {
  return HEALTH_STATUSES.flatMap((health) => [
    createStatusIconBitmap(health, false),
    createStatusIconBitmap(health, true),
  ])
}

export function createAllMapIconBitmaps(): readonly StatusIconBitmap[] {
  return [...createAllStatusIconBitmaps(), createHeadingIconBitmap()]
}

export function iconIdForStatus(health: HealthStatus, selected: boolean): StatusIconId {
  return selected ? STATUS_ICON_IDS[`${health}-selected`] : STATUS_ICON_IDS[health]
}
