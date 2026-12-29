import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { db } from '@/app/db/financeDB'
import { YpayDocType } from '@/app/services/ypayService'
import {
  parseYpayIncomeExportRows,
  buildYpayDocumentFromImportRow,
  importYpayIncomeRows,
} from './ypayIncomeImportService'

// aglamazo#381: the shape of ypay's "ארכיון הכנסות" export; all names, numbers,
// dates and amounts are made up. Metadata rows (export date, business name,
// business id, report title, date range), then a header row, then data.
// By doc-type label: import חשבונית מס (106) and חשבונית מס קבלה (109); ignore
// חשבונית מס זיכוי (107, credit note) and קבלה (108, plain receipt).

const EXPORT_ROWS: unknown[][] = [
  ['10/09/2026'],
  ['שם העסק: עסק לדוגמה'],
  ["מס' עוסק: 000000001"],
  ['ארכיון הכנסות'],
  ['לתקופה 01/06/2026 עד 31/08/2026'],
  ['אסמכתא', 'סוג מסמך', 'תאריך', 'לקוח', 'מזהה לקוח', 'לפני מע"מ', 'מע"מ', 'אחרי מע"מ', "מס' הקצאה"],
  ['990000', 'חשבונית מס קבלה', '15/06/2026', 'הדגמון', '500000001', '2123.45', '382.22', '2505.67'],
  ['660000', 'חשבונית מס זיכוי', '15/06/2026', 'הדגמון', '500000001', '-2123.45', '-382.22', '-2505.67'],
  ['880013', 'קבלה', '15/06/2026', 'הדגמון', '500000001', '2505.67', '382.22', '2505.67'],
  ['770005', 'חשבונית מס', '25/06/2026', 'סטודיו דוגמה', null, '2000', '360', '2360'],
  ['770006', 'חשבונית מס', '25/06/2026', 'חברת הדגמה לדוגמה בע"מ', '500000002', '4500', '810', '5310'],
  ['990001', 'חשבונית מס קבלה', '25/06/2026', 'בדיקות', '000000001', '0.85', '0.15', '1'],
  ['990002', 'חשבונית מס קבלה', '25/06/2026', 'בדיקות', '000000001', '0.85', '0.15', '1'],
  ['770007', 'חשבונית מס', '06/07/2026', 'הדגמון', '500000001', '2650.50', '477.09', '3127.59'],
  ['880014', 'קבלה', '16/07/2026', 'סטודיו דוגמה', null, '2360', '360.00', '2360'],
  ['880015', 'קבלה', '16/07/2026', 'חברת הדגמה לדוגמה בע"מ', '500000002', '5310', '810.0', '5310'],
  ['880016', 'קבלה', '16/07/2026', 'סטודיו דוגמה', null, '1770', '270', '1770'],
  ['990003', 'חשבונית מס קבלה', '12/08/2026', 'סטודיו דוגמה', null, '1480', '266.4', '1746.4'],
  [],
]

