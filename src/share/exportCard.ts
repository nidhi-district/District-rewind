import { toCanvas } from 'html-to-image'

const width = 1080
const height = 1920

function waitForImage(image:HTMLImageElement) {
  return image.decode().catch(()=>{})
}

function cover(ctx:CanvasRenderingContext2D,image:HTMLImageElement,x:number,y:number,w:number,h:number) {
  const ratio=Math.max(w/image.naturalWidth,h/image.naturalHeight)
  const iw=image.naturalWidth*ratio
  const ih=image.naturalHeight*ratio
  ctx.save()
  ctx.beginPath()
  ctx.rect(x,y,w,h)
  ctx.clip()
  ctx.drawImage(image,x+(w-iw)/2,y+(h-ih)/2,iw,ih)
  ctx.restore()
}

function renderCanvas(node:HTMLElement) {
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const ctx=canvas.getContext('2d')
  if (!ctx) throw Error('Canvas unavailable')
  const bounds=node.getBoundingClientRect()
  ctx.scale(width/bounds.width,height/bounds.height)
  const w=bounds.width,h=bounds.height
  const signal=getComputedStyle(node).getPropertyValue('--signal').trim() || '#ffc050'
  const local=(r:DOMRect)=>({x:r.left-bounds.left,y:r.top-bounds.top,w:r.width,h:r.height})

  ctx.fillStyle='#07070a'
  ctx.fillRect(0,0,w,h)
  const glow=ctx.createRadialGradient(w*.61,h*.47,4,w*.61,h*.47,w*.78)
  glow.addColorStop(0,signal+'42')
  glow.addColorStop(1,'#07070a')
  ctx.fillStyle=glow
  ctx.fillRect(0,0,w,h)

  ctx.strokeStyle=signal+'28'
  ctx.lineWidth=.6
  for (let i=-7;i<=7;i++) {
    ctx.beginPath()
    ctx.moveTo(w*.5+i*8,h*.49)
    ctx.lineTo(w*.5+i*75,h)
    ctx.stroke()
  }
  for (let i=1;i<=7;i++) {
    const y=h*.54+i*i*4.5
    ctx.beginPath()
    ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()
  }

  const img=node.querySelector<HTMLImageElement>('.art .plate')
  if (img && img.naturalWidth) {
    const r=local(img.getBoundingClientRect())
    ctx.globalCompositeOperation='screen'
    cover(ctx,img,r.x,r.y,r.w,r.h)
    ctx.globalCompositeOperation='source-over'
  }

  const shade=ctx.createLinearGradient(0,0,0,h)
  shade.addColorStop(0,'#07070a')
  shade.addColorStop(.14,'#07070a72')
  shade.addColorStop(.36,node.classList.contains('layout-summary')?'#07070a5b':'#07070a00')
  shade.addColorStop(.58,node.classList.contains('layout-summary')?'#07070a7a':'#07070a00')
  shade.addColorStop(.81,'#07070ade')
  shade.addColorStop(1,'#07070a')
  ctx.fillStyle=shade
  ctx.fillRect(0,0,w,h)

  ctx.globalAlpha=.095
  ctx.fillStyle='#f8ebff'
  for(let y=0;y<h;y+=3.5) ctx.fillRect(0,y,w,.32)
  ctx.globalAlpha=1

  for (const panel of node.querySelectorAll<HTMLElement>('.rank,.sticker,.summary-lobs > div,.persona-seal,.photo-mark,.share-footer')) {
    const r=local(panel.getBoundingClientRect())
    ctx.fillStyle=panel.matches('.sticker')?'#ffedb5':panel.matches('.persona-seal,.photo-mark,.share-footer')?'#07070a0f':'#15101be8'
    ctx.fillRect(r.x,r.y,r.w,r.h)
    ctx.strokeStyle=signal+'85'
    ctx.lineWidth=.6
    if (panel.matches('.share-footer')) {
      ctx.beginPath();ctx.moveTo(r.x,r.y);ctx.lineTo(r.x+r.w,r.y);ctx.stroke()
    } else ctx.strokeRect(r.x,r.y,r.w,r.h)
    const artwork=panel.querySelector('img')
    if (artwork?.naturalWidth) cover(ctx,artwork,r.x+1,r.y+1,r.w-2,r.h-2)
  }

  // Draw from measured ranges so font sizes, real line breaks, and mixed type styles match the card.
  const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const text=walker.currentNode
    const parent=text.parentElement
    if (!parent || parent.closest('.sr-only,button,.rest') || !text.textContent?.trim()) continue
    const value=text.textContent
    const style=getComputedStyle(parent)
    if (style.visibility==='hidden' || style.display==='none') continue
    const range=document.createRange()
    ctx.font=`${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    ctx.textBaseline='alphabetic'
    const size=parseFloat(style.fontSize)
    const descent=ctx.measureText('Hg').fontBoundingBoxDescent || size*.22
    ctx.globalAlpha=Number(style.opacity)
    const chrome=Boolean(parent.closest('.stat-value,.chrome'))
    for (let i=0;i<value.length;) {
      const char=String.fromCodePoint(value.codePointAt(i)!)
      range.setStart(text,i)
      i+=char.length
      range.setEnd(text,i)
      if (!char.trim()) continue
      const r=local(range.getBoundingClientRect())
      if (!r.w || !r.h) continue
      if (chrome) {
        const chromeFill=ctx.createLinearGradient(0,r.y,0,r.y+r.h)
        chromeFill.addColorStop(.12,'#fff6ef')
        chromeFill.addColorStop(.51,'#f5edf8')
        chromeFill.addColorStop(.53,'#ae9cba')
        chromeFill.addColorStop(.78,'#fef4fc')
        chromeFill.addColorStop(1,signal)
        ctx.fillStyle=chromeFill
      } else ctx.fillStyle=style.color
      const rendered=style.textTransform==='uppercase'?char.toUpperCase():char
      ctx.fillText(rendered,r.x,r.y+r.h-descent)
    }
    ctx.globalAlpha=1
  }
  return canvas
}

export async function exportCard(node:HTMLElement) {
  await Promise.all([document.fonts.ready,...Array.from(node.querySelectorAll('img'),waitForImage)])
  if (!window.__WRAP_NATIVE__ && !/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) {
    try {
      const rendered = toCanvas(node,{
        width:390,height: 1920*390/1080,canvasWidth:width,canvasHeight:height,pixelRatio:1,
        backgroundColor:'#07070a',preferredFontFormat:'woff2',skipAutoScale:true,
      })
      let timeout = 0
      try {
        const canvas = await Promise.race([
          rendered,
          new Promise<null>(resolve=>{ timeout = window.setTimeout(()=>resolve(null),1000) }),
        ])
        if (canvas?.width===width && canvas.height===height) return canvas.toDataURL('image/png')
      } finally {
        clearTimeout(timeout)
      }
    } catch { /* The direct canvas export also supports browsers with restricted SVG capture. */ }
  }
  return renderCanvas(node).toDataURL('image/png')
}

export async function deliverCard(image:string,id:number,caption:string) {
  if (window.__WRAP_NATIVE__) {
    window.webkit?.messageHandlers.wrap?.postMessage({type:'share',image,caption})
    return 'shared'
  }
  const filename=`district-rewind-26-${id}.png`
  const blob=await (await fetch(image)).blob()
  const file=new File([blob],filename,{type:'image/png'})
  if (navigator.canShare?.({files:[file]})) {
    try {
      await navigator.share({files:[file],title:caption,text:caption})
      return 'shared'
    } catch (error) {
      if (error instanceof Error && error.name==='AbortError') throw error
    }
  }
  const url=URL.createObjectURL(blob)
  const anchor=document.createElement('a')
  anchor.href=url
  anchor.download=filename
  anchor.click()
  window.setTimeout(()=>URL.revokeObjectURL(url),1000)
  return 'downloaded'
}
