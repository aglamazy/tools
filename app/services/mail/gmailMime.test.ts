import { afterEach, describe, expect, it, vi } from 'vitest'
vi.mock('@/app/services/googleTokenService', () => ({
  getAccessToken: vi.fn(async () => 'test-token'), hasGoogleAccess: vi.fn(), requestGoogleAccess: vi.fn(),
}))
import { sendEmail, type EmailAttachment } from '@/app/services/gmailService'

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules() })
describe('Gmail MIME sent over the real sendEmail path', () => {
  const excel: EmailAttachment = { filename: 'hours.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', base64: 'ZXhjZWw=' }
  const pdf: EmailAttachment = { filename: 'receipt.pdf', mimeType: 'application/pdf', base64: 'cGRm' }
  it.each([[], [pdf], [excel], [excel, pdf]].map(attachments => ({ attachments })))('includes text and HTML plus every attachment: $attachments', async ({ attachments }) => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await sendEmail('a@example.com', 'מסמך', '<p>שלום</p>', attachments, 'שלום')).toEqual({ success: true })
    const args = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    const raw = Buffer.from(JSON.parse(args[1].body as string).raw, 'base64url').toString('utf8')
    expect(raw).toContain('multipart/alternative')
    expect(raw).toContain('Content-Type: text/plain; charset=UTF-8')
    expect(raw).toContain('Content-Type: text/html; charset=UTF-8')
    expect(raw).toContain(Buffer.from('שלום').toString('base64'))
    expect(raw).toContain(Buffer.from('<p>שלום</p>').toString('base64'))
    expect(raw.includes('multipart/mixed')).toBe(attachments.length > 0)
    expect(raw.match(/Content-Disposition: attachment/g)?.length || 0).toBe(attachments.length)
    for (const attachment of attachments) {
      expect(raw).toContain(attachment.filename)
      expect(raw).toContain(attachment.mimeType)
      expect(raw).toContain(attachment.base64)
    }
  })
  it('returns failure on Gmail refusal', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 403 })))
    expect((await sendEmail('a@example.com', 'מסמך', '<p>שלום</p>', [], 'שלום')).success).toBe(false)
  })
  it.each([
    ['saliko', { success: false, error: 'שליחת מיילים אינה זמינה באתר הזה' }, 0],
    ['aglamazo', { success: true }, 1],
  ])('on the %s site returns the right answer and number of Gmail calls', async (product, answer, calls) => {
    vi.stubEnv('NEXT_PUBLIC_PRODUCT', product)
    vi.resetModules()
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const { getAccessToken } = await import('@/app/services/googleTokenService')
    vi.mocked(getAccessToken).mockClear()
    const site = await import('@/app/services/gmailService')
    expect(await site.sendEmail('a@example.com', 'מסמך', '<p>שלום</p>', [], 'שלום')).toEqual(answer)
    expect(fetchMock).toHaveBeenCalledTimes(calls)
    expect(getAccessToken).toHaveBeenCalledTimes(calls)
  })
})
