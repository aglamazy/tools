'use client'

import { useState } from 'react'

// The page viewer is switched off together with /api/proxy (F48).
export default function FormFillerClient() {
  const [sidebarOpen, setSidebarOpen] = useState(true)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '80vh', background: '#f1f5f9', borderRadius: '0.5rem', overflow: 'hidden' }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        padding: '0.5rem 1rem',
        background: '#1e293b',
        borderBottom: '1px solid #334155',
      }}>
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          style={{
            background: sidebarOpen ? '#3b82f6' : '#475569',
            color: 'white',
            border: 'none',
            borderRadius: '0.375rem',
            padding: '0.4rem 0.75rem',
            fontSize: '0.8rem',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            fontWeight: 600,
          }}
          title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
        >
          {sidebarOpen ? '◄ Sidebar' : '► Sidebar'}
        </button>
      </div>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <div role="status" style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#64748b',
          gap: '0.5rem',
        }}>
          <p dir="rtl" style={{ fontSize: '1.1rem', margin: 0 }}>הצגת דפים חיצוניים לא זמינה כרגע</p>
          <p dir="ltr" style={{ fontSize: '0.9rem', margin: 0 }}>The page viewer is not available right now</p>
        </div>

        {sidebarOpen && (
          <div style={{
            width: '360px',
            minWidth: '360px',
            borderLeft: '2px solid #e2e8f0',
            background: '#f8fafc',
            overflow: 'hidden',
          }}>
            <iframe
              id="sidebar-iframe"
              src="/extension/sidebar"
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
