// PUBLIC ROUTE — dev-only; redeems an opaque, one-time magic-link token.
import { type NextRequest } from 'next/server'
import { verifyDevMagicLink } from '@/app/lib/devMagicLinkAuth'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  return verifyDevMagicLink(request)
}
