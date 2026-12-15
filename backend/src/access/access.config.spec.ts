import { ACCESS_DEFAULTS, loadAccessConfig } from './access.config'

describe('loadAccessConfig', () => {
  it('uses the defaults when nothing is set', () => {
    expect(loadAccessConfig({})).toEqual({
      sessionLookupLimit: 20,
      alertLookupsPerHour: 20,
      alertLookupsPerDay: 50,
      revokeLookupsPerDay: 150,
      revokeLookupsPerWeek: 500,
      publicSessionLookupLimit: 20,
      publicClientSessionsPerHour: 30,
      publicClientRequestsPerHour: 1000,
    })
  })

  it('treats an empty or blank variable as unset, so templates can pass ""', () => {
    expect(
      loadAccessConfig({ ACCESS_SESSION_LOOKUP_LIMIT: '', ACCESS_ALERT_LOOKUPS_PER_DAY: '  ' }),
    ).toEqual(ACCESS_DEFAULTS)
  })

  it('lets each variable replace its default', () => {
    expect(
      loadAccessConfig({
        ACCESS_SESSION_LOOKUP_LIMIT: '3',
        ACCESS_ALERT_LOOKUPS_PER_HOUR: '4',
        ACCESS_ALERT_LOOKUPS_PER_DAY: ' 5 ',
        ACCESS_REVOKE_LOOKUPS_PER_DAY: '6',
        ACCESS_REVOKE_LOOKUPS_PER_WEEK: '7',
        ACCESS_PUBLIC_SESSION_LOOKUP_LIMIT: '8',
        ACCESS_PUBLIC_CLIENT_SESSIONS_PER_HOUR: '9',
        ACCESS_PUBLIC_CLIENT_REQUESTS_PER_HOUR: '10',
      }),
    ).toEqual({
      sessionLookupLimit: 3,
      alertLookupsPerHour: 4,
      alertLookupsPerDay: 5,
      revokeLookupsPerDay: 6,
      revokeLookupsPerWeek: 7,
      publicSessionLookupLimit: 8,
      publicClientSessionsPerHour: 9,
      publicClientRequestsPerHour: 10,
    })
  })

  it.each(['0', '-1', '2.5', 'twenty', '1e3', '0x10', '9999999999'])(
    'refuses %j, naming the variable but not echoing the value',
    (value) => {
      const load = () => loadAccessConfig({ ACCESS_SESSION_LOOKUP_LIMIT: value })
      expect(load).toThrow('ACCESS_SESSION_LOOKUP_LIMIT must be a positive whole number.')
    },
  )

  it('refuses an hourly alert above the daily alert', () => {
    expect(() => loadAccessConfig({ ACCESS_ALERT_LOOKUPS_PER_HOUR: '51' })).toThrow(
      'ACCESS_ALERT_LOOKUPS_PER_HOUR must not be more than ACCESS_ALERT_LOOKUPS_PER_DAY.',
    )
  })

  it('refuses a daily alert at or above the daily revoke threshold', () => {
    expect(() => loadAccessConfig({ ACCESS_ALERT_LOOKUPS_PER_DAY: '150' })).toThrow(
      'ACCESS_ALERT_LOOKUPS_PER_DAY must be less than ACCESS_REVOKE_LOOKUPS_PER_DAY.',
    )
  })

  it('refuses a daily revoke threshold above the weekly one', () => {
    expect(() => loadAccessConfig({ ACCESS_REVOKE_LOOKUPS_PER_DAY: '501' })).toThrow(
      'ACCESS_REVOKE_LOOKUPS_PER_DAY must not be more than ACCESS_REVOKE_LOOKUPS_PER_WEEK.',
    )
  })
})
