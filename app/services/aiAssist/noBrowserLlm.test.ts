import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// agents-ai falls back to process.env.NEXT_PUBLIC_GEMINI_API_KEY, so any browser
// file that imports it (or a wrapper of it) gets the key built into public
// JavaScript. A grep of our own code for the variable finds nothing.
const FORBIDDEN = /import\s+(?!type\b)[^;'"]*?from\s+['"](agents-ai(\/core)?|@\/app\/services\/(llm|llm\/(index|geminiClient|anthropicClient)|geminiService|aiAssist\/tasks))['"]/

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)])

describe('no LLM client in browser code', () => {
  it('recognises the imports that leaked the key, and allows types', () => {
    expect(FORBIDDEN.test(`import { getLLMClient } from '@/app/services/llm'`)).toBe(true)
    expect(FORBIDDEN.test(`import { extractEventDates } from '@/app/services/geminiService'`)).toBe(true)
    expect(FORBIDDEN.test(`import type { LLMProvider } from '@/app/services/llm/types'`)).toBe(false)
  })

  it('finds none in components, pages or the browser client', () => {
    const files = walk(path.resolve(__dirname, '../..')).filter(f => f.endsWith('.tsx') || f.endsWith('aiAssist/client.ts'))
    expect(files.length).toBeGreaterThan(50)
    expect(files.filter(f => FORBIDDEN.test(readFileSync(f, 'utf8')))).toEqual([])
  })
})
