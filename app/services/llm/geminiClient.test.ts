import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { chat } = vi.hoisted(() => ({ chat: vi.fn() }))
vi.mock('agents-ai/core', () => ({ createGeminiClient: () => ({ chat }) }))

import { GeminiClient } from './geminiClient'

const options = { system: 's', messages: [{ role: 'user' as const, content: 'hi' }] }

beforeEach(() => {
  chat.mockReset().mockResolvedValue({ text: 'ok' })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('GeminiClient key', () => {
  it.each([undefined, '', '  '])('is a plain error when the server key is %j, even with a public one set', async key => {
    vi.stubEnv('GEMINI_API_KEY', key)
    vi.stubEnv('NEXT_PUBLIC_GEMINI_API_KEY', 'public-key')
    expect(await new GeminiClient().chat(options)).toEqual({ text: '', error: 'חסר מפתח Gemini API' })
    expect(chat).not.toHaveBeenCalled()
  })

  it('uses the server key, and a key given by the caller first', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'server-key')
    await new GeminiClient().chat(options)
    await new GeminiClient().chat({ ...options, apiKey: 'caller-key' })
    expect(chat.mock.calls.map(c => c[0].apiKey)).toEqual(['server-key', 'caller-key'])
  })
})
