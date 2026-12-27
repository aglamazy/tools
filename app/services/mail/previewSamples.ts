import { invitationMailInput, receiptMailInput, hoursMailInput } from './businessMail'

export function previewSamples() {
  const to = 'reader@example.com'
  return {
    invitation: invitationMailInput(to, 'עסק לדוגמה', 'example-invitation', 'first'),
    reconnect: invitationMailInput(to, 'עסק לדוגמה', 'example-reconnect', 'reconnect'),
    receipt: receiptMailInput(to, {
      businessName: 'עסק לדוגמה', documentLabel: 'קבלה', serialNumber: '1042', date: '2026-12-01',
      description: 'שירות לדוגמה', amount: 120, pdfAttached: true,
    }),
    hours: hoursMailInput(to, {
      businessName: 'עסק לדוגמה', projectName: 'פרויקט לדוגמה', monthName: 'דצמבר 2026', totalHours: 8,
      invoiceLabel: 'חשבונית מס', invoiceNumber: '1043', invoicePdfAttached: true,
    }),
  }
}

export function previewVariants() {
  const to = 'reader@example.com'
  const receipt = { businessName: 'עסק לדוגמה', documentLabel: 'חשבונית מס קבלה', serialNumber: '1044', date: '2026-12-01', description: 'שירות לדוגמה', amount: 120, pdfAttached: true }
  const hours = { businessName: 'עסק לדוגמה', projectName: 'פרויקט לדוגמה', monthName: 'דצמבר 2026', totalHours: 8, invoiceLabel: 'חשבונית עסקה', invoiceNumber: '1045', invoicePdfAttached: true }
  return {
    'tax-receipt': receiptMailInput(to, receipt),
    'receipt-agorot': receiptMailInput(to, { ...receipt, documentLabel: 'קבלה', serialNumber: '1046', amount: 1240.5 }),
    'receipt-no-pdf': receiptMailInput(to, { ...receipt, documentLabel: 'קבלה', pdfAttached: false, documentUrl: 'https://ypay.example.com/document/view/1044' }),
    'tax-receipt-no-pdf': receiptMailInput(to, { ...receipt, pdfAttached: false, documentUrl: 'https://ypay.example.com/document/view/1044' }),
    'hours-no-invoice': hoursMailInput(to, { ...hours, invoiceNumber: undefined, invoicePdfAttached: false }),
    'hours-transaction-invoice': hoursMailInput(to, hours),
    'hours-invoice-no-pdf': hoursMailInput(to, { ...hours, invoicePdfAttached: false, invoiceUrl: 'https://ypay.example.com/document/pdf/1045' }),
  }
}
