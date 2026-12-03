import { forwardRef, type CSSProperties } from 'react'
import { motion, useIsPresent, type Variants } from 'framer-motion'
import { acts, pronunciation, WRAP_TITLE } from '../../config'
import type { UserWrapData, LOB } from '../../data/schema'
import type { Story, Transition } from '../../engine/registry'
import { Art } from '../../fx/Art'
import { FilmTitle, HeroNumber, Typed, ease, morph } from './Type'
import { PersonaSeal, Podium, Summary } from './Special'

type Navigation = { effect: Transition; reverse: boolean; still: boolean }
const variants: Variants = {
  enter: ({effect,reverse,still}:Navigation) => {
    if (still) return {opacity:0}
    if (effect==='zoom' && !reverse) return {opacity:0,scale:1.32,filter:'brightness(1.55)'}
    if (effect==='color' && !reverse) return {opacity:.6,clipPath:'circle(5% at 55% 46%)'}
    if (effect==='slice') return {opacity:.72,x:reverse?-24:24,scale:1.035}
    return {opacity:1}
  },
  live: ({effect,reverse,still}:Navigation) => ({
    opacity:1,x:0,scale:1,filter:'none',
    clipPath:effect==='color' && !reverse && !still ? 'circle(120% at 55% 46%)' : undefined,
    transition:{duration:still ? .2 : effect==='slice' ? .37 : .61,ease},
  }),
  exit: ({effect,reverse,still}:Navigation) => {
    if (still) return {opacity:0,transition:{duration:.2}}
    if (effect==='shared' || effect==='number') return {opacity:0,transition:{duration:.22}}
    if (effect==='zoom') return {opacity:0,scale:reverse?.8:1.55,transition:{duration:.5,ease}}
    return {opacity:0,x:reverse?54:-54,filter:effect==='slice'?'blur(6px)':'none',transition:{duration:.34,ease}}
  },
}

interface Props {
  story: Story; data: UserWrapData; navigation: Navigation; paused: boolean; exportMode?: boolean
  tuned?: boolean; previousNumber?: number
  onNext?: () => void; onTune?: () => void; onReplay?: () => void; onExplore?: (lob:LOB)=>void
}

const months = 'DEC NOV OCT SEP AUG JUL JUN MAY APR MAR FEB JAN'.split(' ')

