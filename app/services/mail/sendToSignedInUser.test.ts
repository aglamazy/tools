import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('@/app/services/gmailService', () => ({ sendEmail: vi.fn() }))
vi.mock('@/app/stores/authStore', () => ({ getUser: vi.fn() }))
vi.mock('@/app/config', () => ({ branding: { name: 'דוגמה' }, siteUrl: 'https://app.example.com' }))
import { sendEmail } from '@/app/services/gmailService'
import { getUser } from '@/app/stores/authStore'
import { hoursMailInput, receiptMailInput } from './businessMail'
import { NO_RECIPIENT_MESSAGE, sendToSignedInUser } from './sendToSignedInUser'

const user = (email: string | null) => ({ uid: 'u1', email, displayName: null, photoURL: null })
const receipt = (to: string) => receiptMailInput(to, {
  businessName: 'עסק', documentLabel: 'קבלה', serialNumber: '1', date: '2026-01-02', description: 'שירות', amount: 100, pdfAttached: false,
})
const hours = (to: string) => hoursMailInput(to, {
  businessName: 'עסק', projectName: 'פרויקט', monthName: 'ינואר 2026', totalHours: 3, invoiceLabel: 'חשבונית מס', invoicePdfAttached: false,
})

beforeEach(() => {
  vi.mocked(sendEmail).mockReset().mockResolvedValue({ success: true })
  vi.mocked(getUser).mockReset()
})

describe.each([['receipt', receipt], ['hours', hours]])('%s mail', (_name, build) => {
  it.each(['a@example.com', 'b@example.com'])('goes to the signed-in user, %s', async email => {
    vi.mocked(getUser).mockReturnValue(user(email))
    expect(await sendToSignedInUser(build, [])).toEqual({ success: true, error: undefined, to: email })
    expect(sendEmail).toHaveBeenCalledTimes(1)
    expect(vi.mocked(sendEmail).mock.calls[0][0]).toBe(email)
  })

  it.each([['no address', user(null)], ['a blank address', user('  ')], ['nobody signed in', null]])('with %s says so and sends nothing', async (_case, current) => {
    vi.mocked(getUser).mockReturnValue(current)
    expect(await sendToSignedInUser(build, [])).toEqual({ success: false, error: NO_RECIPIENT_MESSAGE })
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('passes on a failure from Gmail', async () => {
    vi.mocked(getUser).mockReturnValue(user('a@example.com'))
    vi.mocked(sendEmail).mockResolvedValue({ success: false, error: 'Refused by Gmail' })
    expect(await sendToSignedInUser(build, [])).toMatchObject({ success: false, error: 'Refused by Gmail' })
  })
})
