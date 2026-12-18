import { db } from '@/app/db/financeDB'
import { notifyDeletionLedgerUpdated } from './deletionLedger'
import { isHouseholdOwnerFromClaims } from './householdService'
import { SYNCED_DB_TABLES } from './syncedTableNames'

const ALLOWED_TABLES = new Set(SYNCED_DB_TABLES)
const AUDIT_KEY = 'defectRowDeletionAudit'

export type DefectRowDeletionOptions = {
  table: string
  ids?: number[]
  syncIds?: string[]
  reason: string
  ref: string
  apply?: boolean
}

export type SafeDeleteRow = Record<string, unknown>

export function projectSafeDeleteRow(table: string, row: Record<string, unknown>): SafeDeleteRow {
  const fields = table === 'transactions'
    ? ['id', 'syncId', 'date', 'description', 'amount', 'category', 'fileId']
    : ['id', 'syncId', 'date', 'description', 'amount', 'fileName']
  return Object.fromEntries(fields.filter((field) => field in row).map((field) => [field, row[field]]))
}

export async function deleteDefectRows(options: DefectRowDeletionOptions): Promise<{
  dryRun: boolean
  rows: SafeDeleteRow[]
  deletedSyncIds: string[]
}> {
  if (!ALLOWED_TABLES.has(options.table as typeof SYNCED_DB_TABLES[number])) throw new Error('Unsupported deletion table')
  if (!options.reason.trim() || !options.ref.trim()) throw new Error('reason and ref are required')
  if (!(await isHouseholdOwnerFromClaims())) throw new Error('Household owner required')
  const ids = new Set(options.ids || [])
  const syncIds = new Set(options.syncIds || [])
  if (ids.size === 0 && syncIds.size === 0) throw new Error('ids or syncIds are required')

  const table = db.table(options.table as never)
  const allRows = await table.toArray() as Record<string, unknown>[]
  const matched = allRows.filter((row) => (row.id != null && ids.has(Number(row.id))) || (typeof row.syncId === 'string' && syncIds.has(row.syncId)))
  const rows = matched.map((row) => projectSafeDeleteRow(options.table, row))
  const dryRun = options.apply !== true
  if (dryRun) return { dryRun: true, rows, deletedSyncIds: [] }

  for (const row of matched) {
    if (row.id != null) await table.delete(row.id as number)
  }
  const deletedSyncIds = matched.map((row) => row.syncId).filter((id): id is string => typeof id === 'string')
  const existing = await db.appSettings.where('key').equals(AUDIT_KEY).first()
  const auditEntry = { at: new Date().toISOString(), table: options.table, syncIds: deletedSyncIds, reason: options.reason, ref: options.ref }
  const audit = Array.isArray(existing?.value) ? [...existing.value, auditEntry] : [auditEntry]
  if (existing) await db.appSettings.update(existing.id!, { value: audit, updatedAt: new Date().toISOString() })
  else await db.appSettings.add({ key: AUDIT_KEY, value: audit, updatedAt: new Date().toISOString() })
  notifyDeletionLedgerUpdated()
  return { dryRun: false, rows, deletedSyncIds }
}
