import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createServer } from 'vite'
import { checkMail, renderMail } from 'agents-mail'

// Invented settings must be set BEFORE the app's config is imported.
process.env.NEXT_PUBLIC_SITE_URL = 'https://app.example.com'
process.env.NEXT_PUBLIC_PRODUCT = 'aglamazo'
const output = resolve(process.argv[2] || '/mnt/work/ag-general/mail-previews/aglamazo')
const server = await createServer({
  configFile: false, envFile: false, resolve: { alias: { '@': process.cwd() } },
  server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom',
})
try {
  const { previewSamples, previewVariants } = await server.ssrLoadModule('/app/services/mail/previewSamples.ts')
  // Fail if a future template import starts pulling sending or live data into previews.
  for (const id of server.environments.ssr.moduleGraph.idToModuleMap.keys()) {
    if (/gmailService|firebase|financeDB|sendBusinessInvitation/.test(id)) {
      throw new Error(`Preview unexpectedly imports live services: ${id}`)
    }
  }
  await mkdir(output, { recursive: true, mode: 0o755 })
  await writeFile(resolve(output, 'OWNER'), 'owner: ag-general\nrow: aglamazo#516\nexpires: 2027-01-15\n', { mode: 0o644 })
  const samples = { ...previewSamples(), ...previewVariants() }
  for (const [name, input] of Object.entries(samples)) {
    const findings = checkMail(input)
    if (findings.length) throw new Error(`${name}: ${JSON.stringify(findings)}`)
    const mail = renderMail(input)
    await writeFile(resolve(output, `${name}.html`), mail.html, { mode: 0o644 })
    await writeFile(resolve(output, `${name}.txt`), mail.text, { mode: 0o644 })
  }
  console.log(`Four primary mails plus seven variants (HTML and text) written to ${output}; checkMail: ${Object.keys(samples).length}/${Object.keys(samples).length} passed.`)
} finally {
  await server.close()
}
