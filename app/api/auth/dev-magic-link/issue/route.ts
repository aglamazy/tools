// PUBLIC ROUTE — dev-only and bearer protected by DEV_TEST_MAGIC_LINK_SECRET.
import { type NextRequest } from 'next/server'
import { issueDevMagicLink } from '@/app/lib/devMagicLinkAuth'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  return issueDevMagicLink(request)
}
