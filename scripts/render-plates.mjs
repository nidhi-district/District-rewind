// Renders the story artwork to public/wrap/plate-N.jpg and the Home banner to MyApp.
// It serves design/ with Vite and screenshots it in headless Chrome.
import { createServer } from 'vite'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const out = join(root, 'public/wrap')
// the Home banner goes to the app's MyApp folder inside District-proto, else to native/
const appDir = existsSync(join(root, '../MyApp')) ? join(root, '../MyApp') : join(root, 'native')
mkdirSync(appDir, { recursive: true })
const banner = join(appDir, 'DistrictRewindBanner.jpg')
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const sleep = ms => new Promise(r => setTimeout(r, ms))
mkdirSync(out, { recursive: true })

const server = await createServer({ root, configFile: false, logLevel: 'error', server: { host: '127.0.0.1', port: 0 } })
await server.listen()
const base = server.resolvedUrls.local[0]

const port = 9300 + Math.floor(Math.random() * 400)
const browser = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1',
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'plates-'))}`, '--hide-scrollbars', '--force-color-profile=srgb', 'about:blank'], { stdio: 'ignore' })
let ws
for (let i = 0; i < 60 && !ws; i++) {
  try { const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p => p.type === 'page'); if (page) ws = new WebSocket(page.webSocketDebuggerUrl) } catch {}
  if (!ws) await sleep(200)
}
await new Promise(r => { ws.onopen = r })
let id = 0
const waiting = new Map()
ws.onmessage = e => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m); waiting.delete(m.id) }
const send = (method, params = {}) => new Promise(r => { const n = ++id; waiting.set(n, r); ws.send(JSON.stringify({ id: n, method, params })) })

async function shoot(query, file, { scale = 2, clip } = {}) {
  await send('Emulation.setDeviceMetricsOverride', { width: 402, height: 874, deviceScaleFactor: scale, mobile: true })
  const url = `${base}design/plates.html?${query}`
  await send('Page.navigate', { url })
  let ready = false
  for (let i = 0; i < 100; i++) {
    const r = await send('Runtime.evaluate', {
      expression: `location.href === ${JSON.stringify(url)} && (document.body?.dataset.error || document.body?.dataset.ready)`,
      returnByValue: true,
    })
    const state = r.result?.result?.value
    if (state === '1') { ready = true; break }
    if (state) throw new Error(`${url}: ${state}`)
    await sleep(100)
  }
  if (!ready) throw new Error(`The plate did not finish loading: ${url}`)
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92, ...(clip ? { clip: { ...clip, scale: 1 } } : {}) })
  writeFileSync(file, Buffer.from(shot.result.data, 'base64'))
  console.log('wrote', file.replace(root, ''))
}

try {
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 402, height: 874, deviceScaleFactor: 2, mobile: true })
  await send('Page.navigate', { url: `${base}design/plates.html?f=0` })
  await sleep(1500)
  const count = Number((await send('Runtime.evaluate', { expression: 'document.body.dataset.count', returnByValue: true })).result.result.value)
  const staged = String((await send('Runtime.evaluate', { expression: 'document.body.dataset.staged', returnByValue: true })).result.result.value).split(',').filter(Boolean).map(Number)
  for (let f = 0; f < count; f++) await shoot(`f=${f}`, join(out, `plate-${f}.jpg`))
  // the words-first screens also get a plate without their picture, which rises in later
  for (const name of readdirSync(out)) if (/^bg-\d+\.jpg$/.test(name)) unlinkSync(join(out, name))
  for (const f of staged) await shoot(`f=${f}&bg=1`, join(out, `bg-${f}.jpg`))
  // Home banner: the Figma cover with its title, cropped to the 361 × 452 poster slot, grain included
  await shoot('f=0&text=1&grain=1', banner, { scale: 2.5, clip: { x: 0, y: 188, width: 402, height: 503 } })
} finally {
  ws.close()
  browser.kill()
  await server.close()
}
