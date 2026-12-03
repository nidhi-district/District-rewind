// Builds wrap.html into one self-contained MyApp/DistrictRewind.html for the iOS host:
// the code, the Unbounded font and the screen plates (public/wrap) are all inlined.
// Run `npm run plates` first if the Figma frames changed.
import { build } from 'vite'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const path = name => fileURLToPath(new URL(name, import.meta.url))
const out = path('../dist-wrap/')
// Inside the District app checkout (District-proto/district-rewind) the bundle goes straight to the
// app's MyApp folder; a standalone clone writes it to native/ instead.
const appDir = existsSync(path('../../MyApp/')) ? path('../../MyApp/') : path('../native/')
mkdirSync(appDir, { recursive: true })
const native = appDir + 'DistrictRewind.html'

await build({
  root: path('../'), configFile: false, base: './', publicDir: false, logLevel: 'warn',
  build: { outDir: out, emptyOutDir: true, assetsInlineLimit: 1e9, cssCodeSplit: false, modulePreload: false, rollupOptions: { input: path('../wrap.html') } },
})

let html = await readFile(out + 'wrap.html', 'utf8')
const js = html.match(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/)
const css = html.match(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/)
if (!js || !css) throw Error('The Vite build did not contain the expected entry files')
const script = (await readFile(out + js[1], 'utf8')).replace(/<\/script/gi, '<\\/script')
const styles = await readFile(out + css[1], 'utf8')
const count = (await readdir(path('../public/wrap/'))).filter(n => /^plate-\d+\.jpg$/.test(n)).length
const plates = await Promise.all(Array.from({ length: count }, async (_, i) =>
  `data:image/jpeg;base64,${(await readFile(path(`../public/wrap/plate-${i}.jpg`))).toString('base64')}`))

html = html.replace(js[0], '').replace(css[0], () => `<style>${styles}</style>`)
const bgs = Object.fromEntries(await Promise.all((await readdir(path('../public/wrap/'))).filter(n => /^bg-\d+\.jpg$/.test(n)).map(async n =>
  [Number(n.match(/\d+/)[0]), `data:image/jpeg;base64,${(await readFile(path(`../public/wrap/${n}`))).toString('base64')}`])))
// the hand clip goes in as base64; the page turns it back into a blob URL
const clip = (await readFile(path('../public/wrap/hand.mp4'))).toString('base64')
html = html.replace('</body>', () => `<script>window.__REWIND_PLATES__=${JSON.stringify(plates)};window.__REWIND_BG__=${JSON.stringify(bgs)};window.__REWIND_CLIP__=${JSON.stringify(clip)};</script><script type="module">${script}</script></body>`)
await writeFile(native, html)
console.log(`Bundled the wrap (${(html.length / 1e6).toFixed(1)} MB) to ${native}`)
