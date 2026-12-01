/**
 * aglamazo#487: the expense categories a person's VAT section may list —
 * only those of THAT person's businesses (the `businesses` prop of the tab).
 * expCategoryMap holds every business of every household member; reading all
 * of its values put another member's business expenses (and their input VAT)
 * on this person's report. Household-deductible categories are folded into
 * each business's entry, so they stay, and the per-member share check in the
 * caller still decides whether this person has a part of them.
 * View-time only: nothing is written.
 */
export function vatDeductibleCategoryNames(
  expCategoryMap: Map<string, string[]>,
  businessSyncIds: Iterable<string | undefined>,
): Set<string> {
  const names = new Set<string>()
  for (const id of businessSyncIds) {
    if (!id) continue
    for (const n of expCategoryMap.get(id) || []) names.add(n)
  }
  return names
}

/** A closed filing only displays expenses whose transaction date belongs to it. */
export function isDateInVatPeriod(date: Date, periodStart: string, periodEnd: string): boolean {
  const start = new Date(`${periodStart}T00:00:00`)
  const end = new Date(`${periodEnd}T23:59:59.999`)
  return date >= start && date <= end
}

export type VatTotals = { output: number; input: number; net: number }

/** Once filed, the authority's recorded figures are the closed view's source of truth. */
export function closedVatTotals(computed: VatTotals, filed?: Partial<VatTotals>): VatTotals {
  if (!filed) return computed
  const output = typeof filed.output === 'number' ? filed.output : computed.output
  const input = typeof filed.input === 'number' ? filed.input : computed.input
  const net = typeof filed.net === 'number' ? filed.net : output - input
  return { output, input, net }
}

/** Legacy link flow placeholder: a receipt-shaped row with no document. */
export function isBlankIncomePlaceholder(docType: number, amount: number | undefined, url: string | undefined): boolean {
  return docType === 109 && amount == null && !url
}
