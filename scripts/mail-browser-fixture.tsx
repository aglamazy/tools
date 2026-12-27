import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import SendInvitationButton from '../app/components/business/SendInvitationButton'
import { previewSamples } from '../app/services/mail/previewSamples'
import { renderBusinessMail } from '../app/services/mail/businessMail'
import { checkMail } from 'agents-mail'

let succeeds = false
let sent = 0
let requests = 0
window.fetch = async (input, init) => {
  if (!String(input).startsWith('https://www.googleapis.com/gmail/')) throw new Error('Unexpected network request')
  requests++
  const { raw } = JSON.parse(String(init?.body))
  const mime = atob(raw.replace(/-/g, '+').replace(/_/g, '/'))
  if (!mime.includes('text/plain') || !mime.includes('text/html')) throw new Error('Missing MIME alternative')
  return new Response('{}', { status: succeeds ? 200 : 403 })
}

function Screen({ kind }: { kind: 'first' | 'reconnect' }) {
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState({ type: '', message: '' })
  return <><SendInvitationButton pending={{ to: 'reader@example.com', businessName: 'עסק לדוגמה', kind }}
    link="https://app.example.com/share-invite?id=example" loading={loading} onLoading={setLoading}
    onStatus={setStatus} onSent={() => { sent++ }} />
    <output data-kind={status.type}>{status.message}</output></>
}

async function run() {
  const root = createRoot(document.getElementById('app')!)
  for (const input of Object.values(previewSamples())) {
    if (checkMail(input).length) throw new Error('Mail format finding')
    const mail = renderBusinessMail(input)
    if (!mail.html.includes('dir="rtl"') || !mail.text) throw new Error('Missing rendering')
  }
  for (let i = 0; i < 20; i++) {
    succeeds = i % 2 === 1
    flushSync(() => root.render(<Screen key={i} kind={i % 4 < 2 ? 'first' : 'reconnect'} />))
    const button = document.querySelector('button')!
    button.click()
    for (let attempt = 0; attempt < 100; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 10))
      if (document.querySelector('output')?.textContent && !button.disabled) break
    }
    const output = document.querySelector('output')!
    if (output.getAttribute('data-kind') !== (succeeds ? 'success' : 'error')) throw new Error(`Wrong UI outcome ${i}: ${output.textContent}`)
    if (!succeeds && output.textContent?.includes('נשלח במייל')) throw new Error('False success')
  }
  if (sent !== 10 || requests !== 20) throw new Error(`Wrong counts ${sent}/${requests}`)
  document.getElementById('result')!.textContent = JSON.stringify({ passed: 20, sent, requests, rendered: 4 })
}
run().catch(error => { document.getElementById('result')!.textContent = JSON.stringify({ error: String(error) }) })
