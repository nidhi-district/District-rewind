// Renders one Figma screen at 402 × 874 for scripts/render-plates.mjs.
// ?f=N picks the screen, &text=1 adds the copy (used only to check against Figma's own render).
import '@fontsource-variable/unbounded'
import { FRAMES, type Layer } from '../src/wrap/frames'
import { grainTile } from '../src/wrap/grain'

const q = new URLSearchParams(location.search)
const f = FRAMES[Number(q.get('f') ?? 0)]
// ?blurScale=0.5 tests how Figma's blur values map to CSS
const blurScale = Number(q.get('blurScale') ?? 1)
// resolved from the page (design/plates.html), so Vite leaves these paths alone
const src = (n: string) => new URL(n, location.href).href
// The warm glow is inlined with a wider filter region: as an <img> its blur is clipped at the
// SVG's edge and leaves a faint line, while Figma lets the blur spread past the frame.
const warm = (await fetch(src('figma/glow-warm.svg')).then(r => r.text()))
  .replace(/(<filter id="filter0[^"]*") x="0" y="0" width="521" height="538"/, '$1 x="-320" y="-320" width="1161" height="1178"')
  .replace('<svg ', '<svg width="100%" height="100%" ')

const layer = (l: Layer) => {
  // ?bg=1: the screen without its picture, for screens that put the words first
  if (q.has('bg') && 'hero' in l && l.hero) return ''
  if (l.kind === 'glowTop') return `<div class="glowTop"><div class="rot"><div class="blur"><div class="box"><div class="inset"><img src="${src('figma/glow-top.svg')}" alt=""></div></div></div></div></div>`
  if (l.kind === 'card') return `<div class="card" style="left:${l.left}px;top:${l.top}px;width:${l.width}px;height:${l.height}px"><img src="${src(`${l.src}.png`)}" alt=""><i class="sheen"></i><i class="shade"></i></div>`
  if (l.kind === 'glowWarm') return `<div class="glowWarm ${l.at}"><div class="inset">${warm}</div></div>`
  // centred layers are offset by half their width rather than transformed, so a blend mode still reaches the background
  const left = l.centered ? `calc(${l.left} - ${l.width / 2}px)` : l.left
  const box = [`left:${left}`, `top:${l.top}px`, `width:${l.width}px`, `height:${l.height}px`,
    l.fit ? `--fit:${l.fit}` : '',
    l.fadeTop ? `-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 ${l.fadeTop}px);mask-image:linear-gradient(to bottom,transparent 0,#000 ${l.fadeTop}px)` : '',
    l.blur ? `filter:blur(${l.blur * blurScale}px)` : '',
    l.opacity !== undefined && !l.blend ? `opacity:${l.opacity}` : ''].filter(Boolean).join(';')
  // a blended layer carries its own opacity so it blends with the background, as it does in Figma
  const img = l.blend ? `style="mix-blend-mode:${l.blend};opacity:${l.opacity ?? 1}"` : ''
  return `<div class="img" style="${box}"><img ${img} src="${src(l.src.endsWith('.webp') ? l.src : `${l.src}.png`)}" alt=""></div>`
}

// Figma's 72 layer blur on the cover glow renders closest to a 54px CSS blur (measured against its export)
if (q.has('glowScale')) document.documentElement.style.setProperty('--glowBlur', `${72 * Number(q.get('glowScale'))}px`)
const text = q.has('text') ? f.text.map(t => `<div class="t" style="${t.style}">${t.html.replace('your type</p>', 'your type |</p>')}</div>`).join('') : ''
const grain = q.has('grain') ? `<div style="position:absolute;inset:0;background:url(${grainTile()}) 0 0/128px 128px;mix-blend-mode:multiply;image-rendering:pixelated"></div>` : ''
document.body.dataset.count = String(FRAMES.length)
// screens that also need a plate without their picture: the words-first screens and the clip screens
document.body.dataset.staged = FRAMES.map((fr, i) => fr.stage || fr.clip ? i : -1).filter(i => i >= 0).join(',')
document.getElementById('root')!.innerHTML = `<div class="frame" style="background:${f.wash ?? f.bg}">${f.layers.map(layer).join('')}${text}${grain}</div>`

const imgs = [...document.images]
Promise.all([document.fonts.ready, ...imgs.map(i => i.decode())]).then(() => requestAnimationFrame(() => { document.body.dataset.ready = '1' }))
  .catch(error => { document.body.dataset.error = String(error) })
