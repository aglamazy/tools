import { renderMail, type MailInput, type MailShape } from 'agents-mail'
import { branding, siteUrl } from '@/app/config'
import { MONTH_NAMES_HE } from '@/app/lib/dateUtils'

export function assertMailRecipient(to: string): void {
  if (to.length > 254 || !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(to)) {
    throw new Error('יש להזין כתובת מייל אחת תקינה')
  }
}

export function businessInviteLink(id: string): string {
  return `${siteUrl!.replace(/\/$/, '')}/share-invite?id=${encodeURIComponent(id)}`
}

function shape(kind: MailShape['kind']): MailShape {
  return {
    brand: { name: branding.name, logoUrl: `${siteUrl!.replace(/\/$/, '')}/icon.png`, color: '#4338ca' },
    lang: 'he', kind, background: '#eef0f3',
    ...(kind === 'request' ? { state: 'ממתין לך' } : kind === 'done' ? { state: 'הופק' } : {}),
  }
}

const footer = (reason: string) => `המייל נשלח דרך ${branding.name} על ידי בעל העסק, כי ${reason}. לשאלות אפשר להשיב למייל הזה.`
const documentNumber = (value?: string) => value && /^\d{1,20}$/.test(value) ? value : undefined
const reportPeriod = (value: string) => new RegExp(`^(${MONTH_NAMES_HE.join('|')}) [12]\\d{3}$`).test(value) ? value : undefined

/** Whole amounts have no decimals; an amount with agorot always shows two. */
function displayAmount(value: number): string {
  const agorot = Math.round(value * 100) % 100 !== 0
  return value.toLocaleString('he-IL', { minimumFractionDigits: agorot ? 2 : 0, maximumFractionDigits: agorot ? 2 : 0 })
}

function displayDate(value: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined
  const date = new Date(`${value}T00:00:00Z`)
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return undefined
  return `${date.getUTCDate()} ב${MONTH_NAMES_HE[date.getUTCMonth()]} ${date.getUTCFullYear()}`
}

export function invitationMailInput(to: string, businessName: string, id: string, kind: 'first' | 'reconnect'): MailInput {
  assertMailRecipient(to)
  const first = kind === 'first'
  return {
    to, subject: first ? 'הזמנה לשיתוף עסק' : 'קישור התחברות מחדש לעסק',
    shape: shape('request'),
    content: {
      preview: 'קישור לשיתוף העסק ולהזנת סיסמת השיתוף.',
      headline: first ? 'הוזמנת לשיתוף עסק' : 'נוצר עבורך קישור חדש לשיתוף עסק',
      lead: first ? 'בעל העסק הזמין אותך להצטרף לשיתוף.' : 'בעל העסק יצר עבורך קישור חדש לשיתוף.',
      body: ['יש לפתוח את הקישור ולהזין את סיסמת השיתוף שקיבלת מבעל העסק.'],
      quoted: [{ label: 'שם העסק כפי שהוזן על ידי בעל העסק', text: businessName }],
      button: { label: first ? 'קבלת ההזמנה' : 'התחברות מחדש', url: businessInviteLink(id) },
      footer: footer(first ? 'הוזמנת לשיתוף עסק' : 'נוצר עבורך קישור חדש לשיתוף עסק'),
    },
  }
}

export interface ReceiptMailData {
  businessName: string
  documentLabel: string
  serialNumber: string
  date: string
  description: string
  amount: number
  pdfAttached: boolean
  documentUrl?: string
}

