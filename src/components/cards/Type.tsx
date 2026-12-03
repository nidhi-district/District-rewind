import { animate, motion } from 'framer-motion'
import { useEffect, useState } from 'react'

export const ease = [0.16,1,0.3,1] as const
export const morph = { layout: { duration:.62,ease } }
export const formatNumber = (value: number) => Intl.NumberFormat('en-IN').format(value)

export function Typed({ text, still, paused }: {text: string; still: boolean; paused: boolean}) {
  const chars = Array.from(text)
  const [count,setCount] = useState(0)
  useEffect(()=>{
    if (still || paused || count >= chars.length) return
    const tick = setTimeout(()=>setCount(value=>value+1),count===0 ? 240 : 25)
    return ()=>clearTimeout(tick)
  },[still,paused,chars.length,count])
  return <p className={`copy ${!still && count<chars.length?'typing':''}`}>
    <span className="sr-only">{text}</span>
    <span aria-hidden>{still ? text : <>{chars.slice(0,count).join('')}<span className="rest">{chars.slice(count).join('')}</span></>}</span>
  </p>
}

export function HeroNumber({ value,prefix,suffix,previous,still,shared,raw=false }: {
  value: number; prefix?: string; suffix?: string; previous?: number; still: boolean; shared: boolean; raw?: boolean
}) {
  const format = raw ? String : formatNumber
  const [display,setDisplay] = useState(format(previous ?? value))
  useEffect(()=>{
    if (still) return
    if (previous !== undefined) {
      const playback = animate(previous,value,{duration:.53,ease,onUpdate:n=>setDisplay(format(Math.round(n)))})
      return ()=>playback.stop()
    }
    const target = format(value)
    let time = 0
    const timer = setInterval(()=>{
      time++
      setDisplay(time>=7?target:target.replace(/\d/g, digit=>String((Number(digit)+time*3)%10)))
      if (time>=7) clearInterval(timer)
    },48)
    return ()=>clearInterval(timer)
  },[previous,still,value,format])
  return <motion.div layoutId={!still && shared ? 'number' : undefined} transition={morph}
    className={`stat ${value>=10000?'stat-compact':value>=1000?'stat-long':''}`}>
    <span className="sr-only">{prefix}{format(value)}{suffix}</span>
    <span className="stat-value" aria-hidden><i>{prefix}</i>{still ? format(value) : display}<i>{suffix}</i></span>
  </motion.div>
}

export function FilmTitle({text}: {text: string}) {
  const words = text.split(' ')
  const last = words.pop()
  return <>{words.join(' ')} <em>{last}</em><sup>✦</sup></>
}
