import '@fontsource-variable/unbounded'
import './wrap.css'
import { FRAMES, CLIP, type Rect } from './frames'
import { grainTile } from './grain'
import { frag, vert, MOVES } from './shader'
import * as sfx from './sound'

declare global { interface Window { __REWIND_PLATES__?: string[]; __REWIND_BG__?: Record<number, string>; __REWIND_CLIP__?: string } } // __WRAP_NATIVE__ and webkit come from ../config.ts

/* ───────────────────────── helpers ───────────────────────── */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const ease = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
const query = new URLSearchParams(location.search)
const native = Boolean(window.__WRAP_NATIVE__)
const bridge = (m: Record<string, string>) => window.webkit?.messageHandlers.wrap?.postMessage(m)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const base = import.meta.env.BASE_URL
const plateSrc = (i: number) => window.__REWIND_PLATES__?.[i] ?? `${base}wrap/plate-${i}.jpg`
const bgSrc = (i: number) => window.__REWIND_BG__?.[i] ?? `${base}wrap/bg-${i}.jpg`
const N = FRAMES.length
const W = 402, H = 874
const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')
const store = { get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } } }

/* words first: they rise in the middle, glide up, then the picture rises in under them */
const LIFT_AT = 1.5, LIFT_FOR = .8, REVEAL_AT = 1.95, REVEAL_FOR = 1.05
const STAGE_END = REVEAL_AT + REVEAL_FOR
const staged = (i: number) => !!FRAMES[i]?.stage
const isClip = (i: number) => !!FRAMES[i]?.clip
/** screens that also have a plate without their picture */
const needsBg = (i: number) => staged(i) || isClip(i)

/* where each screen's subject sits (0..1), so portals and melts centre on it */
const FOCUS: [number, number][] = FRAMES.map(f => {
  if (f.focus) return [f.focus[0] / W, f.focus[1] / H]
  const img = f.layers.find(l => l.kind === 'img')
  if (!img || img.kind !== 'img') return [.5, .5]
  const left = img.left.endsWith('%') ? W * parseFloat(img.left) / 100 : img.left.startsWith('calc') ? W / 2 + 12 : parseFloat(img.left)
  const x = img.centered ? left : left + img.width / 2
  return [clamp(x / W, .2, .8), clamp((img.top + img.height / 2) / H, .2, .8)]
})
const MOVE = FRAMES.map(f => MOVES[f.next?.move ?? 'swipe'])
const MELT = FRAMES.map(f => f.next?.amt ?? 1)

/* ───────────────────────── DOM ───────────────────────── */
const app = document.getElementById('app')!
const icon = {
  close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  share: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3.5M7.5 8L12 3.5 16.5 8"/><path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v6A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5H16"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9.5l6 6 6-6"/></svg>',
  again: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4.5V8h3.5"/></svg>',
  sound: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  muted: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
}
app.innerHTML = `
  <div class="view">
    <canvas class="gl" aria-hidden="true"></canvas>
    <div class="screen"></div>
    <div class="grain"></div>
    <button class="ui close" aria-label="Close">${icon.close}</button>
    <button class="ui sound" aria-label="Sound"></button>
    <button class="ui share" aria-label="Share this screen">${icon.share}</button>
    <button class="ui next" aria-label="Next">${icon.down}</button>
  </div>`
const view = app.querySelector<HTMLElement>('.view')!, screen = app.querySelector<HTMLElement>('.screen')!
const canvas = app.querySelector<HTMLCanvasElement>('canvas.gl')!, grain = app.querySelector<HTMLElement>('.grain')!
const nextBtn = app.querySelector<HTMLButtonElement>('.ui.next')!, soundBtn = app.querySelector<HTMLButtonElement>('.ui.sound')!
const tile = grainTile()
grain.style.backgroundImage = `url(${tile})`
const showSound = () => { soundBtn.innerHTML = sfx.isMuted() ? icon.muted : icon.sound; soundBtn.setAttribute('aria-label', sfx.isMuted() ? 'Turn sound on' : 'Turn sound off') }
sfx.setMuted(store.get('rewind-muted') === '1')
showSound()

