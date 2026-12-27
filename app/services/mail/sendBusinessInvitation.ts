import { hasGmailAccess, sendEmail } from '@/app/services/gmailService'
import { invitationMailInput, renderBusinessMail } from './businessMail'

export async function sendBusinessInvitation(to: string, businessName: string, id: string, kind: 'first' | 'reconnect') {
  const mail = renderBusinessMail(invitationMailInput(to, businessName, id, kind))
  if (!await hasGmailAccess()) throw new Error('יש להתחבר ל-Gmail כדי לשלוח את ההזמנה')
  const result = await sendEmail(mail.to, mail.subject, mail.html, [], mail.text)
  if (!result.success) throw new Error(result.error || 'שליחת ההזמנה נכשלה')
}
