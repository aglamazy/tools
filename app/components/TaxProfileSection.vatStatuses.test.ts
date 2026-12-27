import { describe, expect, it } from 'vitest'
import { authorizedVatStartDate, vatTypeForDate, type TaxProfile } from './TaxProfileSection'

describe('VAT status history', () => {
  const profile: TaxProfile = {
    vatType: 'authorized',
    vatStatuses: [
      { type: 'exempt', startDate: '2026-01-01', recordedAt: '2026-01-01T00:00:00.000Z' },
      { type: 'authorized', startDate: '2026-04-14', recordedAt: '2026-04-14T00:00:00.000Z' },
      { type: 'exempt', startDate: '2026-09-01', recordedAt: '2026-09-01T00:00:00.000Z' },
    ],
  }

  it('resolves the status that was active on the transaction date', () => {
    expect(vatTypeForDate(profile, '2026-03-31')).toBe('exempt')
    expect(vatTypeForDate(profile, '2026-04-14')).toBe('authorized')
    expect(vatTypeForDate(profile, '2026-10-01')).toBe('exempt')
  })

  it('uses the current authorized period start, not an older conversion', () => {
    expect(authorizedVatStartDate(profile)).toBeUndefined()
    expect(authorizedVatStartDate({ ...profile, vatStatuses: profile.vatStatuses!.slice(0, 2) })).toBe('2026-04-14')
  })
})