/* ───────────────────────── copy ─────────────────────────
   Each block sits where its screen puts it and comes in one of a few ways (words rising,
   letters, a wave, a fade, a punch, typing). Numbers count up, [data-scramble] decodes and
   [data-roll] spins and lands, inside their lines. On words-first screens the first block
   starts in the middle of the screen and glides up to its place. */
const FX = '[data-count],[data-scramble],[data-roll]'
const eachText = (html: string, fn: (t: string) => string) => html.replace(/(^|>)([^<]+)(?=<|$)/g, (_, a: string, t: string) => a + fn(t))
const words = (t: string) => t.split(/(\s+)/).map(w => /^\s+$/.test(w) || !w ? w : `<span class="w">${w}</span>`).join('')
const letters = (t: string) => t.split(/(\s+)/).map(w => /^\s+$/.test(w) || !w ? w : `<span class="word">${[...w].map(ch => `<span class="c">${ch}</span>`).join('')}</span>`).join('')

type Fx = { el: HTMLElement; kind: 'count' | 'scramble' | 'roll'; final: string; at: number; list: string[]; last: string }
type Block = { el: HTMLElement; lift: HTMLElement; delay: number; anim: string; typed: HTMLElement | null; full: string; fx: Fx[]; rise: number }
const blocks: Block[][] = FRAMES.map(f => f.text.map(t => {
  const el = document.createElement('div')
  const anim = t.anim ?? 'rise'
  el.className = `t a-${anim}`
  el.setAttribute('style', t.style)
  const delay = t.delay ?? 0
  el.style.setProperty('--b', `${delay}ms`)
  const html = anim === 'letters' ? eachText(t.html, letters) : anim === 'rise' || anim === 'punch' || anim === 'wave' ? eachText(t.html, words) : t.html
  el.innerHTML = `<div class="lift">${html}</div>`
  const lift = el.firstElementChild as HTMLElement
  // an animated number or name is one piece that rises with the words around it
  const fx: Fx[] = [...el.querySelectorAll<HTMLElement>(FX)].map(s => {
    const final = s.dataset.format === 'inr' ? inr(Number(s.dataset.count)) : (s.textContent ?? '')
    s.textContent = final
    s.classList.add('w', 'fx')
    const kind = s.dataset.count !== undefined ? 'count' : s.dataset.roll !== undefined ? 'roll' : 'scramble'
    return { el: s, kind, final, at: 0, list: (s.dataset.roll ?? '').split('|'), last: '' } as Fx
  })
  const ws = [...el.querySelectorAll<HTMLElement>('.w')]
  const step = anim === 'wave' ? 70 : 55
  ws.forEach((w, n) => w.style.setProperty('--d', `${n * step}ms`))
  fx.forEach(x => { x.at = (delay + Math.max(0, ws.indexOf(x.el)) * step) / 1000 + .25 })
  el.querySelectorAll<HTMLElement>('.c').forEach((c, n) => c.style.setProperty('--d', `${n * 38}ms`))
  const typed = el.querySelector<HTMLElement>('[data-type]')
  let full = ''
  if (typed) { full = typed.textContent ?? ''; typed.innerHTML = '<span class="typed"></span><span class="caret"> |</span>' }
  screen.appendChild(el)
  return { el, lift, delay, anim, typed: typed?.querySelector<HTMLElement>('.typed') ?? null, full, fx, rise: 0 }
}))

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*'
const scrambleAt = (final: string, p: number, seed: number) => {
  // letters lock in from left to right; the rest flicker
  const lock = Math.floor(p * (final.length + 4)) - 4
  return [...final].map((ch, k) => ch === ' ' || k < lock ? ch : GLYPHS[Math.floor((Math.sin(seed * 7.1 + k * 13.3) * .5 + .5) * GLYPHS.length) % GLYPHS.length]).join('')
}
const ROLL = [0, .13, .28, .46, .7, 1.02] // the spin slows down onto the last item
const rollAt = (list: string[], s: number) => { let k = 0; while (k < list.length - 1 && s >= (ROLL[k + 1] ?? 1.02 + (k - 4) * .35)) k++; return k }

