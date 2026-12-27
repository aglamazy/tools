import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('@/app/services/gmailService', () => ({ hasGmailAccess: vi.fn(), sendEmail: vi.fn() }))
import { hasGmailAccess, sendEmail } from '@/app/services/gmailService'

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://app.example.com')
  vi.mocked(hasGmailAccess).mockReturnValue(true)
  vi.mocked(sendEmail).mockReset()
})
afterEach(() => vi.unstubAllEnvs())

describe('invitation send outcome', () => {
  it('rejects a failed send, allowing the UI error path instead of success', async () => {
    vi.mocked(sendEmail).mockResolvedValue({ success: false, error: 'Gmail refused' })
    const { sendBusinessInvitation } = await import('./sendBusinessInvitation')
    await expect(sendBusinessInvitation('a@example.com', 'עסק', 'id', 'first')).rejects.toThrow('Gmail refused')
  })
  it('refuses missing Gmail access without sending', async () => {
    vi.mocked(hasGmailAccess).mockReturnValue(false)
    const { sendBusinessInvitation } = await import('./sendBusinessInvitation')
    await expect(sendBusinessInvitation('a@example.com', 'עסק', 'id', 'first')).rejects.toThrow('Gmail')
    expect(sendEmail).not.toHaveBeenCalled()
  })
  it('sends both parts on success', async () => {
    vi.mocked(sendEmail).mockResolvedValue({ success: true })
    const { sendBusinessInvitation } = await import('./sendBusinessInvitation')
    await sendBusinessInvitation('a@example.com', 'עסק', 'id', 'reconnect')
    expect(sendEmail).toHaveBeenCalledWith('a@example.com', expect.any(String), expect.stringContaining('share-invite'), [], expect.stringContaining('share-invite'))
  })
})