describe('parseYpayIncomeExportRows', () => {
  it('finds the header row past the metadata rows and parses only the importable types', () => {
    const { imported, ignoredCount, cancelledCount, testRowsExcluded } = parseYpayIncomeExportRows(EXPORT_ROWS)
    // 12 data rows total: 7 are חשבונית מס / חשבונית מס קבלה, of which 990000 is
    // cancelled by its own credit note and 990001/990002 are test rows — leaving
    // 4 genuinely imported. 5 are חשבונית מס זיכוי / קבלה (ignored by type).
    expect(imported.map((r) => r.serialNumber)).toEqual(['770005', '770006', '770007', '990003'])
    expect(ignoredCount).toBe(5) // 660000 (זיכוי) + 880013/880014/880015/880016 (קבלה)
    expect(cancelledCount).toBe(1) // 990000, cancelled by 660000
    expect(testRowsExcluded.sort()).toEqual(['990001', '990002'])
  })

  it('parses the #990003 row exactly (aglamazo#380)', () => {
    const { imported } = parseYpayIncomeExportRows(EXPORT_ROWS)
    const row = imported.find((r) => r.serialNumber === '990003')!
    expect(row.docType).toBe(YpayDocType.TaxInvoiceReceipt)
    expect(row.date).toBe('2026-08-12')
    expect(row.netAmount).toBe(1480)
    expect(row.vatAmount).toBe(266.4)
    expect(row.grossAmount).toBe(1746.4)
    expect(row.customerName).toBe('סטודיו דוגמה')
  })

  it('flags negative amounts on a credit note as ignored, not imported as negative income', () => {
    const { imported } = parseYpayIncomeExportRows(EXPORT_ROWS)
    expect(imported.some((r) => r.serialNumber === '660000')).toBe(false)
  })

  it('excludes a row cancelled by its own matching credit note (the 990000/660000 pair, aglamazo#383)', () => {
    const { imported } = parseYpayIncomeExportRows(EXPORT_ROWS)
    expect(imported.some((r) => r.serialNumber === '990000')).toBe(false)
  })

  it('does NOT cancel a row when the credit note is a different customer, date, or amount', () => {
    const rows: unknown[][] = [
      ['אסמכתא', 'סוג מסמך', 'תאריך', 'לקוח', 'מזהה לקוח', 'לפני מע"מ', 'מע"מ', 'אחרי מע"מ', "מס' הקצאה"],
      ['100', 'חשבונית מס', '01/01/2026', 'לקוח א', null, '1000', '180', '1180'],
      ['200', 'חשבונית מס זיכוי', '02/01/2026', 'לקוח א', null, '-1000', '-180', '-1180'], // different date
      ['300', 'חשבונית מס', '01/01/2026', 'לקוח ב', null, '1000', '180', '1180'],
      ['400', 'חשבונית מס זיכוי', '01/01/2026', 'לקוח ג', null, '-1000', '-180', '-1180'], // different customer
    ]
    const { imported, cancelledCount } = parseYpayIncomeExportRows(rows)
    expect(imported.map((r) => r.serialNumber).sort()).toEqual(['100', '300'])
    expect(cancelledCount).toBe(0)
  })

  it('excludes בדיקות rows entirely, per Agla\'s standing instruction (aglamazo#383)', () => {
    const { imported, testRowsExcluded } = parseYpayIncomeExportRows(EXPORT_ROWS)
    expect(imported.some((r) => r.customerName === 'בדיקות')).toBe(false)
    expect(testRowsExcluded).toContain('990001')
    expect(testRowsExcluded).toContain('990002')
  })

  it('throws a clear error when the header row is missing', () => {
    expect(() => parseYpayIncomeExportRows([['not', 'a', 'real', 'export']])).toThrow(/אסמכתא/)
  })
})

