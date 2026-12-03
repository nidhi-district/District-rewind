import { useEffect, useRef, useState } from 'react'
import type { Story, Transition } from '../engine/registry'

const namedAssets = new Set(['signal','persona','dining','movies','shopping','play','events','salon','map','photo','identity','owl','film','prism','podium','pasta','wristband','clock','cash','cat'])
export function artURL(name: string) {
  return window.__REWIND_ART__?.[name] ?? new URL(`assets/heroes/${name}.${namedAssets.has(name) ? 'webp' : 'png'}`, document.baseURI).href
}

const overrides = new Map<number, Promise<boolean>>()
function hasOverride(id: number) {
  if (window.__WRAP_NATIVE__) return Promise.resolve(Boolean(window.__REWIND_ART__?.[String(id)]))
  let result = overrides.get(id)
  if (!result) {
    result = fetch(artURL(String(id)), { method:'HEAD' })
      .then(response => response.ok && Boolean(response.headers.get('content-type')?.startsWith('image/')))
      .catch(()=>false)
    overrides.set(id,result)
  }
  return result
}

export function preloadArt(story: Story, name = story.art) {
  if (!name) return
  const image = new Image()
  image.src = artURL(name)
  void hasOverride(story.id).then(found => {
    if (found) {
      const override = new Image()
      override.src = artURL(String(story.id))
    }
  })
}

interface ArtProps {
  story: Story; name?: string; paused?: boolean; still?: boolean; reverse?: boolean
  transition?: Transition; exiting?: boolean
}

export function Art({story,name = story.art,paused = false,still = false,reverse = false,transition = 'slice',exiting = false}: ArtProps) {
  const [asset,setAsset] = useState(() => window.__REWIND_ART__?.[String(story.id)] ? String(story.id) : name)
  const [broken,setBroken] = useState(false)
  const imageRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const blocked = useRef(paused)
  blocked.current = paused

  useEffect(()=>{
    let alive = true
    if (name) void hasOverride(story.id).then(found=>{ if (alive && found) setAsset(String(story.id)) })
    return ()=>{ alive = false }
  },[name,story.id])

  useEffect(()=>{
    const img = imageRef.current
    const canvas = canvasRef.current
    if (still || !img || !canvas || !asset) return
    const ctx = canvas.getContext('2d',{alpha:true})
    if (!ctx) return
    const source = document.createElement('canvas')
    const capture = source.getContext('2d')
    if (!capture) return
    const layers = ['#ff407a','#32b2ff'].map(color => {
      const layer = document.createElement('canvas')
      return { layer, color, context:layer.getContext('2d') }
    })

    let frame = 0
    let timer = 0
    let dead = false
    let previous: number | undefined
    let elapsed = 0
    let burst = true
    const direction = reverse ? -1 : 1
    const duration = exiting ? 320 : reverse ? 480 : transition === 'slice' ? 480 : 575

    const draw = (now: number) => {
      if (dead) return
      const dt = previous === undefined ? 0 : Math.min(now - previous,34)
      previous = now
      if (blocked.current || document.hidden) {
        timer = window.setTimeout(()=>{ frame = requestAnimationFrame(draw) },80)
        return
      }
      const length = burst ? duration : 120
      elapsed += dt
      const p = Math.min(1,elapsed/length)
      const settle = Math.pow(1-p,2)
      const gain = exiting ? Math.pow(p,1.5) : burst ? settle : Math.sin(p*Math.PI)*.32
      if (p >= 1) {
        canvas.style.opacity = '0'
        if (exiting) return
        burst = false
        elapsed = 0
        previous = undefined
        timer = window.setTimeout(()=>{ frame = requestAnimationFrame(draw) },3000)
        return
      }
      const width = 220
      const height = Math.max(1,Math.round(width * img.clientHeight / Math.max(1,img.clientWidth)))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = source.width = width
        canvas.height = source.height = height
        for (const {layer} of layers) {
          layer.width = width
          layer.height = height
        }
      }
      const quantum = burst ? Math.max(1, Math.ceil(5 * (exiting ? gain : settle))) : 1
      const localW = Math.ceil(width/quantum)
      const localH = Math.ceil(height/quantum)
      const scale = Math.max(localW/img.naturalWidth,localH/img.naturalHeight)
      const iw = img.naturalWidth * scale, ih = img.naturalHeight * scale
      capture.clearRect(0,0,width,height)
      capture.drawImage(img,(localW-iw)/2,(localH-ih)/2,iw,ih)
      for (const {layer,color,context} of layers) {
        if (!context) continue
        context.globalCompositeOperation = 'source-over'
        context.fillStyle = color
        context.fillRect(0,0,localW,localH)
        context.globalCompositeOperation = 'multiply'
        context.drawImage(source,0,0,localW,localH,0,0,localW,localH)
      }
      ctx.clearRect(0,0,width,height)
      ctx.imageSmoothingEnabled = false
      const bands = 12
      for (let band=0;band<bands;band++) {
        const y = Math.floor(height * band/bands)
        const bottom = Math.floor(height * (band+1)/bands)
        const h = bottom-y
        const sY = y*localH/height
        const sH = h*localH/height
        const shift = Math.round(direction * gain * (26*Math.sin(band*5.7 + p*11) + 10*Math.cos(band*1.3-p*20) + (exiting ? 20 : 0)))
        const shear = Math.round(direction * gain * 8 * Math.sin(band*.8+p*13))
        ctx.save()
        ctx.beginPath()
        ctx.rect(0,y,width,h)
        ctx.clip()
        ctx.drawImage(source,0,sY,localW,sH,shift,y,width,h)
        ctx.globalCompositeOperation = 'screen'
        ctx.globalAlpha = gain*.86
        layers.forEach(({layer},index)=>{
          ctx.drawImage(layer,0,sY,localW,sH,shift+(index===0?shear:-shear),y,width,h)
        })
        const streak = Math.round(gain * (12 + 16 * Math.abs(Math.sin(band * 9.1))))
        if (streak>4 && band%3!==1) {
          const edge = localW * (.31 + .36 * Math.abs(Math.sin(band*2.2)))
          ctx.globalAlpha = gain*.54
          ctx.drawImage(source,edge,sY,1,sH,edge*quantum + shift,y,streak,h)
        }
        ctx.restore()
      }
      canvas.style.opacity = String(exiting ? Math.min(1,p*4) : burst ? (1-Math.max(0,p-.7)/.3) : Math.sin(p*Math.PI)*.96)
      frame = requestAnimationFrame(draw)
    }

    void img.decode().then(()=>{
      if (!dead) frame = requestAnimationFrame(draw)
    }).catch(()=>{})
    return ()=>{
      dead = true
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      canvas.style.opacity = '0'
    }
  },[asset,still,reverse,transition,exiting])

  if (!asset || broken) return <div aria-hidden className="art art-placeholder" />
  return <div className={`art art-${name}`} aria-hidden>
    <img ref={imageRef} className="plate" src={artURL(asset)} alt="" draggable={false}
      onError={()=> asset !== name ? setAsset(name) : setBroken(true)} />
    {!still && <canvas ref={canvasRef} className="prism-canvas" />}
  </div>
}
