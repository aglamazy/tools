import { NextResponse, type NextRequest } from 'next/server'
import {
  createFirebaseCustomTokenIssuer,
  createFirestoreMagicLinkStore,
  createMagicLinkAuth,
} from 'agents-backoffice/auth'
import { getAdminFirestore } from '@/app/lib/firebaseAdmin'
import { devMagicLinkUid } from '@/app/lib/devMagicLinkIdentity'

const DEV_MAGIC_LINK_PATH = '/dev-test-login'

function devOnlyResponse() {
  return NextResponse.json({ error: 'Not found' }, { status: 404 })
}

function getMagicLinkAuth() {
  const linkSecret = process.env.DEV_TEST_MAGIC_LINK_SECRET
  if (!linkSecret) return null

  return createMagicLinkAuth({
    // This app exposes only the bearer-protected issuer below; it never sends email.
    sendEmail: async () => {
      throw new Error('Dev test links are issued directly, never emailed')
    },
    store: createFirestoreMagicLinkStore(getAdminFirestore()),
    issueSession: createFirebaseCustomTokenIssuer({ uidFor: ({ email }) => devMagicLinkUid(email) }),
    linkSecret,
    buildUrl: (token, request) => {
      const url = new URL(DEV_MAGIC_LINK_PATH, request.url)
      // A fragment stays in the browser and is not recorded in server request logs.
      url.hash = new URLSearchParams({ token }).toString()
      return url.toString()
    },
  })
}

function unavailableResponse() {
  return NextResponse.json(
    { error: 'DEV_TEST_MAGIC_LINK_SECRET is not configured' },
    { status: 503 },
  )
}

export async function issueDevMagicLink(request: NextRequest) {
  if (process.env.NODE_ENV === 'production') return devOnlyResponse()
  const magicLink = getMagicLinkAuth()
  return magicLink ? magicLink.issueLinkPOST(request) : unavailableResponse()
}

export async function verifyDevMagicLink(request: NextRequest) {
  if (process.env.NODE_ENV === 'production') return devOnlyResponse()
  const magicLink = getMagicLinkAuth()
  return magicLink ? magicLink.verifyPOST(request) : unavailableResponse()
}
