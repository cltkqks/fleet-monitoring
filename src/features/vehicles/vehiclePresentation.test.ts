import { getCommunicationLabel, getSensorLabel, formatCoordinates, formatHeading } from './vehiclePresentation'

describe('vehicle presentation labels', () => {
  it('labels communication and sensors with text, not color alone', () => {
    expect(getCommunicationLabel('online')).toBe('Comms OK')
    expect(getCommunicationLabel('degraded')).toBe('Comms degraded')
    expect(getCommunicationLabel('offline')).toBe('Comms lost')
    expect(getSensorLabel('failed')).toBe('Failed')
    expect(getSensorLabel('unavailable')).toBe('Unavailable')
    expect(formatHeading(187.4)).toBe('187°')
    expect(formatCoordinates(37.4, 127.1)).toBe('37.40000, 127.10000')
  })
})
