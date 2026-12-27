import type { EmailAttachment } from '@/app/services/gmailService'

const base64 = (text: string) => btoa(unescape(encodeURIComponent(text)))
const fold = (value: string) => value.replace(/\r?\n/g, '').match(/.{1,76}/g)?.join('\r\n') || ''

/** Alternative text/HTML body nested inside mixed only when files are present. */
export function buildMimeEmail(to: string, subject: string, html: string, text: string, attachments: EmailAttachment[] = []): string {
  if (/[\r\n]/.test(to) || /[,;]/.test(to)) throw new Error('Invalid mail recipient')
  const boundary = `mail_${crypto.randomUUID()}`
  const alternative = `${boundary}_alternative`
  const body = [
    `Content-Type: multipart/alternative; boundary="${alternative}"`, '',
    `--${alternative}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', fold(base64(text)),
    `--${alternative}`, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', fold(base64(html)),
    `--${alternative}--`, '',
  ]
  const headers = [`To: ${to}`, `Subject: =?UTF-8?B?${base64(subject)}?=`, 'MIME-Version: 1.0']
  if (!attachments.length) return [...headers, ...body].join('\r\n')
  const parts = [...headers, `Content-Type: multipart/mixed; boundary="${boundary}"`, '', `--${boundary}`, ...body]
  for (const attachment of attachments) {
    const filename = attachment.filename.replace(/[\r\n"\\]/g, '_')
    if (/[\r\n]/.test(attachment.mimeType)) throw new Error('Invalid attachment type')
    parts.push(`--${boundary}`, `Content-Type: ${attachment.mimeType}; name="${filename}"`,
      'Content-Transfer-Encoding: base64', `Content-Disposition: attachment; filename="${filename}"`, '', fold(attachment.base64))
  }
  return [...parts, `--${boundary}--`, ''].join('\r\n')
}