export const StoryCard = forwardRef<HTMLElement,Props>(function StoryCard({
  story,data,navigation,paused,exportMode=false,tuned,previousNumber,onNext,onTune,onReplay,onExplore,
},ref) {
  const present = useIsPresent()
  const { layout,id,act } = story
  const { title,accent,copy,number,prefix,suffix,date,details,rows } = story.content(data)
  const {title:actName,color} = acts[act-1]
  const still = exportMode || navigation.still
  const pct = layout==='signal' ? '0%' : '50%'
  const name = id===40 && data.identity.spiritAnimal==='Cat' ? 'cat' : story.art
  const dateParts = date?.split(' ')
  const large = layout==='theme' || layout==='hello' || layout==='end'
  const shared = !still && story.sharedElements?.includes('persona-id')
  const showAct = act>1 && layout!=='summary'
  const isMoney = id===35
  const storyTitle = id === 44 && data.finale.untriedLOB

  return <motion.article ref={ref} aria-label={story.label}
    className={`story layout-${layout} story-${id} ${exportMode?'for-export':''} ${paused?'is-paused':''} ${!present && !still?'smear-out':''}`}
    style={{'--signal':color,'--focus':pct} as CSSProperties}
    custom={navigation} variants={variants}
    initial={exportMode?false:'enter'} animate="live" exit={exportMode?undefined:'exit'}>
    {layout!=='signal' && <>
      <div className="light-leak" aria-hidden />
      <div className="grid-floor" aria-hidden />
      <Art story={story} name={name} paused={paused} still={still} reverse={navigation.reverse} transition={navigation.effect} exiting={!present && !still} />
      <div className="art-shade" aria-hidden />
      <div className="grain" aria-hidden />
      <span className="sparkle" aria-hidden>✧</span>
      <span className="edge-mark" aria-hidden>+</span>
    </>}
    {showAct && <div className="act-hud">
      {layout==='theme' ? <span className="act-beam" aria-hidden /> :
        <motion.span layoutId={!still?`act-${act}`:undefined} transition={morph}>{actName}</motion.span>}
      <span>{'ACT '+String(act).padStart(2,'0')}</span>
    </div>}
    {layout==='signal' && <div className="signal-center">
      <div className="terminal-mark" aria-hidden><span>✦</span><i /></div>
      <p className="terminal">{tuned || exportMode ? '> SIGNAL FOUND' : '> SEARCHING FOR SIGNAL…'}<b>▉</b></p>
      {!exportMode && <button className="primary-action tune" onClick={onTune} disabled={tuned}>🔊 Best with sound · Tap to tune in</button>}
    </div>}
    {id===2 && !exportMode && <div className="tape" aria-hidden>
      <span>◀◀ REWIND</span>
      <div className="months">{months.map((month,i)=><b key={month} style={{animationDelay:`${i*.052}s`}}>{month}</b>)}</div>
    </div>}
    {layout==='map' && <div className="map-pins" aria-hidden>
      {id===3 && <motion.i layoutId={!still?'first-pin':undefined} transition={morph} />}
      <i /><i />
    </div>}
    {layout==='photo' && <motion.div layoutId={!still?'first-pin':undefined} transition={morph} className="photo-mark" aria-hidden>
      <span>{dateParts?.join(' / ').toUpperCase()} / 26</span>
    </motion.div>}
    {id===8 && <motion.div className="winner-field" layoutId={!still?'winner':undefined} transition={morph} aria-hidden />}
    {layout==='persona' && <PersonaSeal still={still} serial={date ?? ''} />}
    {id===44 && <PersonaSeal still={!shared} serial={data.finale.serial} dock />}
    {layout==='summary' && <Summary data={data} still={still} />}
    {layout==='sticker' && <div className="sticker"><Typed text={copy!} still={still || paused} paused={paused} /></div>}
    {layout!=='summary' && layout!=='signal' && layout!=='sticker' && <div className={`story-copy ${large?'copy-large':''}`}>
      {layout==='end' && <span className="stop-label">■ STOP</span>}
      {layout==='persona' && <span className="copy-eyebrow">You're</span>}
      {layout==='title' && <h1 className="wordmark">
        <motion.span layoutId={!still?'season':undefined} transition={morph}>District</motion.span>
        <span><em>{accent}</em> <b>’26</b><sup>✦</sup></span>
      </h1>}
      {title && layout!=='title' && <motion.h1 layoutId={!still && layout==='theme'?`act-${act}`:undefined} transition={morph}
        className={`headline ${layout==='map'?'pincode':''}`}>
        {id===42 ? <FilmTitle text={title} /> : title}{layout==='theme' && accent && <span>{accent}</span>}
      </motion.h1>}
      {layout==='title' && <HeroNumber value={number!} still={still} shared raw />}
      {isMoney && <span className="copy-eyebrow">You saved</span>}
      {number!==undefined && layout!=='title' && <HeroNumber value={number} prefix={prefix} suffix={suffix}
        still={still} previous={previousNumber} shared={Boolean(story.sharedElements?.includes('number'))} />}
      {rows && <Podium rows={rows} still={still} />}
      {copy && <Typed text={copy} still={still} paused={paused} />}
      {details?.map(line=><p key={line} className="copy end-copy">{line}</p>)}
      {layout==='hello' && !exportMode && <button className="primary-action" onClick={onNext}>PLAY YOUR SEASON ▶</button>}
      {layout==='hello' && !still && <div className="words-scatter" aria-hidden>
        {'Your season with'.split(' ').map((word,i)=><motion.span key={word} style={{'--word':i} as CSSProperties} exit={{x:(i-1)*42,y:16+i*9,opacity:0,skewX:23}}>{word} </motion.span>)}
        <motion.span layoutId="season" transition={morph}>District</motion.span>
      </div>}
      {storyTitle && !exportMode && <button className="primary-action" onClick={()=>onExplore?.(storyTitle)}>
        {storyTitle==='play' ? 'Try padel 🎾' : `Explore ${pronunciation[storyTitle]}`}
      </button>}
      {layout==='end' && !exportMode && <button className="text-action" onClick={onReplay}>↶ Replay 2026</button>}
    </div>}
    {exportMode && <div className="share-footer"><span>{WRAP_TITLE}</span><span>✦</span></div>}
    {layout==='end' && <div className="district-logo">district<span>by zomato</span></div>}
  </motion.article>
})
