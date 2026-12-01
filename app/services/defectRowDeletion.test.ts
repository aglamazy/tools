import { describe, expect, it } from 'vitest'
import { projectSafeDeleteRow } from './defectRowDeletion'

describe('defect row deletion preview', () => {
  it('returns only the transaction allow-list', () => {
    expect(projectSafeDeleteRow('transactions', {
      id: 7, syncId: 'tx-7', date: '2026-09-01', description: 'Meta', amount: -12,
      category: 'עסק', fileId: 'file-7', merchant: 'hidden', accountNumber: 'hidden',
    })).toEqual({ id: 7, syncId: 'tx-7', date: '2026-09-01', description: 'Meta', amount: -12, category: 'עסק', fileId: 'file-7' })
  })

  it('does not expose fields missing from a row', () => {
    expect(projectSafeDeleteRow('transactions', { id: 8, syncId: 'tx-8', amount: 0 })).toEqual({ id: 8, syncId: 'tx-8', amount: 0 })
  })

  it('uses a bounded shape for other synced tables', () => {
    expect(projectSafeDeleteRow('ypayDocuments', { id: 9, syncId: 'doc-9', date: '2026-09-01', amount: 10, fileName: 'x.pdf', url: 'secret' }))
      .toEqual({ id: 9, syncId: 'doc-9', date: '2026-09-01', amount: 10, fileName: 'x.pdf' })
  })
})
