import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
vi.stubGlobal('React', React)
vi.mock('./Modal', () => ({ default: ({ children }: { children: React.ReactNode }) => children }))
vi.mock('@/app/services/firebaseAuthService', () => ({ signInWithGoogle: vi.fn(), signInWithEmail: vi.fn(), registerWithEmail: vi.fn() }))
import AuthModal from './AuthModal'

it('opens with Google, offers email, and has no other way in', () => {
  const html = renderToStaticMarkup(<AuthModal isOpen onClose={() => {}} />)
  expect(html).toContain('המשך עם Google')
  const labels = [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map(m => m[1].trim())
  expect(labels).toEqual(['Google', 'אימייל'])
  expect(html).not.toContain('<input')
})
