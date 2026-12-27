'use client'

import { sendBusinessInvitation } from '@/app/services/mail/sendBusinessInvitation'

type Props = {
  pending: { to: string; businessName: string; kind: 'first' | 'reconnect' }
  link: string
  loading: boolean
  onLoading: (loading: boolean) => void
  onStatus: (status: { type: 'success' | 'error'; message: string }) => void
  onSent: () => void
}

export default function SendInvitationButton({ pending, link, loading, onLoading, onStatus, onSent }: Props) {
  const send = async () => {
    onLoading(true)
    try {
      const id = new URL(link).searchParams.get('id')
      if (!id) throw new Error('חסר מזהה הזמנה')
      await sendBusinessInvitation(pending.to, pending.businessName, id, pending.kind)
      onStatus({ type: 'success', message: `נשלח במייל ל-${pending.to}` })
      onSent()
    } catch (error) {
      onStatus({ type: 'error', message: `שליחת מייל נכשלה: ${error instanceof Error ? error.message : 'שגיאה'}` })
    } finally {
      onLoading(false)
    }
  }
  return <button onClick={send} disabled={loading}
    style={{ padding: '0.55rem 1rem', fontSize: '0.9rem', border: '1px solid #93c5fd', borderRadius: '0.375rem', background: '#3b82f6', color: 'white', cursor: 'pointer', fontWeight: 600 }}
  >📧 שלח במייל</button>
}
