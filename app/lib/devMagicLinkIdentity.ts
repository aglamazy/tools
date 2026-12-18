import { createHash } from 'node:crypto'

/** A deterministic Firebase uid makes each test email a separate user. */
export function devMagicLinkUid(email: string): string {
  const digest = createHash('sha256').update(email.trim().toLowerCase()).digest('hex')
  return `dev-magic-link-${digest}`
}
