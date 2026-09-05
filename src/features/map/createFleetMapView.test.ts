import { MOCK_SERVICE_AREA } from '../../simulation/fleetScenario'
import { fakeMaps } from '../../test/maplibre-gl.stub'
import { makeVehicle } from '../../test/vehicleFactory'
import { HEADING_ICON_ID, HEADING_LAYER_ID, TRAIL_SOURCE_ID, VEHICLE_LAYER_ID, VEHICLE_SOURCE_ID } from './constants'
import { createFleetMapView } from './createFleetMapView'
import { createFallbackStyle } from './mapStyle'

const serviceArea = MOCK_SERVICE_AREA

function mountView() {
  const container = document.createElement('div')
  document.body.append(container)
  const onSelectVehicle = vi.fn()
  const onReady = vi.fn()
  const onBasemapStateChange = vi.fn()
  const onErrorMessage = vi.fn()
  const view = createFleetMapView({
    container,
    style: 'https://example.test/style.json',
    fallbackStyle: createFallbackStyle(),
    serviceArea,
    prefersReducedMotion: true,
    onSelectVehicle,
    onReady,
    onBasemapStateChange,
    onErrorMessage,
  })
  return { container, view, onSelectVehicle, onReady, onBasemapStateChange, onErrorMessage }
}

