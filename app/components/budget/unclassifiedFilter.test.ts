import { describe, expect, it } from 'vitest'
import type { BudgetTransaction } from '@/app/types/transactions'
import { isInUnclassifiedSnapshot, snapshotUnclassifiedIds } from './unclassifiedFilter'

const transaction = (id: string, category = '', amount = -10, paymentMethod = 'bank') => ({
  id,
  date: '2026-11-01',
  business: id,
  category,
  amount,
  isFixed: false,
  paymentMethod,
}) satisfies BudgetTransaction

describe('budget unclassified snapshot filter (aglamazo#500)', () => {
  it('keeps a shown row after it is classified', () => {
    const row = transaction('shown')
    const snapshot = snapshotUnclassifiedIds([row])
    expect(isInUnclassifiedSnapshot({ ...row, category: 'מזון' }, snapshot)).toBe(true)
  })

  it('hides classified rows when the hide button is pressed', () => {
    const snapshot = snapshotUnclassifiedIds([transaction('shown'), transaction('already', 'מזון')])
    expect(snapshot.has('shown')).toBe(true)
    expect(snapshot.has('already')).toBe(false)
  })

  it('keeps a later classification visible until the next snapshot', () => {
    const firstSnapshot = snapshotUnclassifiedIds([transaction('first'), transaction('later')])
    expect(isInUnclassifiedSnapshot({ ...transaction('later'), category: 'מזון' }, firstSnapshot)).toBe(true)
    const nextSnapshot = snapshotUnclassifiedIds([
      { ...transaction('first'), category: 'מזון' },
      { ...transaction('later'), category: 'מזון' },
    ])
    expect(nextSnapshot.has('later')).toBe(false)
  })

  it('starts a fresh snapshot after turning the filter off and on', () => {
    const nextSnapshot = snapshotUnclassifiedIds([
      { ...transaction('classified'), category: 'מזון' },
      transaction('still-open'),
    ])
    expect(nextSnapshot).toEqual(new Set(['still-open']))
  })

  it('composes with type and card-owner filters', () => {
    const rows = [transaction('expense', '', -10, 'card-a'), transaction('income', '', 10, 'card-a'), transaction('other-card', '', -10, 'card-b')]
    const snapshot = snapshotUnclassifiedIds(rows)
    const displayed = rows.filter((row) =>
      row.amount < 0 && row.paymentMethod === 'card-a' && isInUnclassifiedSnapshot(row, snapshot),
    )
    expect(displayed.map((row) => row.id)).toEqual(['expense'])
  })
})