/* ───────────────────────── layout ───────────────────────── */
let rect = { x: 0, y: 0, w: W, h: H }, dpr = 1, scale = 1
function layout() {
  const vw = innerWidth, vh = innerHeight
  // a phone fills the screen; anything wider gets a phone-shaped column
  const cw = vw / vh > .62 ? Math.round(vh * W / H) : vw
  view.style.width = `${cw}px`
  scale = Math.max(cw / W, vh / H)
  rect = { x: (cw - W * scale) / 2, y: (vh - H * scale) / 2, w: W * scale, h: H * scale }
  screen.style.transform = `translate(${rect.x}px, ${rect.y}px) scale(${scale})`
  dpr = Math.min(devicePixelRatio || 1, 2)
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(vh * dpr)
  gl.viewport(0, 0, canvas.width, canvas.height)
}

/* ───────────────────────── WebGL ───────────────────────── */
const gl = canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: false })!
const shader = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s }
const prog = gl.createProgram()!
gl.attachShader(prog, shader(gl.VERTEX_SHADER, vert)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog); gl.useProgram(prog)
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
const aPos = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)
const U = Object.fromEntries(['uA', 'uB', 'uAbg', 'uBbg', 'uRect', 'uRes', 'uF', 'uTime', 'uIdle', 'uAmt', 'uMode', 'uFocA', 'uFocB', 'uRevA', 'uRevB',
  'uV', 'uVRA', 'uVRB', 'uVA', 'uVB', 'uVKey'].map(n => [n, gl.getUniformLocation(prog, n)]))
gl.uniform1i(U.uA, 0); gl.uniform1i(U.uB, 1); gl.uniform1i(U.uAbg, 2); gl.uniform1i(U.uBbg, 3); gl.uniform1i(U.uV, 4)
gl.uniform3fv(U.uVKey, CLIP.black)

/* ───────────────────────── the hand clip ─────────────────────────
   One muted video, uploaded to a texture while a clip screen is on screen. Between "Guess who
   made the cut?" and "YOU" the scroll sets its time; resting on "YOU" the page moves the time on
   itself, at normal speed, and holds the last frame. It is only ever seeked, never left playing:
   iOS won't advance a video it considers off screen, but it will seek one.
   The app bundle carries it inline (base64), the dev server serves public/wrap/hand.mp4. */
