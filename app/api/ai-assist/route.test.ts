import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { requireAuth, chat } = vi.hoisted(() => {
  process.env.GEMINI_API_KEY = 'server-key' // geminiService reads it at import
  return { requireAuth: vi.fn(), chat: vi.fn() }
})

vi.mock('@/app/lib/apiGuard', () => ({ requireAuth }))
vi.mock('agents-observe/next', () => ({ withServiceCall: (fn: unknown) => fn }))
vi.mock('agents-ai/core', () => ({ createGeminiClient: () => ({ chat }) }))

import { NextRequest, NextResponse } from 'next/server'
import { POST } from './route'

const post = (body: unknown) => (POST as unknown as (r: NextRequest) => Promise<Response>)(
  new NextRequest('http://localhost:3100/api/ai-assist', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }),
)

const letter = {
  action: 'letter-section', section: 'opening', language: 'German', fullName: 'Dana', taskTitle: 'Fund X',
  leadContext: 'Name: Fund X', fieldOfStudy: 'Music', institution: 'HfM', cvGist: '',
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('GEMINI_API_KEY', 'server-key')
  requireAuth.mockResolvedValue({ uid: 'u1' })
  chat.mockResolvedValue({ text: 'ok' })
})
afterEach(() => vi.unstubAllEnvs())

describe('POST /api/ai-assist', () => {
  it('refuses a caller who is not signed in, before any LLM call', async () => {
    requireAuth.mockResolvedValue({ error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) })
    expect((await post(letter)).status).toBe(401)
    expect(chat).not.toHaveBeenCalled()
  })

  it('stops when the server has no key, instead of letting the library look elsewhere', async () => {
    vi.stubEnv('GEMINI_API_KEY', '')
    vi.stubEnv('NEXT_PUBLIC_GEMINI_API_KEY', 'public-key')
    expect((await post(letter)).status).toBe(500)
    expect(chat).not.toHaveBeenCalled()
  })

  it.each([
    ['not json', '{'],
    ['null', 'null'],
    ['unknown action', { action: 'chat', system: 'x' }],
    ['bad section', { ...letter, section: 'all' }],
    ['missing field', { ...letter, fullName: undefined }],
    ['bad leads', { action: 'classify-leads', query: 'music', descriptions: [1] }],
    ['bad messages', { action: 'event-dates', messages: [{ id: 'a' }] }],
  ])('rejects %s', async (_name, body) => {
    expect((await post(body)).status).toBe(400)
    expect(chat).not.toHaveBeenCalled()
  })

  it('rejects an oversized body', async () => {
    expect((await post({ ...letter, cvGist: 'x'.repeat(200_001) })).status).toBe(413)
  })

  it('writes a letter section with the server key', async () => {
    const res = await post(letter)
    expect(await res.json()).toEqual({ text: 'ok' })
    expect(chat.mock.calls[0][0].apiKey).toBe('server-key')
    expect(chat.mock.calls[0][0].messages[0].content).toContain('The applicant (Dana) is applying to: Fund X.')
  })

  it('classifies leads', async () => {
    chat.mockResolvedValue({ text: '[{"r":"relevant","why":"music"}]' })
    const res = await post({ action: 'classify-leads', query: 'music', descriptions: ['Musikfonds'] })
    expect((await res.json()).text).toContain('relevant')
    expect(chat.mock.calls[0][0].messages[0].content).toContain('1. Musikfonds')
  })

  it('returns the Gmail filter criteria', async () => {
    chat.mockResolvedValue({ text: '{"from":"a@b.com","subject":"order"}' })
    const res = await post({ action: 'archive-query', subject: 'Your order 1', from: 'a@b.com' })
    expect(await res.json()).toEqual({ criteria: { from: 'a@b.com', subject: 'order' } })
  })

  it('returns event dates', async () => {
    const results = [{ id: 'm1', eventDate: '2026-01-01', eventDescription: 'webinar' }]
    chat.mockResolvedValue({ text: JSON.stringify(results) })
    const res = await post({ action: 'event-dates', messages: [{ id: 'm1', subject: 's', snippet: 't' }] })
    expect(await res.json()).toEqual({ results })
  })
})
