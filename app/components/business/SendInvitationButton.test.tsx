import { beforeEach, expect, it, vi } from 'vitest'
vi.mock('@/app/services/gmailService', () => ({ hasGmailAccess: vi.fn(() => true), sendEmail: vi.fn() }))
vi.mock('@/app/config', () => ({ branding: { name: 'דוגמה' }, siteUrl: 'https://app.example.com' }))
import { sendEmail } from '@/app/services/gmailService'
import SendInvitationButton from './SendInvitationButton'

beforeEach(() => vi.mocked(sendEmail).mockReset())
it.each([false, true])('the actual button reports the Gmail outcome (success=%s)', async success => {
  vi.mocked(sendEmail).mockResolvedValue({ success, error: success ? undefined : 'Refused by Gmail' })
  const onStatus = vi.fn(), onSent = vi.fn(), onLoading = vi.fn()
  const button = SendInvitationButton({ pending: { to: 'a@example.com', businessName: 'עסק', kind: 'first' },
    link: 'https://app.example.com/share-invite?id=test', loading: false, onStatus, onSent, onLoading })
  await button.props.onClick()
  expect(onStatus).toHaveBeenCalledExactlyOnceWith({ type: success ? 'success' : 'error', message: success ? 'נשלח במייל ל-a@example.com' : 'שליחת מייל נכשלה: Refused by Gmail' })
  expect(onSent).toHaveBeenCalledTimes(success ? 1 : 0)
  expect(onLoading.mock.calls).toEqual([[true], [false]])
})