const G = FRAMES.findIndex(fr => fr.clip), Y = G + 1
const clipSrc = () => {
  const b64 = window.__REWIND_CLIP__
  if (!b64) return `${base}wrap/hand.mp4`
  const bin = atob(b64), bytes = new Uint8Array(bin.length)
  for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k)
  return URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }))
}
const clip = document.createElement('video')
clip.muted = true; clip.defaultMuted = true; clip.playsInline = true; clip.preload = 'auto'; clip.loop = false
for (const a of ['muted', 'playsinline', 'webkit-playsinline']) clip.setAttribute(a, '')
clip.className = 'clipsrc'
clip.src = clipSrc()
view.appendChild(clip)
const clipTex = gl.createTexture()!
let clipPrimed = false, clipBusy = 0, clipWant = 0, clipHold = CLIP.morphEnd, clipTexSized = false, clipBroken = ''
const clipReady = () => !clipBroken && clipPrimed && clip.readyState >= 2
function clipSeek(t: number) {
  t = Math.round(t * 24) / 24 // the clip's own frames
  clipWant = t
  if (!clipPrimed || !clip.paused) return
  if (clipBusy && performance.now() - clipBusy < 400) return
  if (Math.abs(clip.currentTime - t) < .02) return
  clipBusy = performance.now()
  clip.currentTime = t
}
clip.addEventListener('seeked', () => { clipBusy = 0; if (clip.paused && Math.abs(clip.currentTime - clipWant) > .02) clipSeek(clipWant) })
/** iOS hands out frames only once a video has played: play a moment, then park it */
function primeClip() {
  if (clipPrimed) return
  const done = () => { clip.pause(); clipPrimed = true; clipBusy = 0; clipSeek(clipWant) }
  const p = clip.play()
  if (p) p.then(done).catch(() => { /* waits for the first tap */ })
  else done()
}
// iOS fetches no frames until something plays the video, so start it as soon as it knows its size
clip.addEventListener('loadedmetadata', primeClip)
clip.addEventListener('loadeddata', primeClip)
/** returns false, and falls back to the plates for good, if this WebView won't hand frames to WebGL */
function uploadClip() {
  try { uploadClipFrame(); return true } catch (e) { clipBroken = String(e); return false }
}
function uploadClipFrame() {
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, clipTex)
  if (!clipTexSized) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, clip)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    clipTexSized = true
  } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGB, gl.UNSIGNED_BYTE, clip)
}
const rectUv = (rc: Rect) => [rc.left / W, rc.top / H, rc.width / W, rc.height / H] as const
const lerpRect = (a: Rect, b: Rect, k: number): Rect => ({ left: lerp(a.left, b.left, k), top: lerp(a.top, b.top, k), width: lerp(a.width, b.width, k), height: lerp(a.height, b.height, k) })
/** the clip's time and rect for a scroll position, and whether it should be playing */
function clipState(t: number, atRest: boolean) {
  const gR = FRAMES[G].clip!.rect, yR = FRAMES[Y].clip!.rect
  if (t <= G) return { time: 0, rect: gR, play: false }
  if (t >= Y) return { time: clipHold, rect: yR, play: atRest && Math.abs(t - Y) < 1e-3 }
  // between the two: the turn takes the whole scroll; if the clip had played on, its tail goes first
  const f = t - G, k = clipHold > CLIP.morphEnd + .05 ? .7 : 1, turn = clamp(f / k)
  const time = f <= k ? turn * CLIP.morphEnd : CLIP.morphEnd + (f - k) / (1 - k) * (clipHold - CLIP.morphEnd)
  return { time, rect: lerpRect(gR, yR, ease(turn)), play: false }
}

/* plates: key i is a screen, key ~i is that screen without its picture */
const images = new Map<number, HTMLImageElement>()
const decoded = new Set<number>() // WebKit can upload a loaded but undecoded image as black
const textures = new Map<number, WebGLTexture>()
const bgKey = (i: number) => -1 - i
function loadOne(key: number, src: string) {
  if (images.has(key)) return
  const im = new Image(); im.decoding = 'async'; im.src = src
  images.set(key, im)
  im.decode().then(() => decoded.add(key), () => { if (im.naturalWidth) decoded.add(key) })
}
function loadPlate(i: number) {
  if (i < 0 || i >= N) return
  loadOne(i, plateSrc(i))
  if (needsBg(i)) loadOne(bgKey(i), bgSrc(i))
}
function texture(key: number) {
  const hit = textures.get(key); if (hit) return hit
  const im = images.get(key)
  if (!im || !decoded.has(key) || !im.naturalWidth) return null
  const t = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  textures.set(key, t)
  // keep the GPU light: only the screens around where you are
  const at = key >= 0 ? key : -1 - key
  for (const k of [...textures.keys()]) { const i = k >= 0 ? k : -1 - k; if (Math.abs(i - at) > 2) { gl.deleteTexture(textures.get(k)!); textures.delete(k) } }
  return t
}
/** the screen's full plate and its background plate (the same one when it isn't words-first) */
function plates(i: number): [WebGLTexture, WebGLTexture] | null {
  loadPlate(i)
  const full = texture(i)
  if (!full) return null
  const bg = needsBg(i) ? texture(bgKey(i)) : full
  return bg ? [full, bg] : null
}

/* ───────────────────────── state ───────────────────────── */
let pos = 0, current = -1, arrivedAt = 0, dragging = false, animating = false
const seen = new Set<number>()   // screens whose picture has already been shown
let fired = new Set<string>()    // one-off sounds already played on this arrival
const sinceArrival = (now: number) => (now - arrivedAt) / 1000
/** how far a screen's picture has risen in */
function reveal(i: number, now: number) {
  if (!staged(i)) return 1
  if (i === current) return reduced ? 1 : ease(clamp((sinceArrival(now) - REVEAL_AT) / REVEAL_FOR))
  return seen.has(i) ? 1 : 0
}

