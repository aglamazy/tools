'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { signInWithCustomToken } from 'firebase/auth'
import { getFirebaseAuth } from '@/app/lib/firebase'

type VerifyResponse = {
  customToken?: string
  error?: string
}

export default function DevTestLoginPage() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (process.env.NODE_ENV === 'production') {
      setError('דף זה אינו זמין')
      return
    }

    const token = new URLSearchParams(window.location.hash.slice(1)).get('token')
    if (!token) {
      setError('קישור התחברות חסר או לא תקין')
      return
    }

    const redeem = async () => {
      try {
        const response = await fetch('/api/auth/dev-magic-link/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        })
        const result = await response.json() as VerifyResponse
        if (!response.ok || !result.customToken) {
          setError(result.error || 'קישור ההתחברות אינו תקין או שפג תוקפו')
          return
        }

        await signInWithCustomToken(getFirebaseAuth(), result.customToken)
        router.replace('/app')
      } catch {
        setError('ההתחברות נכשלה')
      }
    }

    void redeem()
  }, [router])

  return (
    <main style={{ display: 'grid', minHeight: '60vh', placeItems: 'center', padding: '2rem' }}>
      <p role="status">{error || 'מתחבר…'}</p>
    </main>
  )
}
