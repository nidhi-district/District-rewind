import { AnimatePresence, LayoutGroup, useReducedMotion } from 'framer-motion'
import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import type { LOB, UserWrapData } from '../data/schema'
import { assemble, resolveTransition } from '../engine/assemble'
import { acts, devControls, query } from '../config'
import type { Transition } from '../engine/registry'
import { preloadArt } from '../fx/Art'
import { sound } from '../audio/sound'
import { exportCard, deliverCard } from '../share/exportCard'
import { StoryCard } from './cards/StoryCard'

function Icon({name}: {name:'close'|'volume'|'mute'|'share'|'pause'|'play'|'previous'|'next'}) {
  const paths = {
    close:'M6 6l12 12M18 6 6 18',
    volume:'M10 6 6 9H3v6h3l4 3V6m4 2a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
    mute:'M10 6 6 9H3v6h3l4 3V6m5 3 6 6m0-6-6 6',
    share:'M12 15V3m-4 4 4-4 4 4M5 11v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8',
    pause:'M9 5v14m6-14v14',
    play:'m9 5 11 7-11 7V5Z',
    previous:'m14 6-6 6 6 6',
    next:'m10 6 6 6-6 6',
  }
  return <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={paths[name]} /></svg>
}

const bridge = (message:Record<string,string>)=>window.webkit?.messageHandlers.wrap?.postMessage(message)
const plainPreview = query.get('still')==='1'
const padel = 'https://www.district.in/play/reppp-lutyens-basecamp-khan-market-lodhi-estate-new-delhi-slots-booking'

type Move = {index:number; effect:Transition; reverse:boolean; previousNumber?:number}
type Gesture = {id:number;x:number;y:number;time:number;hold:number;held:boolean}

