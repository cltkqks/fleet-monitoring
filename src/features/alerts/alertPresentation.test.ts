import { getAlertPriorityPresentation, highestAlertPriority } from './alertPresentation'
import { makeAlert } from '../../test/vehicleFactory'

describe('alertPresentation', () => {
  it('distinguishes info, warning, and critical with symbol and text', () => {
    expect(getAlertPriorityPresentation('info')).toEqual({
      priority: 'info',
      label: 'Info',
      symbol: 'i',
    })
    expect(getAlertPriorityPresentation('warning')).toMatchObject({ label: 'Warning', symbol: '▲' })
    expect(getAlertPriorityPresentation('critical')).toMatchObject({ label: 'Critical', symbol: '◆' })
  })

  it('ranks live alerts by the highest present priority', () => {
    expect(
      highestAlertPriority([
        makeAlert('alert-1', { priority: 'info' }),
        makeAlert('alert-2', { priority: 'warning' }),
      ]),
    ).toBe('warning')
    expect(highestAlertPriority([makeAlert('alert-3', { priority: 'critical' })])).toBe('critical')
    expect(highestAlertPriority([])).toBeUndefined()
  })
})
