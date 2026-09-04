export class FakeGeoJSONSource {
  readonly type = 'geojson'
  readonly setData = vi.fn(async (data: unknown) => {
    this.data = data
  })
  data: unknown

  constructor(data: unknown) {
    this.data = data
  }
}

type Listener = (...args: unknown[]) => void

export const fakeMaps: FakeMap[] = []

export class FakeMap {
  readonly loadedSources = new Map<string, FakeGeoJSONSource>()
  readonly layers = new Map<string, unknown>()
  readonly images = new Set<string>()
  readonly listeners = new Map<string, Listener[]>()
  readonly addControl = vi.fn()
  readonly fitBounds = vi.fn()
  readonly easeTo = vi.fn()
  readonly setStyle = vi.fn((style: unknown) => {
    this.style = style
    this.emit('style.load')
  })
  readonly remove = vi.fn()
  readonly getZoom = vi.fn(() => 12)
  readonly isMoving = vi.fn(() => false)
  readonly project = vi.fn(([longitude, latitude]: [number, number]) => ({
    x: longitude,
    y: latitude,
  }))
  readonly queryRenderedFeatures = vi.fn(() => {
    const source = this.loadedSources.get('fleet-vehicles')
    const data = source?.data as { features?: unknown[] } | undefined
    return data?.features ?? []
  })
  readonly resize = vi.fn()
  style: unknown
  removed = false
  private readonly canvas = document.createElement('canvas')
  private readonly container: HTMLElement

  constructor(options: { container: HTMLElement; style: unknown }) {
    this.container = options.container
    this.style = options.style
    this.container.classList.add('maplibregl-map')
    this.canvas.className = 'maplibregl-canvas'
    this.container.append(this.canvas)
    fakeMaps.push(this)
  }

  on(type: string, layerOrListener: string | Listener, maybeListener?: Listener) {
    const listener = typeof layerOrListener === 'function' ? layerOrListener : maybeListener
    if (!listener) {
      return this
    }
    const key = typeof layerOrListener === 'string' ? `${type}:${layerOrListener}` : type
    const listeners = this.listeners.get(key) ?? []
    listeners.push(listener)
    this.listeners.set(key, listeners)
    if (key === 'load') {
      queueMicrotask(() => listener({}))
    }
    return this
  }

  once(type: string, listener: Listener) {
    const wrapped: Listener = (...args) => {
      this.off(type, wrapped)
      listener(...args)
    }
    return this.on(type, wrapped)
  }

  off(type: string, listener: Listener) {
    const listeners = this.listeners.get(type)
    if (!listeners) {
      return this
    }
    this.listeners.set(
      type,
      listeners.filter((candidate) => candidate !== listener),
    )
    return this
  }

  emit(type: string, event: unknown = {}) {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event)
    }
  }

  addSource(id: string, specification: { data?: unknown }) {
    this.loadedSources.set(id, new FakeGeoJSONSource(specification.data))
  }

  getSource(id: string) {
    return this.loadedSources.get(id)
  }

  addLayer(layer: { id: string }) {
    this.layers.set(layer.id, layer)
  }

  getLayer(id: string) {
    return this.layers.get(id)
  }

  addImage(id: string) {
    this.images.add(id)
  }

  hasImage(id: string) {
    return this.images.has(id)
  }

  getCanvas() {
    return this.canvas
  }

  getContainer() {
    return this.container
  }
}

export class FakePopup {
  readonly setLngLat = vi.fn(() => this)
  readonly setDOMContent = vi.fn(() => this)
  readonly addTo = vi.fn(() => this)
  readonly remove = vi.fn(() => this)
  readonly isOpen = vi.fn(() => false)
  readonly on = vi.fn(() => this)
}

export class FakeLngLatBounds {
  private readonly points: [number, number][] = []

  extend(point: [number, number]) {
    this.points.push(point)
    return this
  }

  isEmpty() {
    return this.points.length === 0
  }
}

export class FakeNavigationControl {}

const maplibre = {
  Map: FakeMap,
  Popup: FakePopup,
  NavigationControl: FakeNavigationControl,
  LngLatBounds: FakeLngLatBounds,
  GeoJSONSource: FakeGeoJSONSource,
}

export default maplibre
export {
  FakeMap as Map,
  FakePopup as Popup,
  FakeNavigationControl as NavigationControl,
  FakeLngLatBounds as LngLatBounds,
  FakeGeoJSONSource as GeoJSONSource,
}
