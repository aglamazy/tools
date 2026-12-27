import { build } from 'vite'
import { mkdir, writeFile, readFile, mkdtemp } from 'node:fs/promises'
import { resolve } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const folder = resolve('.scratch/mail-browser-516')
await mkdir(folder, { recursive: true })
await writeFile(resolve(folder, 'OWNER'), 'owner: ag-general\nrow: aglamazo#516\nexpires: 2027-01-15\n')
await build({
  configFile: false, envFile: false,
  resolve: { alias: { '@': process.cwd() } },
  plugins: [{
    name: 'mail-browser-mocks', enforce: 'pre',
    resolveId(id) {
      if (id === '@/app/config' || id === resolve('app/config')) return '\0mail-config'
      if (id.endsWith('/googleTokenService')) return '\0mail-google'
    },
    load(id) {
      if (id === '\0mail-config') return 'export const branding={name:"דוגמה"};export const siteUrl="https://app.example.com";'
      if (id === '\0mail-google') return 'export const getAccessToken=async()=>"test-token"; export const hasGoogleAccess=async()=>true; export const requestGoogleAccess=async()=>({success:true}); export const clearGoogleAccess=async()=>{};'
    },
  }],
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_PRODUCT': '"aglamazo"' },
  build: {
    outDir: folder, emptyOutDir: false,
    lib: { entry: resolve('scripts/mail-browser-fixture.tsx'), name: 'MailTest', formats: ['iife'], fileName: () => 'fixture.js' },
  },
})
const js = await readFile(resolve(folder, 'fixture.js'), 'utf8')
await writeFile(resolve(folder, 'index.html'), `<!doctype html><meta charset="utf-8"><div id="app"></div><pre id="result"></pre><script>${js.replace(/<\/script/gi, '<\\/script')}</script>`)
const profile = await mkdtemp(resolve(folder, 'chrome-'))
const { stdout } = await promisify(execFile)('google-chrome', ['--headless', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', `--user-data-dir=${profile}`, '--virtual-time-budget=15000', '--dump-dom', `file://${folder}/index.html`], { timeout: 60000, maxBuffer: 10 * 1024 * 1024 })
const result = stdout.match(/<pre id="result">(.*?)<\/pre>/s)?.[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')
if (!result) throw new Error('Browser produced no result')
const measured = JSON.parse(result)
if (measured.passed !== 20) throw new Error(result)
console.log(`Browser: ${result}`)
