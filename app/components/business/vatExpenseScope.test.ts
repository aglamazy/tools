import { describe, it, expect } from 'vitest'
import { closedVatTotals, isBlankIncomePlaceholder, isDateInVatPeriod, vatDeductibleCategoryNames } from './vatExpenseScope'

// aglamazo#487: Yaakov's tab must not list Suzi's business (Tishrey)
// expenses; a household deductible category stays.
describe('vatDeductibleCategoryNames', () => {
  const expCategoryMap = new Map<string, string[]>([
    ['biz-yaakov', ['עסק יעקב', 'ארנונה']],
    ['biz-tishrey', ['עסק סוזי', 'דלק וחניה', 'ארנונה']],
  ])

  it('excludes a transaction category of another member\'s business', () => {
    const names = vatDeductibleCategoryNames(expCategoryMap, ['biz-yaakov'])
    const otherMemberTx = { id: 2212, category: 'עסק סוזי', amount: -656.55 }
    expect(names.has(otherMemberTx.category)).toBe(false)
    expect(names.has('דלק וחניה')).toBe(false)
  })

  it('keeps the person\'s own business and household deductible categories', () => {
    const names = vatDeductibleCategoryNames(expCategoryMap, ['biz-yaakov'])
    expect([...names].sort()).toEqual(['ארנונה', 'עסק יעקב'].sort())
  })

  it('the other member\'s tab gets their own categories', () => {
    const names = vatDeductibleCategoryNames(expCategoryMap, ['biz-tishrey', undefined])
    expect(names.has('עסק סוזי')).toBe(true)
    expect(names.has('עסק יעקב')).toBe(false)
  })
})

describe('closed VAT period view', () => {
  it('keeps only expenses dated inside the filed period', () => {
    expect(isDateInVatPeriod(new Date('2026-09-01T12:00:00'), '2026-09-01', '2026-10-31')).toBe(true)
    expect(isDateInVatPeriod(new Date('2026-08-31T12:00:00'), '2026-09-01', '2026-10-31')).toBe(false)
  })

  it('uses the filed input and payable figures after closing', () => {
    expect(closedVatTotals({ output: 1207, input: 571, net: 636 }, { output: 1207, input: 136, net: 1071 }))
      .toEqual({ output: 1207, input: 136, net: 1071 })
  })
})

describe('income placeholder filtering', () => {
  it('excludes a blank 109 placeholder but keeps real documents and equal totals', () => {
    expect(isBlankIncomePlaceholder(109, undefined, '')).toBe(true)
    expect(isBlankIncomePlaceholder(109, 0, 'https://drive.test/doc')).toBe(false)
    expect(isBlankIncomePlaceholder(108, undefined, '')).toBe(false)
  })
})
