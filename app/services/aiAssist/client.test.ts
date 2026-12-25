import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/app/services/firebaseAuthService', () => ({ getIdToken: async () => 'token' }))

import { AI_UNAVAILABLE, classifyLeads, extractEventDates } from './client'

const reply = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('aiAssist browser client', () => {
  it('sends the sign-in token and returns the text', async () => {
    reply(200, { text: '[]' })
    expect(await classifyLeads('music', ['a'])).toEqual({ text: '[]', error: undefined })
    const init = vi.mocked(fetch).mock.calls[0][1]!
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token')
  })

  it.each([
    ['the server has no key', 500, { error: 'no key' }],
    ['Gemini refused', 200, { text: '', error: 'HTTP 403' }],
  ])('says "not available right now" when %s', async (_name, status, body) => {
    reply(status, body)
    expect((await classifyLeads('music', ['a'])).error).toBe(AI_UNAVAILABLE)
  })

  it('says the same when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    expect(await extractEventDates([])).toEqual({ results: [], error: AI_UNAVAILABLE })
  })

  it('asks for a new sign-in on 401', async () => {
    reply(401, { error: 'Unauthorized' })
    expect((await classifyLeads('music', ['a'])).error).toBe('יש להתחבר מחדש')
  })
})
