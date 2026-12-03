import type { LOB } from './data/schema'

export const YEAR = 2026
export const WRAP_TITLE = "District Rewind '26"
export const MAX_STORIES = 30
export const BEAT = 500

export const acts = [
  { title: 'Opening', color: '#ffbb43' },
  { title: 'Dining', color: '#ffb800', lob: 'dining' },
  { title: 'Movies', color: '#2340ff', lob: 'movies' },
  { title: 'Shopping', color: '#ff2bd6', lob: 'shopping' },
  { title: 'Play', color: '#7cff4f', lob: 'play' },
  { title: 'Events & Activities', color: '#8a2bff', lob: 'events' },
  { title: 'Salon', color: '#ff8ad8', lob: 'salon' },
  { title: 'The Big Picture', color: '#7bf8eb' },
  { title: 'Who You Really Are', color: '#bd8eff' },
  { title: 'Finale', color: '#ffc450' },
] satisfies { title: string; color: string; lob?: LOB }[]

export const pronunciation: Record<LOB, string> = {
  dining: 'Dining', movies: 'Movies', shopping: 'Shopping',
  play: 'Play', events: 'Events & Activities', salon: 'Salon',
}

type Bridge = { postMessage: (message: Record<string, string>) => void }

declare global {
  interface Window {
    __WRAP_NATIVE__?: boolean
    __WRAP_DEBUG__?: { card: number; thin?: boolean }
    __wrapSetActive?: (active: boolean) => void
    __REWIND_ART__?: Record<string, string>
    __REWIND_AUDIO__?: Record<string, string>
    webkit?: { messageHandlers: { wrap?: Bridge } }
  }
}

export const query = new URLSearchParams(window.location.search)
export const devControls = import.meta.env.DEV || query.get('dev') === '1'
