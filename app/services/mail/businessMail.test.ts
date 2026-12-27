import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkMail } from 'agents-mail'

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://app.example.com')
})
afterEach(() => vi.unstubAllEnvs())

describe('business mail rendering', () => {
  it('renders all four mail types with both parts and no format findings', async () => {
    const { previewSamples } = await import('./previewSamples')
    const { renderBusinessMail } = await import('./businessMail')
    const samples = previewSamples()
    expect(Object.keys(samples)).toHaveLength(4)
    for (const input of Object.values(samples)) {
      expect(checkMail(input)).toEqual([])
      const mail = renderBusinessMail(input)
      expect(mail.html).toContain('dir="rtl"')
      expect(mail.html).toContain('https://app.example.com/icon.png')
      expect(mail.text).toContain(input.content.headline)
      expect(mail.to).toBe('reader@example.com')
    }
  })

  it('builds invitation links from app settings even on a foreign page', async () => {
    vi.stubGlobal('window', { location: { origin: 'https://foreign.example.com' } })
    try {
      const { businessInviteLink, invitationMailInput } = await import('./businessMail')
      expect(businessInviteLink('a&b')).toBe('https://app.example.com/share-invite?id=a%26b')
      expect(invitationMailInput('a@example.com', 'עסק', 'a&b', 'reconnect').content.button?.url).toBe(businessInviteLink('a&b'))
    } finally { vi.unstubAllGlobals() }
  })

  it('uses validated numbers and periods in sentences, facts and branded footers', async () => {
    const { previewSamples, previewVariants } = await import('./previewSamples')
    const samples = previewSamples()
    expect(samples.receipt.subject).toBe('קבלה מספר 1042')
    expect(samples.receipt.content.headline).toBe('הופקה קבלה מספר 1042')
    expect(samples.receipt.content.facts).toContainEqual({ label: 'תאריך', value: '1 בדצמבר 2026' })
    expect(samples.hours.subject).toBe('דוח שעות לדצמבר 2026')
    expect(samples.invitation.shape.state).toBe('ממתין לך')
    for (const [name, input] of Object.entries({ ...samples, ...previewVariants() })) {
      expect(checkMail(input)).toEqual([])
      expect(input.content.footer).toContain('Aglamazo')
      expect(input.shape.brand.color).toBe('#4338ca')
      if (name.includes('no-pdf') || name.includes('no-invoice')) {
        expect(input.content.body.join(' ')).not.toContain('בקובץ PDF')
      }
    }
  })

  it.each(['a@example.com,b@example.com', 'a@example.com;b@example.com', 'A <a@example.com>', 'a@example.com\r\nBcc:b@example.com', 'x'.repeat(255)])('refuses a non-single recipient: %s', async to => {
    const { invitationMailInput } = await import('./businessMail')
    expect(() => invitationMailInput(to, 'עסק', 'id', 'first')).toThrow('כתובת מייל אחת')
  })

  it('keeps untrusted words only in quoted fields and breaks their links', async () => {
    const { receiptMailInput, hoursMailInput, invitationMailInput, renderBusinessMail } = await import('./businessMail')
    const hostile = '<script>alert(1)</script> https://evil.example.com a@evil.example.com'
    const inputs = [
      invitationMailInput('a@example.com', hostile, 'id', 'first'),
      receiptMailInput('a@example.com', { businessName: hostile, documentLabel: 'קבלה', serialNumber: hostile, date: hostile, description: hostile, amount: 10, pdfAttached: true }),
      hoursMailInput('a@example.com', { businessName: hostile, projectName: hostile, monthName: hostile, totalHours: 1, invoiceLabel: 'חשבונית מס', invoiceNumber: hostile, invoicePdfAttached: false }),
    ]
    for (const input of inputs) {
      const { quoted, ...rest } = input.content
      expect(quoted?.some(q => q.text.includes(hostile))).toBe(true)
      expect(JSON.stringify({ ...input, content: rest })).not.toContain(hostile)
      const mail = renderBusinessMail(input)
      expect(mail.html).not.toContain('<script>')
      expect(mail.html).not.toContain('https://evil.example.com')
      expect(mail.text).not.toContain('https://evil.example.com')
    }
  })

  it('keeps YPAY fallback host, and omits the link when PDF is attached', async () => {
    const { receiptMailInput, hoursMailInput } = await import('./businessMail')
    const url = 'https://ypay.example.com/document/view/1042'
    const data = { businessName: 'עסק', documentLabel: 'חשבונית מס קבלה', serialNumber: '1042', date: '2026-12-01', description: '', amount: 100, pdfAttached: false, documentUrl: url }
    expect(receiptMailInput('a@example.com', data).content.button?.url).toBe(url)
    expect(receiptMailInput('a@example.com', { ...data, pdfAttached: true }).content.button).toBeUndefined()
    expect(hoursMailInput('a@example.com', { businessName: 'עסק', projectName: 'פרויקט', monthName: 'דצמבר', totalHours: 1, invoiceLabel: 'חשבונית מס', invoicePdfAttached: false, invoiceUrl: url }).content.button?.url).toBe(url)
  })

  it.each([[120, '₪120'], [1240.5, '₪1,240.50'], [1240.55, '₪1,240.55'], [0.1, '₪0.10'], [99.999, '₪100']])('writes the amount %s as %s in the facts, preview and both parts', async (amount, expected) => {
    const { receiptMailInput, renderBusinessMail } = await import('./businessMail')
    const input = receiptMailInput('a@example.com', { businessName: 'עסק', documentLabel: 'קבלה', serialNumber: '1', date: '2026-12-01', description: '', amount, pdfAttached: true })
    expect(input.content.facts?.[0].value).toBe(expected)
    expect(input.content.preview).toContain(`סכום: ${expected}.`)
    const mail = renderBusinessMail(input)
    expect(mail.html).toContain(expected)
    expect(mail.text).toContain(expected)
  })

  it('refuses localhost mail and missing settings', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'http://localhost:3100')
    const { invitationMailInput, renderBusinessMail } = await import('./businessMail')
    expect(() => renderBusinessMail(invitationMailInput('a@example.com', 'עסק', 'id', 'first'))).toThrow()
    vi.resetModules()
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '')
    await expect(import('./businessMail')).rejects.toThrow('Missing NEXT_PUBLIC_SITE_URL')
  })
})
