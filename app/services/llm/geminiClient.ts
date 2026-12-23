import { createGeminiClient } from 'agents-ai/core'
import type { LLMClient, LLMChatOptions, LLMResult, LLMChatWithToolsOptions, LLMResultWithTools } from './types'

/**
 * Default model: the `-latest` alias auto-tracks the freshest stable Flash
 * revision. Cheaper and faster than pinning a specific version, and Google
 * usually rolls reliability fixes (including tool-use regression patches)
 * into the alias before they hit a pinned id. The chat brain can override
 * this per-call via `modelOverride` when it needs to escalate to a heavier
 * model (e.g. when the default jams and returns tool-call pseudocode as text).
 */
const DEFAULT_MODEL = 'gemini-flash-latest'

// agents-ai's client returns English error strings (and runs metering — #237
// — under the hood); this app is Hebrew-only, so map its known error shapes
// back to the same Hebrew messages the hand-rolled fetch() used to produce.
// Downstream (chatProcessor.ts) only checks `.error` for truthiness, not
// content, so exact string parity isn't load-bearing — this is purely to
// keep Hebrew consistent wherever `.error` does surface.
function localizeError(error: string): string {
  if (/missing gemini api key/i.test(error)) return 'חסר מפתח Gemini API'
  if (/rate limit/i.test(error)) return 'חריגה ממכסה. נסה שוב בעוד דקה'
  if (/^Gemini HTTP \d+:/i.test(error)) return `שגיאה בקריאה ל-Gemini (${error})`
  if (/empty response/i.test(error)) return `Gemini לא החזיר תשובה (${error})`
  if (/network error/i.test(error)) return 'שגיאת רשת בקריאה ל-Gemini'
  return 'שגיאה בקריאה ל-Gemini'
}

export class GeminiClient implements LLMClient {
  private client = createGeminiClient({ model: DEFAULT_MODEL })

  async chat(options: LLMChatOptions): Promise<LLMResult> {
    const result = await this.chatWithTools(options)
    return result
  }

  async chatWithTools(options: LLMChatWithToolsOptions): Promise<LLMResultWithTools> {
    const { tools: fnTools, ...rest } = options
    // Resolve the key here and stop when there is none. Left to itself the
    // library goes on to NEXT_PUBLIC_GEMINI_API_KEY, which hides a missing
    // server key behind a public one.
    const apiKey = options.apiKey?.trim() || process.env.GEMINI_API_KEY?.trim()
    if (!apiKey) {
      console.error('[LLM/Gemini] GEMINI_API_KEY is not set on the server')
      return { text: '', error: 'חסר מפתח Gemini API' }
    }
    const response = await this.client.chat({
      ...rest,
      apiKey,
      tools: fnTools?.map(t => ({ name: t.name, description: t.description, parameters: t.parameters })),
    })

    if (response.error) {
      console.error(`[LLM/Gemini] Error:`, response.error)
      return { text: '', error: localizeError(response.error) }
    }

    console.log(
      `[LLM/Gemini:${response.model || DEFAULT_MODEL}] text:`, response.text.length,
      'functionCalls:', response.toolCalls?.length || 0,
      response.toolCalls?.length ? response.toolCalls.map(tc => tc.name).join(',') : '',
    )

    return {
      text: response.text,
      thinking: response.thinking,
      groundingSources: response.groundingSources,
      functionCalls: response.toolCalls,
    }
  }
}
