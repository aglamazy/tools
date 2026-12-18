import { db } from '@/app/db/financeDB'
import { isBlankIncomePlaceholder } from '@/app/components/business/vatExpenseScope'

const FLAG_KEY = 'migration.cleanupBlankYpayDocuments.v1'

/** Remove legacy receipt placeholders through Dexie so deletion tombstones are written. */
export async function cleanupBlankYpayDocuments(): Promise<number> {
  const rows = await db.ypayDocuments.toArray()
  const ids = rows
    .filter((row) => row.id != null && isBlankIncomePlaceholder(row.docType, row.amount, row.url))
    .map((row) => row.id!)
  if (ids.length > 0) await db.ypayDocuments.bulkDelete(ids)
  return ids.length
}

export async function runCleanupBlankYpayDocumentsOnce(): Promise<void> {
  try {
    if (await db.appSettings.where('key').equals(FLAG_KEY).first()) return
    const removed = await cleanupBlankYpayDocuments()
    await db.appSettings.add({
      key: FLAG_KEY,
      value: { ranAt: new Date().toISOString(), removed },
      updatedAt: new Date().toISOString(),
    })
    console.log(`[migration:${FLAG_KEY}] removed ${removed} blank ypay placeholder(s)`)
  } catch (error) {
    console.error(`[migration:${FLAG_KEY}] failed:`, error)
  }
}
