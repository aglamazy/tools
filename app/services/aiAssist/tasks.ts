/**
 * Prompts for the AI helpers on /app/todo. Server only: called by
 * /api/ai-assist, never imported by a component (the browser side is client.ts).
 */
import { getLLMClient } from '@/app/services/llm'

export type LetterSection = 'opening' | 'body' | 'closing'

export type LetterInput = {
  section: LetterSection
  language: string
  fullName: string
  taskTitle: string
  leadContext: string
  fieldOfStudy: string
  institution: string
  cvGist: string
}

export type TextResult = { text: string; error?: string }

export async function classifyLeads(query: string, descriptions: string[]): Promise<TextResult> {
  const result = await getLLMClient('gemini').chat({
    apiKey: process.env.GEMINI_API_KEY,
    system: `You classify leads/items by relevance to a user's search.
You are given foundation/scholarship names with metadata (notes, tags, URLs, addresses).
Use ALL available signals — the name, URL domain, notes, tags — to infer what each foundation supports.
For example: "Musik" in the name/URL → music-related. "PO" tag → project oriented. "IO" tag → instrument oriented.

For each item return: {"r": "relevant"|"unknown"|"rejected", "why": "brief reason (5-10 words)"}
- "relevant" = likely matches based on available clues
- "rejected" = clearly does NOT match (e.g. wrong field, in liquidation, not relevant note)
- "unknown" = genuinely cannot tell from available info
Bias toward "relevant" or "rejected" when there are clues. Use "unknown" sparingly.
Return a JSON array of exactly ${descriptions.length} objects. No extra text.`,
    messages: [{
      role: 'user',
      content: `Looking for: "${query}"\n\n${descriptions.map((d, i) => `${i + 1}. ${d}`).join('\n')}`,
    }],
    maxTokens: 4000,
  })
  return { text: result.text, error: result.error }
}

function letterPrompt(input: LetterInput): string {
  if (input.section === 'opening') {
    return `Write ONLY the opening paragraph of a formal application letter in ${input.language}.
The applicant (${input.fullName}) is applying to: ${input.taskTitle}.
Context about the foundation/scholarship:
${input.leadContext}
The applicant studies ${input.fieldOfStudy} at ${input.institution}.
Write 2-3 sentences. Be specific to this foundation. No greeting line, no "Dear", just the opening paragraph.
Return ONLY the paragraph text, no quotes or labels.`
  }
  if (input.section === 'body') {
    return `Translate and adapt the following CV/study description into a formal application letter body paragraph in ${input.language}.
Keep the content faithful but make it read naturally as part of a formal letter.
Source text: "${input.cvGist}"
Return ONLY the translated paragraph text.`
  }
  return `Write ONLY the closing of a formal application letter in ${input.language}.
Include a brief expression of gratitude and a formal sign-off appropriate for ${input.language} culture.
The applicant's name is ${input.fullName}.
Return ONLY the closing text (2-3 lines including the name).`
}

export async function writeLetterSection(input: LetterInput): Promise<TextResult> {
  const result = await getLLMClient('gemini').chat({
    apiKey: process.env.GEMINI_API_KEY,
    system: 'You write formal application letters. Return only the requested text, no labels or markdown.',
    messages: [{ role: 'user', content: letterPrompt(input) }],
    maxTokens: 1000,
  })
  return { text: result.text, error: result.error }
}
