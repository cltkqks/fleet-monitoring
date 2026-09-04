import { makeAlert, makeVehicle } from '../../test/vehicleFactory'
import { alertMatchesQuery, filterAlerts, isAlertQueryActive } from './alertQuery'

const vehicles = [
  makeVehicle('vehicle-01', { displayName: '해담 01' }),
  makeVehicle('vehicle-03', { displayName: '해담 03', health: 'warning' }),
  makeVehicle('vehicle-05', { displayName: '해담 05', health: 'critical' }),
]

const alerts = [
  makeAlert('alert-info', {
    vehicleId: 'vehicle-01',
    priority: 'info',
    code: 'status-info',
    message: '해담 01 차량이 시험 구역 순찰을 시작했습니다.',
  }),
  makeAlert('alert-warning', {
    vehicleId: 'vehicle-03',
    priority: 'warning',
    code: 'health-warning',
    message: '해담 03 센서 신호가 저하되었습니다.',
  }),
  makeAlert('alert-critical', {
    vehicleId: 'vehicle-05',
    priority: 'critical',
    code: 'health-critical',
    message: '해담 05에 즉시 확인이 필요한 이상이 있습니다.',
  }),
]

describe('alertQuery', () => {
  it('combines priority, category, status, and text search', () => {
    const warningNamed = filterAlerts(
      alerts,
      vehicles,
      { priority: 'warning', category: 'all', status: 'all', query: '해담 03' },
      [],
    )
    expect(warningNamed.map((alert) => alert.id)).toEqual(['alert-warning'])

    const byCategory = filterAlerts(
      alerts,
      vehicles,
      { priority: 'all', category: 'health-critical', status: 'all', query: '' },
      [],
    )
    expect(byCategory.map((alert) => alert.id)).toEqual(['alert-critical'])

    const acknowledgedOnly = filterAlerts(
      alerts,
      vehicles,
      { priority: 'all', category: 'all', status: 'acknowledged', query: '' },
      ['alert-info'],
    )
    expect(acknowledgedOnly.map((alert) => alert.id)).toEqual(['alert-info'])
  })

  it('returns an empty collection for unmatched combined filters', () => {
    const none = filterAlerts(
      alerts,
      vehicles,
      { priority: 'critical', category: 'all', status: 'all', query: '해담 03' },
      [],
    )
    expect(none).toEqual([])
    expect(isAlertQueryActive({ priority: 'all', category: 'all', status: 'all', query: '  ' })).toBe(
      false,
    )
    expect(
      alertMatchesQuery(
        alerts[0]!,
        vehicles,
        { priority: 'info', category: 'all', status: 'all', query: '순찰' },
        [],
      ),
    ).toBe(true)
  })
})