function arrive(i: number, now: number) {
  if (i === G) clipHold = CLIP.morphEnd
  const revisit = seen.has(i)
  current = i; arrivedAt = now - (revisit && staged(i) ? STAGE_END * 1000 : 0); fired = new Set()
  if (revisit && staged(i)) fired.add('reveal')
  for (let k = i - 1; k <= i + 2; k++) loadPlate(k)
  blocks.forEach((list, f) => list.forEach((b, k) => {
    const on = f === i
    b.el.classList.toggle('in', on)
    if (b.typed) b.typed.textContent = on ? '' : b.full
    b.fx.forEach(x => { x.el.textContent = on && x.kind === 'count' ? (x.el.dataset.format === 'inr' ? inr(0) : '0') : x.final; x.last = '' })
    // words-first: measure how far the first block sits from the middle of the screen
    b.rise = 0
    if (on && k === 0 && staged(f)) b.rise = Math.max(0, (H - b.el.offsetHeight) / 2 - b.el.offsetTop)
  }))
  nextBtn.innerHTML = i === N - 1 ? icon.again : icon.down
  nextBtn.setAttribute('aria-label', i === N - 1 ? 'Watch again' : 'Next')
  if (native && i > 0) bridge({ type: 'haptic', style: 'light' })
}

/* ───────────────────────── frame loop ───────────────────────── */
function render(now: number) {
  const t = clamp(pos, 0, N - 1), near = Math.round(t)
  if (!dragging && !animating && Math.abs(t - near) < 1e-3 && near !== current) arrive(near, now)
  const i = clamp(Math.floor(t), 0, N - 1), f = i < N - 1 ? t - i : 0
  const s = sinceArrival(now)
  const A = plates(i), B = f > 0 ? plates(i + 1) : A

  view.style.backgroundColor = FRAMES[f > .5 ? i + 1 : i].bg
  // the hand clip, when a clip screen is on either side
  const clipA = isClip(i), clipB = f > 0 && isClip(i + 1)
  let useA = false, useB = false
  if (G >= 0 && (clipA || clipB)) {
    const cs = clipState(t, !dragging && !animating)
    if (cs.play && clipPrimed) clipHold = Math.min((clip.duration || 10) - .05, clipHold + clamp((now - lastFrame) / 1000, 0, .1))
    clipSeek(cs.play ? clipHold : cs.time)
    if (clipReady() && uploadClip()) {
      useA = clipA; useB = clipB
      gl.uniform4fv(U.uVRA, rectUv(clipA ? cs.rect : FRAMES[i].clip?.rect ?? CLIP.guess))
      gl.uniform4fv(U.uVRB, rectUv(clipB ? (i + 1 === G ? FRAMES[G].clip!.rect : FRAMES[Y].clip!.rect) : CLIP.guess))
    }
  }
  lastFrame = now
  gl.uniform1f(U.uVA, useA ? 1 : 0); gl.uniform1f(U.uVB, useB ? 1 : 0)
  if (A && B) {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A[0])
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B[0])
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, A[1])
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, B[1])
    gl.uniform4f(U.uRect, rect.x * dpr, rect.y * dpr, rect.w * dpr, rect.h * dpr)
    gl.uniform2f(U.uRes, canvas.width, canvas.height)
    gl.uniform1f(U.uF, f < 1e-4 ? 0 : f)
    gl.uniform1f(U.uTime, now / 1000)
    gl.uniform1f(U.uIdle, reduced ? 0 : 1)
    gl.uniform1f(U.uAmt, MELT[i])
    gl.uniform1i(U.uMode, MOVE[i])
    gl.uniform1f(U.uRevA, reveal(i, now)); gl.uniform1f(U.uRevB, reveal(Math.min(i + 1, N - 1), now))
    gl.uniform2fv(U.uFocA, FOCUS[i]); gl.uniform2fv(U.uFocB, FOCUS[Math.min(i + 1, N - 1)])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    canvas.style.opacity = '1'
  }
  // the picture of a words-first screen arrives with a swell
  if (current >= 0 && staged(current) && !fired.has('reveal') && s >= REVEAL_AT && Math.abs(t - current) < .01) { fired.add('reveal'); sfx.reveal() }
  if (current >= 0 && staged(current) && s >= STAGE_END) seen.add(current)
  if (current >= 0 && !staged(current)) seen.add(current)

  // copy: this screen's words leave as you start to turn the page
  blocks.forEach((list, fi) => list.forEach(b => {
    const d = t - fi, vis = 1 - smooth(.02, .32, Math.abs(d))
    b.el.style.opacity = vis.toFixed(3)
    b.el.style.filter = vis < .999 ? `blur(${((1 - vis) * 6).toFixed(2)}px)` : ''
    b.el.style.visibility = vis < .01 ? 'hidden' : 'visible'
    if (fi !== current) return
    if (b.rise) b.lift.style.transform = `translateY(${(b.rise * (1 - ease(clamp((s - LIFT_AT) / LIFT_FOR)))).toFixed(2)}px)`
    else if (b.lift.style.transform) b.lift.style.transform = ''
    if (b.anim === 'punch' && !fired.has('punch') && s >= b.delay / 1000 + .12) { fired.add('punch'); sfx.punch() }
    if (b.typed) {
      const n = Math.floor(clamp((s - b.delay / 1000 - 1.1) / .045, 0, b.full.length))
      if (b.typed.textContent!.length !== n) { if (n > b.typed.textContent!.length && b.full[n - 1] !== ' ') sfx.key(); b.typed.textContent = b.full.slice(0, n) }
      b.el.classList.toggle('typing', n < b.full.length)
    }
    for (const x of b.fx) {
      const local = s - x.at
      let out = x.final
      if (x.kind === 'count') {
        const to = Number(x.el.dataset.count), v = to * (1 - Math.pow(1 - clamp(local / 1.1), 3))
        out = x.el.dataset.format === 'inr' ? inr(v) : String(Math.round(v))
        if (out !== x.last && local > 0) { if (now - lastTick > 55) { sfx.tick(.035, 2400); lastTick = now } if (local >= 1.1 && x.el.dataset.format === 'inr' && !fired.has('coin')) { fired.add('coin'); sfx.coin() } }
      } else if (x.kind === 'scramble') {
        out = local < .95 ? scrambleAt(x.final, clamp(local / .95), Math.floor(Math.max(0, local) * 24)) : x.final
        if (out !== x.last && local > 0 && local < .95 && now - lastTick > 90) { sfx.tick(.02, 3200); lastTick = now }
      } else {
        const k = rollAt(x.list, Math.max(0, local)), was = x.el.dataset.k
        out = x.list[k]
        if (was !== String(k)) { x.el.dataset.k = String(k); x.el.classList.remove('tick'); void x.el.offsetWidth; x.el.classList.add('tick'); if (local > 0) sfx.tick(.05, k === x.list.length - 1 ? 1300 : 1900) }
      }
      x.last = out
      if (x.el.textContent !== out) x.el.textContent = out
    }
  }))

  if (f > 0 && !reduced) grain.style.backgroundPosition = `${(Math.random() * 128) | 0}px ${(Math.random() * 128) | 0}px`
  requestAnimationFrame(render)
}
let lastTick = 0, lastFrame = 0

