import { sendEmail, type EmailAttachment } from '@/app/services/gmailService'
import { getUser } from '@/app/stores/authStore'
import { renderBusinessMail } from './businessMail'

export const NO_RECIPIENT_MESSAGE = 'לא נמצאה כתובת מייל לחשבון המחובר, המייל לא נשלח'

type MailInput = Parameters<typeof renderBusinessMail>[0]

/** Mails the signed-in user's own address; an account without one gets a message and nothing is sent. */
export async function sendToSignedInUser(
  buildInput: (to: string) => MailInput,
  attachments: EmailAttachment[],
): Promise<{ success: boolean; error?: string; to?: string }> {
  const to = getUser()?.email?.trim()
  if (!to) return { success: false, error: NO_RECIPIENT_MESSAGE }
  const mail = renderBusinessMail(buildInput(to))
  const result = await sendEmail(mail.to, mail.subject, mail.html, attachments, mail.text)
  return { success: result.success, error: result.error, to: mail.to }
}
