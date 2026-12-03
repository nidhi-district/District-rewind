/* Sound for the wrap, synthesised with Web Audio so it ships with no files and no licences.
   Everything is short and soft: whooshes for page turns, a shimmer when a picture arrives,
   ticks for counters, clicks for typing, a low punch for "YOU", a coin for the savings. */

let ctx: AudioContext | null = null
let out: GainNode | null = null
let noise: AudioBuffer | null = null
let muted = false

/** must be called from a tap or drag: browsers only start audio after a gesture */
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx = new AC()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -18; comp.ratio.value = 3
    out = ctx.createGain(); out.gain.value = muted ? 0 : .7
    out.connect(comp).connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
}
export function setMuted(m: boolean) {
  muted = m
  if (out && ctx) out.gain.setTargetAtTime(m ? 0 : .7, ctx.currentTime, .05)
}
export const isMuted = () => muted

const ready = () => !!ctx && !!out && !muted && ctx.state === 'running'
const now = () => ctx!.currentTime

function env(g: GainNode, t: number, peak: number, attack: number, release: number) {
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release)
}
function noiseSrc() { const s = ctx!.createBufferSource(); s.buffer = noise; s.loop = true; return s }
function tone(type: OscillatorType, freq: number, t: number, peak: number, attack: number, release: number, to?: number) {
  const o = ctx!.createOscillator(), g = ctx!.createGain()
  o.type = type; o.frequency.setValueAtTime(freq, t)
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + attack + release)
  env(g, t, peak, attack, release)
  o.connect(g).connect(out!)
  o.start(t); o.stop(t + attack + release + .05)
}

/** a filtered-noise sweep; up = rising pitch (things arriving from below) */
export function whoosh(dur = .7, up = true, level = .35, from = 300, to = 2400) {
  if (!ready()) return
  const t = now(), s = noiseSrc(), bp = ctx!.createBiquadFilter(), g = ctx!.createGain()
  bp.type = 'bandpass'; bp.Q.value = .9
  bp.frequency.setValueAtTime(up ? from : to, t)
  bp.frequency.exponentialRampToValueAtTime(up ? to : from, t + dur)
  env(g, t, level, dur * .45, dur * .55)
  s.connect(bp).connect(g).connect(out!)
  s.start(t, Math.random()); s.stop(t + dur + .05)
}
/** high glassy partials, for a picture arriving or a portal opening */
export function shimmer(level = .08, count = 7, spread = .5) {
  if (!ready()) return
  const t = now()
  for (let i = 0; i < count; i++) {
    const f = 1400 + Math.random() * 3200, at = t + Math.random() * spread
    tone('sine', f, at, level * (.5 + Math.random() * .5), .01, .5 + Math.random() * .6)
  }
}
export function tick(level = .05, freq = 2200) {
  if (!ready()) return
  tone('triangle', freq, now(), level, .002, .045)
}
export function key() {
  if (!ready()) return
  const t = now(), s = noiseSrc(), hp = ctx!.createBiquadFilter(), g = ctx!.createGain()
  hp.type = 'bandpass'; hp.frequency.value = 2600 + Math.random() * 1400; hp.Q.value = 2.5
  env(g, t, .12, .002, .035)
  s.connect(hp).connect(g).connect(out!)
  s.start(t, Math.random()); s.stop(t + .06)
}
/** the low drop under "YOU" */
export function punch() {
  if (!ready()) return
  const t = now()
  tone('sine', 120, t, .55, .005, .5, 38)
  const s = noiseSrc(), lp = ctx!.createBiquadFilter(), g = ctx!.createGain()
  lp.type = 'lowpass'; lp.frequency.value = 900
  env(g, t, .25, .003, .18)
  s.connect(lp).connect(g).connect(out!)
  s.start(t, Math.random()); s.stop(t + .25)
}
/** two bright bells, for money */
export function coin() {
  if (!ready()) return
  const t = now()
  tone('triangle', 1318.5, t, .12, .004, .35)
  tone('triangle', 1975.5, t + .09, .14, .004, .6)
  tone('sine', 3951, t + .09, .04, .004, .4)
}
/** crackle and a low rush, for the film burn */
export function burn() {
  if (!ready()) return
  const t = now()
  for (let i = 0; i < 26; i++) {
    const at = t + Math.random() * .7, s = noiseSrc(), bp = ctx!.createBiquadFilter(), g = ctx!.createGain()
    bp.type = 'bandpass'; bp.frequency.value = 1500 + Math.random() * 5000; bp.Q.value = 4
    env(g, at, .05 + Math.random() * .08, .001, .02 + Math.random() * .03)
    s.connect(bp).connect(g).connect(out!)
    s.start(at, Math.random()); s.stop(at + .08)
  }
  whoosh(.9, true, .18, 120, 900)
}
/** the shutter: one soft click per strip */
export function shutter(strips = 7, dur = .55) {
  if (!ready()) return
  for (let i = 0; i < strips; i++) setTimeout(() => tick(.045, 900 + i * 90), (i / strips) * dur * 1000)
  whoosh(dur + .2, true, .16, 400, 1800)
}
/** the portal: a rising tone with a shimmer on top */
export function portal() {
  if (!ready()) return
  const t = now()
  tone('sine', 180, t, .12, .35, .5, 760)
  tone('triangle', 360, t + .05, .05, .3, .5, 1500)
  shimmer(.06, 9, .7)
  whoosh(.9, true, .2, 200, 3000)
}
/** a gentle swell as the words settle and the picture comes in */
export function reveal() {
  if (!ready()) return
  whoosh(.8, true, .1, 250, 1400)
  shimmer(.05, 6, .6)
}
/** the hand turning: a low swell under a rising sweep, glass on top */
export function morph() {
  if (!ready()) return
  const t = now()
  tone('sine', 95, t, .2, .3, .8, 52)
  whoosh(1.1, true, .22, 180, 1700)
  shimmer(.04, 6, .9)
}
export function tap() { tick(.06, 1500) }