/* ───────────────────────── sound for the moves ───────────────────────── */
function playMove(from: number, to: number) {
  if (from === to || from < 0) return
  if (Math.abs(to - from) > 1) { sfx.whoosh(1.6, false, .3, 200, 2600); return }
  const move = FRAMES[Math.min(from, to)].next?.move ?? 'swipe', fwd = to > from
  if (move === 'clip') sfx.morph()
  else if (move === 'shutter') sfx.shutter()
  else if (move === 'iris') sfx.portal()
  else if (move === 'burn') sfx.burn()
  else if (move === 'melt') sfx.whoosh(.9, fwd, .2, 200, 1300)
  else if (move === 'swipeDown' || move === 'drip') sfx.whoosh(.8, !fwd, .32)
  else sfx.whoosh(.8, fwd, .32)
}

/* ───────────────────────── share ─────────────────────────
   The current screen as a picture: its plate, its copy where it sits, Figma's grain on top. */
async function shareImage() {
  const SW = 1080, SH = Math.round(1080 * H / W), k = SW / W
  const c = document.createElement('canvas'); c.width = SW; c.height = SH
  const x = c.getContext('2d')!
  const plate = images.get(current)
  if (plate) { await plate.decode().catch(() => {}); x.drawImage(plate, 0, 0, SW, SH) }
  const sr = screen.getBoundingClientRect()
  for (const b of blocks[current]) {
    const walker = document.createTreeWalker(b.el, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? ''
      const style = getComputedStyle(node.parentElement!)
      if (style.opacity === '0') continue
      const size = parseFloat(style.fontSize) * k
      x.font = `${style.fontWeight} ${size}px "Unbounded Variable", Unbounded, sans-serif`
      x.fillStyle = style.color
      if ('letterSpacing' in x) (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${(parseFloat(style.letterSpacing) || 0) * k}px`
      const ascent = x.measureText('Hg').fontBoundingBoxAscent || size * .97
      for (const m of text.matchAll(/\S+/g)) {
        const range = document.createRange(); range.setStart(node, m.index!); range.setEnd(node, m.index! + m[0].length)
        const r = range.getBoundingClientRect()
        if (!r.width) continue
        x.fillText(m[0], (r.left - sr.left) / scale * k, (r.top - sr.top) / scale * k + ascent)
      }
    }
  }
  const pattern = await new Promise<CanvasPattern | null>(res => { const im = new Image(); im.onload = () => res(x.createPattern(im, 'repeat')); im.src = tile })
  if (pattern) { x.globalCompositeOperation = 'multiply'; x.fillStyle = pattern; x.fillRect(0, 0, SW, SH) }
  return c.toDataURL('image/jpeg', .92)
}
async function share() {
  const image = await shareImage(), caption = 'My District Rewind'
  if (native) { bridge({ type: 'share', image, caption }); return }
  const blob = await (await fetch(image)).blob()
  const file = new File([blob], 'district-rewind.jpg', { type: 'image/jpeg' })
  if (navigator.canShare?.({ files: [file] })) navigator.share({ files: [file], title: caption }).catch(() => {})
  else window.open(image, '_blank')
}

/* ───────────────────────── input ─────────────────────────
   Swipe up, or press the arrow at the bottom, to scrub into the next screen; let go and it settles.
   A tap first finishes a screen that is still bringing its picture in, then moves on.
   The wheel and arrow keys do the same on desktop. */
let anim = 0
function goTo(target: number, dur?: number) {
  target = clamp(target, 0, N - 1)
  playMove(current, target)
  const from = pos, t0 = performance.now(), id = ++anim
  const d = dur ?? 420 + 620 * Math.min(1, Math.abs(target - from))
  animating = true
  const step = (now: number) => {
    if (id !== anim) return
    const k = clamp((now - t0) / d)
    pos = lerp(from, target, ease(k))
    if (k < 1) requestAnimationFrame(step); else { pos = target; animating = false }
  }
  requestAnimationFrame(step)
}
/** a screen still bringing its words and picture in finishes first */
function finishOrAdvance() {
  if (current >= 0 && staged(current) && sinceArrival(performance.now()) < STAGE_END - .1) {
    arrivedAt = performance.now() - STAGE_END * 1000
    return
  }
  if (current >= N - 1) goTo(0, 4200); else goTo(current + 1, 1250)
}
const settle = (v: number) => {
  const d = pos - current
  goTo(d > .18 || v > .0011 ? current + 1 : d < -.18 || v < -.0011 ? current - 1 : current)
}
let startY = 0, startPos = 0, startT = 0, lastY = 0, lastT = 0, vel = 0, moved = false
addEventListener('pointerdown', e => {
  sfx.unlock(); primeClip()
  if (e.target instanceof Element && e.target.closest('.ui')) return
  anim++; animating = false; dragging = true; moved = false
  startY = lastY = e.clientY; startPos = pos; startT = lastT = performance.now(); vel = 0
})
addEventListener('pointermove', e => {
  if (!dragging) return
  const now = performance.now(), dy = startY - e.clientY, span = innerHeight * .8
  if (Math.abs(dy) > 6) moved = true
  pos = clamp(startPos + dy / span, Math.max(0, current - 1), Math.min(N - 1, current + 1))
  vel = lerp(vel, (lastY - e.clientY) / span / Math.max(1, now - lastT), .5)
  lastY = e.clientY; lastT = now
})
const release = () => {
  if (!dragging) return
  dragging = false
  if (!moved && performance.now() - startT < 350) { pos = current; finishOrAdvance(); return }
  settle(vel)
}
addEventListener('pointerup', release)
addEventListener('pointercancel', release)
let wheelTimer = 0
addEventListener('wheel', e => {
  e.preventDefault()
  anim++; animating = false; dragging = true
  pos = clamp(pos + e.deltaY / (innerHeight * 1.1), Math.max(0, current - 1), Math.min(N - 1, current + 1))
  clearTimeout(wheelTimer)
  wheelTimer = window.setTimeout(() => { dragging = false; settle(0) }, 140)
}, { passive: false })
const close = () => { if (native) bridge({ type: 'close' }); else goTo(0, 1500) }
addEventListener('keydown', e => {
  sfx.unlock()
  if (e.key === 'ArrowDown' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); finishOrAdvance() }
  if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); goTo(current - 1, 1250) }
  if (e.key === 'Escape') close()
})
app.querySelector('.ui.close')!.addEventListener('click', () => { sfx.tap(); close() })
app.querySelector('.ui.share')!.addEventListener('click', () => { sfx.tap(); share() })
soundBtn.addEventListener('click', () => { sfx.unlock(); sfx.setMuted(!sfx.isMuted()); store.set('rewind-muted', sfx.isMuted() ? '1' : '0'); showSound(); sfx.tap() })
nextBtn.addEventListener('click', () => { sfx.tap(); finishOrAdvance() })
addEventListener('resize', layout)

/* ?debug reports the clip's state and any error to the server it was loaded from (/__log?...) */
if (query.has('debug')) {
  const send = (m: string) => { const im = new Image(); im.src = `/__log?${encodeURIComponent(m)}&${Date.now()}` }
  addEventListener('error', e => send(`error ${e.message} @${e.lineno}:${e.colno}`))
  addEventListener('unhandledrejection', e => send(`rejection ${String(e.reason)}`))
  clip.addEventListener('error', () => send(`video error ${clip.error?.code} ${clip.error?.message}`))
  for (const ev of ['loadedmetadata', 'loadeddata', 'canplay', 'playing', 'pause', 'seeked', 'stalled', 'suspend']) clip.addEventListener(ev, () => send(`video ${ev} rs=${clip.readyState} t=${clip.currentTime.toFixed(2)}`))
  setInterval(() => send(`state pos=${pos.toFixed(2)} cur=${current} rs=${clip.readyState} primed=${clipPrimed} broken=${clipBroken} t=${clip.currentTime.toFixed(2)} paused=${clip.paused} canvas=${canvas.style.opacity} src=${clip.currentSrc.slice(0, 30)}`), 2000)
}

/* ?s=N opens a screen directly (&still shows it finished, &at=1.9 freezes nothing but starts it
   1.9 s in), &t=4.5 parks halfway between two */
layout()
for (let k = 0; k < 3; k++) loadPlate(k)
const requested = Number(query.get('s') ?? window.__WRAP_DEBUG__?.card ?? 0)
const start = Number.isFinite(requested) ? clamp(Math.trunc(requested), 0, N - 1) : 0
pos = start
if (query.has('t')) { pos = Number(query.get('t')); current = Math.floor(pos); for (let k = current - 1; k <= current + 2; k++) loadPlate(k) }
document.fonts.ready.then(() => {
  requestAnimationFrame(now => {
    if (!query.has('t')) {
      if (query.has('still')) seen.add(start)
      // &at=1.9 opens the screen 1.9 s into its sequence, to check the staging
      arrive(start, now - (query.has('still') ? 99000 : Number(query.get('at') ?? 0) * 1000))
    }
    requestAnimationFrame(render)
  })
})