export function receiptMailInput(to: string, data: ReceiptMailData): MailInput {
  assertMailRecipient(to)
  const number = documentNumber(data.serialNumber)
  const date = displayDate(data.date)
  const label = data.documentLabel === 'חשבונית מס קבלה' ? 'חשבונית מס קבלה' : 'קבלה'
  const title = `${label}${number ? ` מספר ${number}` : ''}`
  const delivery = data.pdfAttached ? 'המסמך מצורף כקובץ PDF.' : data.documentUrl ? 'אפשר לפתוח את המסמך באמצעות הכפתור.' : 'לקבלת עותק אפשר להשיב לשולח.'
  const amount = `₪${displayAmount(data.amount)}`
  return {
    to, subject: title, shape: shape('done'),
    content: {
      preview: `סכום: ${amount}. ${delivery}`, headline: `הופקה ${title}`,
      lead: 'המסמך הופק ונשלח אליך על ידי בעל העסק.',
      body: [delivery, 'אין צורך בפעולה מצידך.'],
      facts: [{ label: 'סכום', value: amount },
        ...(number ? [{ label: 'מספר מסמך', value: number }] : []),
        ...(date ? [{ label: 'תאריך', value: date }] : [])],
      quoted: [
        { label: 'שם העסק שהזין בעל העסק', text: data.businessName },
        ...(!number ? [{ label: 'מספר המסמך שהזין בעל העסק', text: data.serialNumber }] : []),
        ...(!date ? [{ label: 'תאריך שהזין בעל העסק', text: data.date }] : []),
        ...(data.description ? [{ label: 'תיאור התשלום שהזין בעל העסק', text: data.description }] : []),
      ],
      ...(!data.pdfAttached && data.documentUrl ? { button: { label: 'פתיחת המסמך', url: data.documentUrl } } : {}),
      footer: footer('הופק עבורך מסמך תשלום'),
    },
  }
}

export interface HoursMailData {
  businessName: string
  projectName: string
  monthName: string
  totalHours: number
  invoiceLabel: string
  invoiceNumber?: string
  invoiceUrl?: string
  invoicePdfAttached: boolean
}

export function hoursMailInput(to: string, data: HoursMailData): MailInput {
  assertMailRecipient(to)
  const period = reportPeriod(data.monthName)
  const number = documentNumber(data.invoiceNumber)
  const label = data.invoiceLabel === 'חשבונית עסקה' ? 'חשבונית עסקה' : 'חשבונית מס'
  return {
    to, subject: period ? `דוח שעות ל${period}` : 'דוח שעות לעסק', shape: shape('report'),
    content: {
      preview: 'דוח השעות המפורט מצורף כקובץ Excel.', headline: period ? `דוח השעות ל${period} מוכן` : 'דוח השעות מוכן',
      lead: 'בעל העסק שלח לך סיכום שעות עבודה.',
      body: [`מצורף דוח שעות מפורט בקובץ Excel${data.invoicePdfAttached ? ` וכן ${label} בקובץ PDF` : ''}.`, 'אין צורך בפעולה מצידך.'],
      facts: [{ label: 'סה״כ שעות', value: data.totalHours.toFixed(2) },
        ...(period ? [{ label: 'תקופת הדוח', value: period }] : []),
        ...(number ? [{ label: 'מספר מסמך', value: number }] : [])],
      quoted: [
        { label: 'שם העסק שהזין בעל העסק', text: data.businessName || 'ללא שם' },
        { label: 'שם הפרויקט שהזין בעל העסק', text: data.projectName },
        ...(!period ? [{ label: 'תקופת הדוח שהזין בעל העסק', text: data.monthName }] : []),
        ...(data.invoiceNumber && !number ? [{ label: 'מספר המסמך שהזין בעל העסק', text: data.invoiceNumber }] : []),
      ],
      ...(!data.invoicePdfAttached && data.invoiceUrl ? { button: { label: 'פתיחת החשבונית', url: data.invoiceUrl } } : {}),
      footer: footer('דווחו עבורך שעות עבודה'),
    },
  }
}

export function renderBusinessMail(input: MailInput) {
  if (typeof input.to !== 'string') throw new Error('יש להזין כתובת מייל אחת תקינה')
  assertMailRecipient(input.to)
  return { ...renderMail(input), to: input.to }
}