export function StoryPlayer({data,profile,onProfile}: {data:UserWrapData;profile:string;onProfile:(profile:string)=>void}) {
  const stories = useMemo(()=>assemble(data),[data])
  const requested = Number(query.get('card') ?? window.__WRAP_DEBUG__?.card ?? 0)
  const [move,setMove] = useState<Move>(()=>{
    const index = stories.findIndex(story=>story.id===requested)
    return {index:Math.max(0,index),effect:'slice',reverse:false}
  })
  const [tuned,setTuned] = useState(false)
  const [muted,setMuted] = useState(false)
  const [held,setHeld] = useState(false)
  const [paused,setPaused] = useState(plainPreview)
  const [active,setActive] = useState(!document.hidden)
  const [closed,setClosed] = useState(false)
  const [sharing,setSharing] = useState(false)
  const [notice,setNotice] = useState('')
  const [exporting,setExporting] = useState(false)
  const reduced = Boolean(useReducedMotion())
  const stage = useRef<HTMLDivElement>(null)
  const exportRef = useRef<HTMLElement>(null)
  const story = stories[move.index]
  const duration = useRef(0)
  const elapsed = useRef(0)
  const progress = useRef<HTMLSpanElement>(null)
  const gesture = useRef<Gesture|null>(null)
  const tuning = useRef(0)
  const navigationTime = useRef(0)
  const mutedRef = useRef(muted)
  const inFlight = useRef(false)
  mutedRef.current = muted
  const automatic = story.id>1 && story.id<46
  const stalled = closed || held || paused || sharing || !active
  const oldIndex = useRef(move.index)
  const tunedRef = useRef(tuned)
  tunedRef.current = tuned

  const close = useCallback(()=>{
    clearTimeout(tuning.current)
    sound.stop()
    if (window.__WRAP_NATIVE__) bridge({ type:'close' })
    else setClosed(true)
  },[])

  const go = useCallback((index:number,immediate=false)=>{
    const prev = oldIndex.current
    if (index===prev || index<0 || index>=stories.length) return
    if (!immediate && performance.now()-navigationTime.current<185) return
    navigationTime.current = performance.now()
    if (!tunedRef.current && !plainPreview && !immediate) sound.unlock()
    const incoming = stories[index]
    const previous = stories[prev]
    const reverse = index<prev
    const effect = reverse ? resolveTransition(incoming,previous) : resolveTransition(previous,incoming)
    const previousNumber = effect==='number' ? previous.content(data).number : undefined
    oldIndex.current = index
    setMove({index,reverse,effect,previousNumber})
    setNotice('')
    if (!plainPreview && !immediate) {
      if (window.__WRAP_NATIVE__) bridge({type:'haptic',style:incoming.id===43?'medium':'light'})
      else navigator.vibrate?.(incoming.id===43?13:6)
    }
  },[stories,data])

  const tune = useCallback(()=>{
    if (tunedRef.current || tuning.current) return
    sound.unlock()
    sound.play('signal_tune')
    tunedRef.current = true
    setTuned(true)
    tuning.current = window.setTimeout(()=>{ tuning.current = 0; go(1,true) },900)
  },[go])

  const replay = () => {
    sound.stop()
    motionReset()
    setTuned(false)
    go(0,true)
  }

  function motionReset() {
    setPaused(plainPreview)
    setClosed(false)
    elapsed.current = 0
  }

  const unlock = () => { sound.unlock() }

  useLayoutEffect(()=>{
    if (closed) return
    if (!plainPreview && (tuned || story.id>0)) {
      sound.setBed(story.id===0 || story.id===46 ? 'off' : story.id===1 ? 'quiet' : story.act===9 ? 'suspense' : 'full')
      if (story.id!==0 && story.sound) sound.play(story.sound)
      if (story.id===2) sound.play('signal_reverse')
    }
    duration.current = sound.beatDuration(story.duration ?? ((story.content(data).copy?.length ?? 0)>93 ? 8000 : 6000))
    elapsed.current = 0
    if (progress.current) progress.current.style.transform = 'scaleX(0)'
    const next = stories.slice(move.index+1,move.index+3)
    for (const candidate of next) preloadArt(candidate,candidate.id===40 && data.identity.spiritAnimal==='Cat'?'cat':candidate.art)
  },[story,data,stories,move.index,closed,tuned])

  useEffect(()=>{
    if (stalled || !automatic) return
    let start = performance.now()
    let frame = 0
    let tickAt = 0
    const animate = (now:number) => {
      elapsed.current += now - start
      start = now
      const fraction = Math.min(elapsed.current/Math.max(1,duration.current),1)
      if (progress.current) progress.current.style.transform = `scaleX(${fraction})`
      if (fraction>=1) { go(move.index+1,true); return }
      if (!reduced && story.content(data).number!==undefined && !plainPreview) {
        if (elapsed.current<305 && elapsed.current-tickAt>79) {
          sound.play('ticker')
          tickAt = elapsed.current
        } else if (elapsed.current>=340 && elapsed.current<430 && tickAt<340) {
          sound.play('shing')
          tickAt = 340
        }
      }
      frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    return ()=>cancelAnimationFrame(frame)
  },[stalled,automatic,move.index,go,story,data,reduced])

  useEffect(()=>{
    function visibility() {
      setActive(!document.hidden)
      sound.setActive(!document.hidden)
    }
    window.__wrapSetActive = state=>{setActive(state && !document.hidden);sound.setActive(state && !document.hidden)}
    document.addEventListener('visibilitychange',visibility)
    return ()=>{
      delete window.__wrapSetActive
      document.removeEventListener('visibilitychange',visibility)
      clearTimeout(tuning.current)
      sound.stop()
    }
  },[])

  useEffect(()=>{
    const handle = (event:KeyboardEvent)=>{
      if ((event.target as HTMLElement)?.closest('input,select,textarea,button,a') && event.key===' ') return
      if (closed) return
      if (event.key==='Escape') close()
      else if (event.key==='ArrowRight') { if (story.id===0) tune(); else go(move.index+1) }
      else if (event.key==='ArrowLeft') go(move.index-1)
      else if (event.key===' ') { event.preventDefault(); setPaused(value=>!value) }
    }
    window.addEventListener('keydown',handle)
    return ()=>window.removeEventListener('keydown',handle)
  },[closed,close,go,move.index,story.id,tune])

  useEffect(()=>{
    if (!notice) return
    const timer = setTimeout(()=>setNotice(''),2800)
    return ()=>clearTimeout(timer)
  },[notice])

  const onDown = (event:PointerEvent<HTMLElement>)=>{
    if (!event.isPrimary || event.button!==0 || (event.target as HTMLElement).closest('button,a,select')) return
    const current:Gesture={id:event.pointerId,x:event.clientX,y:event.clientY,time:performance.now(),held:false,hold:0}
    current.hold = window.setTimeout(()=>{current.held=true;setHeld(true)},220)
    gesture.current = current
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onMove = (event:PointerEvent<HTMLElement>)=>{
    const current=gesture.current
    if (!current || current.id!==event.pointerId || current.held) return
    const dx=event.clientX-current.x
    const dy=event.clientY-current.y
    if (Math.abs(dx)+Math.abs(dy)>12) {
      clearTimeout(current.hold)
      setHeld(true)
    }
    if (!reduced && Math.abs(dx)>Math.abs(dy) && Math.abs(dx)>12) {
      stage.current?.style.setProperty('--pull',`${Math.sign(dx)*Math.min(Math.abs(dx)*.22,34)}px`)
    }
  }

  const release = (event:PointerEvent<HTMLElement>, cancel=false)=>{
    const current=gesture.current
    if (!current || current.id!==event.pointerId) return
    clearTimeout(current.hold)
    gesture.current=null
    setHeld(false)
    stage.current?.style.removeProperty('--pull')
    if (cancel || current.held || performance.now()-current.time>490) return
    const dx=event.clientX-current.x
    const dy=event.clientY-current.y
    if (dy>66 && dy>Math.abs(dx)*1.24) {close();return}
    if (Math.abs(dx)>35 && Math.abs(dx)>Math.abs(dy)*1.2) {
      if (story.id===0 && dx<0) tune()
      else go(move.index+(dx<0?1:-1))
      return
    }
    if (Math.abs(dx)+Math.abs(dy)>19) return
    if (story.id===0) { tune();return }
    const bounds=event.currentTarget.getBoundingClientRect()
    go(move.index+(event.clientX<(bounds.left+bounds.width*.34)?-1:1))
  }

  async function share(compare=false) {
    if (inFlight.current) return
    inFlight.current = true
    setSharing(true)
    setExporting(true)
    try {
      await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
      const node = exportRef.current
      if (!node) throw Error('The story is still loading')
      const image = await exportCard(node)
      const result = await deliverCard(image,story.id,compare ? `My District Rewind ’26 persona is ${data.finale.persona}. What’s yours?` : 'District Rewind ’26')
      if (result==='downloaded') setNotice('Poster downloaded')
    } catch (error) {
      if (!(error instanceof Error && error.name==='AbortError')) setNotice('Couldn’t share that card. Try again.')
    } finally {
      inFlight.current = false
      setExporting(false)
      setSharing(false)
    }
  }

  function explore(lob:LOB) {
    const url = lob==='play' ? padel : 'https://www.district.in/'
    if (window.__WRAP_NATIVE__) bridge({type:'explore',url})
    else window.open(url,'_blank','noopener,noreferrer')
  }

  if (closed) return <div className="phone closed">
    <h1>District <em>Rewind</em> ’26</h1>
    <button className="primary-action" onClick={replay}>Open Rewind</button>
  </div>

  const color = acts[story.act-1].color
  const navigation = {effect:move.effect,reverse:move.reverse,still:reduced||plainPreview}

  return <main className={`phone ${reduced||plainPreview?'reduce-motion':''} ${stalled?'effects-paused':''}`}
    style={{'--accent':color} as CSSProperties} aria-label="District Rewind ’26"
    onPointerDown={onDown} onPointerMove={onMove} onPointerUp={release}
    onPointerCancel={event=>release(event,true)} onLostPointerCapture={event=>release(event,true)}>
    <div ref={stage} className="stage">
      <LayoutGroup id="rewind">
        <AnimatePresence mode="popLayout" initial={false} custom={navigation}>
          <StoryCard key={story.id} story={story} data={data} navigation={navigation} paused={stalled}
            tuned={tuned} previousNumber={move.previousNumber} onTune={tune}
            onNext={()=>{unlock();go(move.index+1)}} onReplay={replay} onExplore={explore} />
        </AnimatePresence>
      </LayoutGroup>
      {!navigation.still && move.reverse && <div className="tracking" key={`rewind-${story.id}`} aria-hidden>◀◀ REWIND</div>}
    </div>
    <header className="controls">
      <div className="progress" role="group" aria-label={`Story ${move.index+1} of ${stories.length}`}>
        {stories.map(({id},i)=><span className={i<move.index?'complete':i===move.index?'current':''} key={id}>
          <span ref={i===move.index?progress:undefined} />
        </span>)}
      </div>
      <div className="controls-row">
        <button className="icon" aria-label="Close Rewind" onClick={close}><Icon name="close" /></button>
        <span className="show-title">DISTRICT <b>REWIND</b> ’26</span>
        <button className="icon" aria-label={paused?'Resume':'Pause'} onClick={()=>setPaused(value=>!value)}><Icon name={paused?'play':'pause'} /></button>
        <button className="icon" aria-label={muted?'Unmute':'Mute'} onClick={()=>{
          unlock();const value=!mutedRef.current;setMuted(value);sound.mute(value)
        }}><Icon name={muted?'mute':'volume'} /></button>
      </div>
    </header>
    <footer className={`footer ${story.id===45?'summary-footer':''}`}>
      {story.id===45 ? <>
        <button onClick={()=>void share()} className="primary-action" disabled={sharing}>Share to Story</button>
        <button onClick={()=>void share(true)} className="secondary-action" disabled={sharing}>Compare with a friend</button>
      </> : <>
        <span className="story-index">{String(move.index+1).padStart(2,'0')}<b> / </b>{String(stories.length).padStart(2,'0')}</span>
        <button className="icon sr-nav" aria-label="Previous story" disabled={move.index===0} onClick={()=>go(move.index-1)}><Icon name="previous" /></button>
        <button className="icon sr-nav" aria-label="Next story" disabled={move.index===stories.length-1} onClick={()=>story.id===0?tune():go(move.index+1)}><Icon name="next" /></button>
        <button className="share" onClick={()=>void share()} disabled={sharing} aria-label="Share this story">
          <Icon name="share" /> {sharing?'Preparing…':'Share'}
        </button>
      </>}
    </footer>
    {notice && <output className="notice" role="status">{notice}</output>}
    {devControls && <aside className="dev-controls"><label>
      <span>Profile</span>
      <select aria-label="Mock profile" value={profile} onChange={event=>onProfile(event.target.value)}>
        <option value="rich">Hardik · rich</option><option value="thin">Mira · thin</option>
      </select>
    </label></aside>}
    {exporting && <div className="export-area" aria-hidden>
      <StoryCard ref={exportRef} story={story} data={data} navigation={{...navigation,still:true}} paused exportMode tuned />
    </div>}
  </main>
}
