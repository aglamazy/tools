import { describe, expect, it } from 'vitest'
import { devMagicLinkUid } from './devMagicLinkIdentity'

describe('devMagicLinkUid', () => {
  it('keeps a test email on one Firebase user regardless of email casing', () => {
    expect(devMagicLinkUid('INFO+AGLAMAZO-TEST-A@EXAMPLE.COM')).toBe(
      devMagicLinkUid('info+aglamazo-test-a@example.com'),
    )
  })

  it('maps the A and B tester identities to different Firebase users', () => {
    expect(devMagicLinkUid('info+aglamazo-test-a@example.com')).not.toBe(
      devMagicLinkUid('info+aglamazo-test-b@example.com'),
    )
  })
})
