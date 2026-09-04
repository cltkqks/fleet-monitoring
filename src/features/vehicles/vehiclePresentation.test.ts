import { getCommunicationLabel, getSensorLabel, formatCoordinates, formatHeading } from './vehiclePresentation'

describe('vehicle presentation labels', () => {
  it('labels communication and sensors with text, not color alone', () => {
    expect(getCommunicationLabel('online')).toBe('통신 정상')
    expect(getCommunicationLabel('degraded')).toBe('통신 불안정')
    expect(getCommunicationLabel('offline')).toBe('통신 끊김')
    expect(getSensorLabel('failed')).toBe('실패')
    expect(getSensorLabel('unavailable')).toBe('불가')
    expect(formatHeading(187.4)).toBe('187°')
    expect(formatCoordinates(37.4, 127.1)).toBe('37.40000, 127.10000')
  })
})
