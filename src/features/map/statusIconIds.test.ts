import { statusIconIdFor } from './statusIconIds'

describe('status icon ids', () => {
  it('returns selected and default MapLibre icon ids per health', () => {
    expect(statusIconIdFor('warning', true)).toBe('fleet-status-warning-selected')
    expect(statusIconIdFor('warning', false)).toBe('fleet-status-warning')
    expect(statusIconIdFor('offline', true)).toBe('fleet-status-offline-selected')
  })
})
