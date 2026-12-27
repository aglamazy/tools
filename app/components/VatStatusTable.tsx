'use client'

import { formatDisplayDate } from '@/app/lib/dateUtils'
import type { VatStatus } from './TaxProfileSection'

/** Every saved VAT status with its start date and certificate, oldest first. */
export default function VatStatusTable({ statuses }: { statuses: VatStatus[] }) {
  return (
    <table style={{ width: '100%', marginTop: '0.75rem', borderCollapse: 'collapse', fontSize: '0.8rem', color: '#334155' }}>
      <caption style={{ textAlign: 'right', marginBottom: '0.35rem', fontWeight: 600 }}>היסטוריית מעמד מע״מ</caption>
      <thead>
        <tr style={{ background: '#e0f2fe' }}>
          <th style={{ padding: '0.4rem', textAlign: 'right' }}>מעמד</th>
          <th style={{ padding: '0.4rem', textAlign: 'right' }}>תאריך תחילה</th>
          <th style={{ padding: '0.4rem', textAlign: 'right' }}>תעודה</th>
        </tr>
      </thead>
      <tbody>
        {[...statuses].sort((a, b) => a.startDate.localeCompare(b.startDate)).map(status => (
          <tr key={`${status.startDate}-${status.recordedAt}`} style={{ borderTop: '1px solid #e2e8f0' }}>
            <td style={{ padding: '0.4rem' }}>{status.type === 'exempt' ? 'עוסק פטור' : 'עוסק מורשה'}</td>
            <td style={{ padding: '0.4rem' }}>{formatDisplayDate(status.startDate)}</td>
            <td style={{ padding: '0.4rem' }}>
              {status.certificateDriveWebViewLink ? <a href={status.certificateDriveWebViewLink} target="_blank" rel="noopener noreferrer" style={{ color: '#1e40af', textDecoration: 'underline' }}>{status.certificateFileName || 'פתח'}</a> : '—'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
