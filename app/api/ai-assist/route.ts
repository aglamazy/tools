// Server side of the AI helpers on /app/gmail and /app/todo. They used to call
// Gemini from the browser, which built the key into public JavaScript.
// Signed-in users only; the caller picks an action, the prompts stay here.
import { NextRequest, NextResponse } from 'next/server'
import { withServiceCall } from 'agents-observe/next'
import { requireAuth } from '@/app/lib/apiGuard'
import { extractEventDates, generateArchiveQuery } from '@/app/services/geminiService'
import { classifyLeads, writeLetterSection, type LetterInput } from '@/app/services/aiAssist/tasks'

export const maxDuration = 60

const MAX_BODY_CHARS = 200_000

const LETTER_FIELDS = ['language', 'fullName', 'taskTitle', 'leadContext', 'fieldOfStudy', 'institution', 'cvGist'] as const

const isText = (v: unknown): v is string => typeof v === 'string'
const invalid = () => NextResponse.json({ error: 'Invalid body' }, { status: 400 })

async function handler(req: NextRequest) {
  const guard = await requireAuth(req)
  if (guard.error) return guard.error

  const raw = await req.text()
  if (raw.length > MAX_BODY_CHARS) return NextResponse.json({ error: 'Body too large' }, { status: 413 })

  let body: Record<string, unknown>
  try {
    body = JSON.parse(raw)
  } catch {
    return invalid()
  }
  if (!body || typeof body !== 'object') return invalid()

  // Without this the library would look for a key under other names.
  if (!process.env.GEMINI_API_KEY?.trim()) {
    return NextResponse.json({ error: 'חסר מפתח Gemini API בשרת' }, { status: 500 })
  }

  switch (body.action) {
    case 'archive-query':
      if (!isText(body.subject) || !isText(body.from)) return invalid()
      return NextResponse.json(await generateArchiveQuery(body.subject, body.from))

    case 'event-dates': {
      if (!Array.isArray(body.messages)) return invalid()
      const messages = body.messages.filter(m => m && isText(m.id) && isText(m.subject) && isText(m.snippet))
      if (messages.length !== body.messages.length) return invalid()
      return NextResponse.json(await extractEventDates(
        messages.map(m => ({ id: m.id, subject: m.subject, snippet: m.snippet })),
      ))
    }

    case 'classify-leads':
      if (!isText(body.query) || !Array.isArray(body.descriptions) || !body.descriptions.every(isText)) return invalid()
      return NextResponse.json(await classifyLeads(body.query, body.descriptions))

    case 'letter-section':
      if (body.section !== 'opening' && body.section !== 'body' && body.section !== 'closing') return invalid()
      if (!LETTER_FIELDS.every(f => isText(body[f]))) return invalid()
      return NextResponse.json(await writeLetterSection(body as unknown as LetterInput))

    default:
      return invalid()
  }
}

export const POST = withServiceCall((req, ...args) => handler(req as NextRequest, ...args as []))