describe('buildYpayDocumentFromImportRow', () => {
  beforeEach(async () => {
    await db.transactions.clear()
    await db.subjects.clear()
    await db.projects.clear()
  })
  afterEach(async () => {
    await db.transactions.clear()
    await db.subjects.clear()
    await db.projects.clear()
  })

  it('stores the NET amount for חשבונית מס (106), unlinked when no matching transaction exists', async () => {
    const row = { serialNumber: '770007', docType: YpayDocType.TaxInvoice, date: '2026-07-06', customerName: 'הדגמון', netAmount: 2650.5, vatAmount: 477.09, grossAmount: 3127.59 }
    const doc = await buildYpayDocumentFromImportRow(row)
    expect(doc.amount).toBe(2650.5)
    expect(doc.transactionId).toBe('ypay-import:770007')
  })

  it('stores the GROSS amount for חשבונית מס קבלה (109)', async () => {
    const row = { serialNumber: '990003', docType: YpayDocType.TaxInvoiceReceipt, date: '2026-08-12', customerName: 'סטודיו דוגמה', netAmount: 1480, vatAmount: 266.4, grossAmount: 1746.4 }
    const doc = await buildYpayDocumentFromImportRow(row)
    expect(doc.amount).toBe(1746.4)
  })

  it('links to a matching income transaction instead of a synthetic id (aglamazo#381: "incomes should go into existing business")', async () => {
    await db.subjects.add({ id: 'cat-1', name: 'הכנסות ייעוץ', type: 'income', businessId: 'biz-1' } as any)
    await db.transactions.add({
      type: 'income', date: '2026-08-12', amount: 1746.4, description: 'סטודיו דוגמה',
      category: 'הכנסות ייעוץ', syncId: 'tx-sync-990003', isFixed: false, month: '08/2026',
    } as any)
    const row = { serialNumber: '990003', docType: YpayDocType.TaxInvoiceReceipt, date: '2026-08-12', customerName: 'סטודיו דוגמה', netAmount: 1480, vatAmount: 266.4, grossAmount: 1746.4 }
    const doc = await buildYpayDocumentFromImportRow(row)
    expect(doc.transactionId).toBe('tx-sync-990003')
  })

  it('sets moneyReceivedAt from the matched transaction\'s own date — distinct from createdAt/issue date (Agla, aglamazo#381)', async () => {
    await db.subjects.add({ id: 'cat-1', name: 'הכנסות ייעוץ', type: 'income', businessId: 'biz-1' } as any)
    // The bank transaction landed a day after the document was issued in ypay.
    await db.transactions.add({
      type: 'income', date: '2026-08-13', amount: 1746.4, description: 'סטודיו דוגמה',
      category: 'הכנסות ייעוץ', syncId: 'tx-sync-990003', isFixed: false, month: '08/2026',
    } as any)
    const row = { serialNumber: '990003', docType: YpayDocType.TaxInvoiceReceipt, date: '2026-08-12', customerName: 'סטודיו דוגמה', netAmount: 1480, vatAmount: 266.4, grossAmount: 1746.4 }
    const doc = await buildYpayDocumentFromImportRow(row)
    expect(doc.moneyReceivedAt).toBe('2026-08-13') // the transaction's date, not row.date
    expect(doc.createdAt).toBe(new Date('2026-08-12').toISOString()) // still the ypay issue date
  })

  it('leaves moneyReceivedAt unset when no transaction match exists — not guessed', async () => {
    const row = { serialNumber: '990003', docType: YpayDocType.TaxInvoiceReceipt, date: '2026-08-12', customerName: 'סטודיו דוגמה', netAmount: 1480, vatAmount: 266.4, grossAmount: 1746.4 }
    const doc = await buildYpayDocumentFromImportRow(row)
    expect(doc.moneyReceivedAt).toBeUndefined()
  })

  it('falls back to the synthetic id when a candidate transaction is not an income category', async () => {
    await db.subjects.add({ id: 'cat-2', name: 'ציוד', type: 'expense', businessId: 'biz-1' } as any)
    await db.transactions.add({
      type: 'expense', date: '2026-08-12', amount: 1746.4, description: 'לא רלוונטי',
      category: 'ציוד', syncId: 'tx-sync-999', isFixed: false, month: '08/2026',
    } as any)
    const row = { serialNumber: '990003', docType: YpayDocType.TaxInvoiceReceipt, date: '2026-08-12', customerName: 'סטודיו דוגמה', netAmount: 1480, vatAmount: 266.4, grossAmount: 1746.4 }
    const doc = await buildYpayDocumentFromImportRow(row)
    expect(doc.transactionId).toBe('ypay-import:990003')
  })

  it('falls back to the synthetic id when two income transactions match ambiguously', async () => {
    await db.subjects.add({ id: 'cat-1', name: 'הכנסות ייעוץ', type: 'income', businessId: 'biz-1' } as any)
    await db.transactions.add({ type: 'income', date: '2026-08-12', amount: 1746.4, description: 'a', category: 'הכנסות ייעוץ', syncId: 'tx-a', isFixed: false, month: '08/2026' } as any)
    await db.transactions.add({ type: 'income', date: '2026-08-13', amount: 1746.4, description: 'b', category: 'הכנסות ייעוץ', syncId: 'tx-b', isFixed: false, month: '08/2026' } as any)
    const row = { serialNumber: '990003', docType: YpayDocType.TaxInvoiceReceipt, date: '2026-08-12', customerName: 'סטודיו דוגמה', netAmount: 1480, vatAmount: 266.4, grossAmount: 1746.4 }
    const doc = await buildYpayDocumentFromImportRow(row)
    expect(doc.transactionId).toBe('ypay-import:990003')
  })

  it('attributes an unpaid invoice by CUSTOMER->project match, with no transaction needed (Agla\'s direct question, aglamazo#381)', async () => {
    await db.projects.add({ businessId: 'biz-1', name: 'סטודיו דוגמה', archived: false, createdAt: '', updatedAt: '' } as any)
    const row = { serialNumber: '770005', docType: YpayDocType.TaxInvoice, date: '2026-06-25', customerName: 'סטודיו דוגמה', netAmount: 2000, vatAmount: 360, grossAmount: 2360 }
    const doc = await buildYpayDocumentFromImportRow(row)
    expect(doc.projectName).toBe('סטודיו דוגמה')
    expect(doc.transactionId).toBe('ypay-import:770005') // still synthetic — attribution comes from projectName instead
  })

  it('leaves projectName unset when the customer name matches no project (still falls back to unmatched, not a guess)', async () => {
    const row = { serialNumber: '770005', docType: YpayDocType.TaxInvoice, date: '2026-06-25', customerName: 'לקוח שלא קיים כפרויקט', netAmount: 2000, vatAmount: 360, grossAmount: 2360 }
    const doc = await buildYpayDocumentFromImportRow(row)
    expect(doc.projectName).toBeUndefined()
  })

  it('leaves projectName unset when two projects share the same customer name (ambiguous, not guessed)', async () => {
    await db.projects.add({ businessId: 'biz-1', name: 'סטודיו דוגמה', archived: false, createdAt: '', updatedAt: '' } as any)
    await db.projects.add({ businessId: 'biz-2', name: 'סטודיו דוגמה', archived: false, createdAt: '', updatedAt: '' } as any)
    const row = { serialNumber: '770005', docType: YpayDocType.TaxInvoice, date: '2026-06-25', customerName: 'סטודיו דוגמה', netAmount: 2000, vatAmount: 360, grossAmount: 2360 }
    const doc = await buildYpayDocumentFromImportRow(row)
    expect(doc.projectName).toBeUndefined()
  })
})

