/**
 * Browser side of /api/ai-assist. Holds no key and no LLM library: only types
 * may be imported from tasks.ts and geminiService.ts.
 */
import { getIdToken } from '@/app/services/firebaseAuthService'
import type { EventAnalysis } from '@/app/services/geminiService'
import type { GmailFilterCriteria } from '@/app/services/gmailService'
import type { LetterInput, TextResult } from './tasks'

export const AI_UNAVAILABLE = 'לא זמין כרגע'
const SIGN_IN_AGAIN = 'יש להתחבר מחדש'

/** The user sees one plain sentence; the real cause goes to the console. */
async function call<T>(body: Record<string, unknown>): Promise<Partial<T> & { error?: string }> {
  const failed = (error: string) => ({ error }) as Partial<T> & { error?: string }
  try {
    const token = await getIdToken()
    const res = await fetch('/api/ai-assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    })
    if (res.status === 401) return failed(SIGN_IN_AGAIN)
    const data = await res.json()
    if (!res.ok || data.error) {
      console.error('[aiAssist]', body.action, res.status, data.error)
      return failed(AI_UNAVAILABLE)
    }
    return data
  } catch (err) {
    console.error('[aiAssist] Error:', err)
    return failed(AI_UNAVAILABLE)
  }
}

export async function generateArchiveQuery(
  subject: string,
  from: string,
): Promise<{ criteria?: GmailFilterCriteria; error?: string }> {
  return call({ action: 'archive-query', subject, from })
}

export async function extractEventDates(
  messages: { id: string; subject: string; snippet: string }[],
): Promise<{ results: EventAnalysis[]; error?: string }> {
  const data = await call<{ results: EventAnalysis[] }>({ action: 'event-dates', messages })
  return { results: data.results ?? [], error: data.error }
}

export async function classifyLeads(query: string, descriptions: string[]): Promise<TextResult> {
  const data = await call<TextResult>({ action: 'classify-leads', query, descriptions })
  return { text: data.text ?? '', error: data.error }
}

export async function writeLetterSection(input: LetterInput): Promise<TextResult> {
  const data = await call<TextResult>({ action: 'letter-section', ...input })
  return { text: data.text ?? '', error: data.error }
}
