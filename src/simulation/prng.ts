export interface RandomSource {
  next(): number
  between(minimum: number, maximum: number): number
  integer(minimum: number, maximum: number): number
}

function hashSeed(seed: number | string) {
  if (typeof seed === 'number') {
    return seed >>> 0
  }

  let hash = 2166136261
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export class SeededRandom implements RandomSource {
  private state: number

  constructor(seed: number | string) {
    this.state = hashSeed(seed)
  }

  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let value = this.state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }

  between(minimum: number, maximum: number) {
    return minimum + (maximum - minimum) * this.next()
  }

  integer(minimum: number, maximum: number) {
    return Math.floor(this.between(minimum, maximum + 1))
  }
}