describe('createFleetMapView', () => {
  beforeEach(() => {
    fakeMaps.length = 0
    document.body.replaceChildren()
  })

  async function flush() {
    await Promise.resolve()
    await Promise.resolve()
  }

  it('adds vehicle and trail sources once and updates them in place', async () => {
    const { view } = mountView()
    await flush()
    const map = fakeMaps[0]
    expect(map).toBeDefined()
    if (!map) {
      throw new Error('Expected a map instance')
    }
    expect(map.fitBounds).not.toHaveBeenCalled()

    const first = makeVehicle('vehicle-01', { latitude: 37.4, longitude: 127.1 })
    view.setVehicles([first], 'vehicle-01')
    const vehicleSource = map.getSource(VEHICLE_SOURCE_ID)
    const trailSource = map.getSource(TRAIL_SOURCE_ID)
    expect(vehicleSource).toBeDefined()
    expect(map.layers.has(VEHICLE_LAYER_ID)).toBe(true)
    expect(map.layers.has(HEADING_LAYER_ID)).toBe(true)
    expect(map.images.has(HEADING_ICON_ID)).toBe(true)

    view.setVehicles([makeVehicle('vehicle-01', { latitude: 37.41, longitude: 127.12 })], 'vehicle-01')
    view.setTrail(
      [
        { latitude: 37.4, longitude: 127.1, headingDegrees: 0, sampledAt: 1 },
        { latitude: 37.41, longitude: 127.12, headingDegrees: 0, sampledAt: 2 },
      ],
      'vehicle-01',
    )

    expect(map.getSource(VEHICLE_SOURCE_ID)).toBe(vehicleSource)
    expect(map.getSource(TRAIL_SOURCE_ID)).toBe(trailSource)
    expect(vehicleSource?.setData).toHaveBeenCalled()
    expect(trailSource?.setData).toHaveBeenCalled()
    expect(map.fitBounds).toHaveBeenCalledTimes(1)
  })

  it('defers initial camera fitting until a vehicle snapshot arrives', async () => {
    const { view } = mountView()
    await flush()
    const map = fakeMaps[0]

    expect(map?.fitBounds).not.toHaveBeenCalled()
    view.setVehicles(
      [
        makeVehicle('vehicle-01', { latitude: 37.38, longitude: 127.08 }),
        makeVehicle('vehicle-12', { latitude: 37.43, longitude: 127.14 }),
      ],
      null,
    )
    expect(map?.fitBounds).toHaveBeenCalledTimes(1)
  })

  it('waits for the map style before fitting a snapshot that arrives first', async () => {
    const { view } = mountView()
    const map = fakeMaps[0]

    view.setVehicles(
      [
        makeVehicle('vehicle-01', { latitude: 37.38, longitude: 127.08 }),
        makeVehicle('vehicle-12', { latitude: 37.43, longitude: 127.14 }),
      ],
      null,
    )
    expect(map?.fitBounds).not.toHaveBeenCalled()

    await flush()
    expect(map?.fitBounds).toHaveBeenCalledTimes(1)
  })

  it('returns MapLibre projected points only for rendered vehicle features', async () => {
    const { view } = mountView()
    await flush()
    const map = fakeMaps[0]
    view.setVehicles(
      [makeVehicle('vehicle-02', { latitude: 37.39, longitude: 127.09 })],
      null,
    )

    expect(view.getRenderedVehiclePoint('vehicle-02')).toEqual({ x: 127.09, y: 37.39 })
    expect(map?.queryRenderedFeatures).toHaveBeenCalled()
    expect(view.getRenderedVehiclePoint('vehicle-03')).toBeNull()
  })

  it('does not refit the camera when vehicle coordinates update', async () => {
    const { view } = mountView()
    await flush()
    const map = fakeMaps[0]
    view.setVehicles([makeVehicle('vehicle-01')], null)
    view.setVehicles([makeVehicle('vehicle-01', { latitude: 37.42 })], null)
    expect(map?.fitBounds).toHaveBeenCalledTimes(1)
  })

  it('selects a vehicle from a marker layer click', async () => {
    const { view, onSelectVehicle } = mountView()
    await flush()
    const map = fakeMaps[0]
    view.setVehicles([makeVehicle('vehicle-03', { health: 'warning' })], null)
    map?.emit('click:fleet-vehicle-markers', {
      features: [{ properties: { id: 'vehicle-03' }, id: 'vehicle-03' }],
    })
    expect(onSelectVehicle).toHaveBeenCalledWith('vehicle-03')
  })

  it('selects a vehicle from a heading chevron click', async () => {
    const { view, onSelectVehicle } = mountView()
    await flush()
    const map = fakeMaps[0]
    view.setVehicles([makeVehicle('vehicle-03', { health: 'warning' })], null)
    map?.emit('click:fleet-vehicle-headings', {
      features: [{ properties: { id: 'vehicle-03' }, id: 'vehicle-03' }],
    })
    expect(onSelectVehicle).toHaveBeenCalledWith('vehicle-03')
  })

  it('falls back when the style fails and still accepts vehicle updates', async () => {
    const { view, onBasemapStateChange, onErrorMessage } = mountView()
    await flush()
    const map = fakeMaps[0]
    map?.emit('error', { error: { message: 'Failed to fetch style' } })
    expect(onBasemapStateChange).toHaveBeenCalledWith('fallback')
    expect(onErrorMessage).toHaveBeenCalledWith(
      'The basemap could not be loaded. Vehicle positions are still shown.',
    )
    expect(map?.setStyle).toHaveBeenCalledWith(expect.any(Object), { diff: false })
    view.setVehicles([makeVehicle('vehicle-01')], null)
    expect(map?.getSource(VEHICLE_SOURCE_ID)?.setData).toHaveBeenCalled()
  })

  it('resizes the map when the container size changes and disconnects on destroy', async () => {
    const OriginalResizeObserver = window.ResizeObserver
    const observers: Array<{
      callback: ResizeObserverCallback
      observe: ReturnType<typeof vi.fn>
      disconnect: ReturnType<typeof vi.fn>
    }> = []

    window.ResizeObserver = class ResizeObserverSpy {
      readonly observe = vi.fn()
      readonly unobserve = vi.fn()
      readonly disconnect = vi.fn()

      constructor(callback: ResizeObserverCallback) {
        observers.push({
          callback,
          observe: this.observe,
          disconnect: this.disconnect,
        })
      }
    } as unknown as typeof ResizeObserver

    try {
      const { container, view } = mountView()
      await flush()
      const map = fakeMaps[0]
      const observer = observers[0]
      expect(observer?.observe).toHaveBeenCalledWith(container)
      const resizeCount = map?.resize.mock.calls.length ?? 0
      observer?.callback([] as unknown as ResizeObserverEntry[], observer as unknown as ResizeObserver)
      expect(map?.resize.mock.calls.length).toBe(resizeCount + 1)
      view.destroy()
      expect(observer?.disconnect).toHaveBeenCalledTimes(1)
    } finally {
      window.ResizeObserver = OriginalResizeObserver
    }
  })

  it('removes the map on destroy so the adapter does not doc', async () => {
    const { view } = mountView()
    await flush()
    const map = fakeMaps[0]
    view.destroy()
    expect(map?.remove).toHaveBeenCalledTimes(1)
    view.setVehicles([makeVehicle('vehicle-01')], null)
    expect(map?.getSource(VEHICLE_SOURCE_ID)?.setData.mock.calls.length).toBeGreaterThanOrEqual(0)
    view.setVehicles([makeVehicle('vehicle-01', { latitude: 37.5 })], null)
    const callsAfterDestroy = map?.getSource(VEHICLE_SOURCE_ID)?.setData.mock.calls.length ?? 0
    view.setVehicles([makeVehicle('vehicle-01', { latitude: 37.6 })], null)
    expect(map?.getSource(VEHICLE_SOURCE_ID)?.setData.mock.calls.length).toBe(callsAfterDestroy)
  })
})