describe('importYpayIncomeRows', () => {
  beforeEach(async () => {
    await db.ypayDocuments.clear()
    await db.transactions.clear()
    await db.subjects.clear()
    await db.projects.clear()
    await db.vatPayments.clear()
  })
  afterEach(async () => {
    await db.ypayDocuments.clear()
    await db.transactions.clear()
    await db.subjects.clear()
    await db.projects.clear()
    await db.vatPayments.clear()
  })

  const parseAndImport = async (rows: unknown[][] = EXPORT_ROWS) => {
    const { imported, ignoredCount, cancelledCount, testRowsExcluded } = parseYpayIncomeExportRows(rows)
    return importYpayIncomeRows(imported, { ignoredCount, cancelledCount, testRowsExcluded })
  }

  it('adds only the genuinely new, non-cancelled, non-test documents (4 of 12 rows)', async () => {
    const summary = await parseAndImport()
    expect(summary.added).toBe(4) // 770005, 770006, 770007, 990003
    expect(summary.ignoredType).toBe(5)
    expect(summary.cancelledCount).toBe(1)
    expect(summary.testRowsExcluded.sort()).toEqual(['990001', '990002'])
    expect(summary.unmatchedCount).toBe(4)
    const stored = await db.ypayDocuments.filter((d) => d.serialNumber === '990003').first()
    expect(stored?.amount).toBe(1746.4)
    expect(stored?.transactionId).toBe('ypay-import:990003')
  })

  it('never books the cancelled invoice (990000) — the phantom-revenue case (aglamazo#383)', async () => {
    await parseAndImport()
    const stored = await db.ypayDocuments.filter((d) => d.serialNumber === '990000').first()
    expect(stored).toBeUndefined()
  })

  it('never adds a בדיקות row to the database at all', async () => {
    await parseAndImport()
    const stored990001 = await db.ypayDocuments.filter((d) => d.serialNumber === '990001').first()
    const stored990002 = await db.ypayDocuments.filter((d) => d.serialNumber === '990002').first()
    expect(stored990001).toBeUndefined()
    expect(stored990002).toBeUndefined()
  })

  it('links a new document to its real bank transaction when one already exists (aglamazo#381 fix)', async () => {
    await db.subjects.add({ id: 'cat-1', name: 'הכנסות ייעוץ', type: 'income', businessId: 'biz-1' } as any)
    await db.transactions.add({
      type: 'income', date: '2026-08-12', amount: 1746.4, description: 'סטודיו דוגמה',
      category: 'הכנסות ייעוץ', syncId: 'tx-sync-990003', isFixed: false, month: '08/2026',
    } as any)
    const summary = await parseAndImport()
    expect(summary.unmatchedCount).toBe(3) // one fewer than the fully-unmatched case above
    const stored = await db.ypayDocuments.filter((d) => d.serialNumber === '990003').first()
    expect(stored?.transactionId).toBe('tx-sync-990003')
  })

  it('re-links an already-imported orphaned row once its matching transaction is imported', async () => {
    // Simulates the exact live sequence: the ypay file was imported FIRST
    // (before the matching bank transaction existed locally), leaving a
    // synthetic, business-unattributed transactionId. Re-running the same
    // import after the bank statement is imported should pick up the match.
    await db.ypayDocuments.add({
      transactionId: 'ypay-import:990003',
      url: '',
      serialNumber: '990003',
      docType: YpayDocType.TaxInvoiceReceipt,
      amount: 1746.4,
      createdAt: '2026-08-12T00:00:00.000Z',
    })
    await db.subjects.add({ id: 'cat-1', name: 'הכנסות ייעוץ', type: 'income', businessId: 'biz-1' } as any)
    await db.transactions.add({
      type: 'income', date: '2026-08-12', amount: 1746.4, description: 'סטודיו דוגמה',
      category: 'הכנסות ייעוץ', syncId: 'tx-sync-990003', isFixed: false, month: '08/2026',
    } as any)
    const summary = await parseAndImport()
    expect(summary.repaired).toBeGreaterThanOrEqual(1)
    const stored = await db.ypayDocuments.filter((d) => d.serialNumber === '990003').first()
    expect(stored?.transactionId).toBe('tx-sync-990003')
    expect(stored?.amount).toBe(1746.4) // untouched — already correct
    expect(stored?.moneyReceivedAt).toBe('2026-08-12') // backfilled from the newly-matched transaction
  })

  it('repairs an existing stub (no amount) instead of skipping it (aglamazo#380)', async () => {
    await db.ypayDocuments.add({
      transactionId: 'linked-tx-syncid',
      url: '',
      serialNumber: '990003',
      docType: YpayDocType.TaxInvoiceReceipt,
      createdAt: '2026-09-05T12:00:00.000Z', // the wrong, sync-time date from #380
    })
    const summary = await parseAndImport()
    expect(summary.repaired).toBe(1)
    expect(summary.added).toBe(3) // 770005, 770006, 770007 — 990003 already existed
    const stored = await db.ypayDocuments.filter((d) => d.serialNumber === '990003').first()
    expect(stored?.amount).toBe(1746.4)
    expect(stored?.createdAt).toBe(new Date('2026-08-12').toISOString())
    expect(stored?.transactionId).toBe('linked-tx-syncid') // untouched
  })

  it('never overwrites an existing document that already has a real amount', async () => {
    await db.ypayDocuments.add({
      transactionId: '',
      url: 'https://real-url',
      serialNumber: '990003',
      docType: YpayDocType.TaxInvoiceReceipt,
      amount: 9999, // deliberately different from the export, to prove it's untouched
      createdAt: '2026-08-12T00:00:00.000Z',
    })
    const summary = await parseAndImport()
    expect(summary.alreadyCorrect).toBe(1)
    expect(summary.added).toBe(3)
    const stored = await db.ypayDocuments.filter((d) => d.serialNumber === '990003').first()
    expect(stored?.amount).toBe(9999)
  })

  it('skips a row whose date falls in an already-declared-and-paid VAT period (aglamazo#383)', async () => {
    // מאי-יוני 2026, declared and paid. 990003 (12/08/2026) is outside this period so
    // it must still import normally; only rows inside a closed period skip.
    await db.vatPayments.add({
      periodLabel: 'מאי-יוני 2026', periodStart: '2026-05-01', periodEnd: '2026-06-30',
      paymentDate: '2026-07-10',
    } as any)
    const summary = await parseAndImport()
    // 770005/770006 are 25/06/2026 — inside the closed period.
    expect(summary.skippedClosedPeriod.sort()).toEqual(['770005', '770006'])
    expect(summary.added).toBe(2) // 770007, 990003 — outside the closed period
    const stored770005 = await db.ypayDocuments.filter((d) => d.serialNumber === '770005').first()
    expect(stored770005).toBeUndefined()
    const stored990003 = await db.ypayDocuments.filter((d) => d.serialNumber === '990003').first()
    expect(stored990003).toBeDefined()
  })

  it('does not repair an existing document whose date falls in a closed period either', async () => {
    await db.ypayDocuments.add({
      transactionId: 'ypay-import:990003',
      url: '',
      serialNumber: '990003',
      docType: YpayDocType.TaxInvoiceReceipt,
      createdAt: '2026-09-05T12:00:00.000Z', // stub, needs repair
    })
    await db.vatPayments.add({
      periodLabel: 'יולי-אוגוסט 2026', periodStart: '2026-07-01', periodEnd: '2026-08-31',
      paymentDate: '2026-09-10',
    } as any)
    const summary = await parseAndImport()
    expect(summary.skippedClosedPeriod).toContain('990003')
    const stored = await db.ypayDocuments.filter((d) => d.serialNumber === '990003').first()
    expect(stored?.amount).toBeUndefined() // untouched — still the stub
  })
})
