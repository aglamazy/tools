import type { BudgetTransaction } from '@/app/types/transactions'

export function snapshotUnclassifiedIds(transactions: BudgetTransaction[]): Set<string> {
  return new Set(
    transactions
      .filter((transaction) => !transaction.category || transaction.category.trim() === '')
      .map((transaction) => transaction.id),
  )
}

export function isInUnclassifiedSnapshot(transaction: BudgetTransaction, snapshot: Set<string> | null): boolean {
  return snapshot?.has(transaction.id) ?? (!transaction.category || transaction.category.trim() === '')
}
