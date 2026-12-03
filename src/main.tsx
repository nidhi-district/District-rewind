import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import '@fontsource-variable/unbounded'
import '@fontsource/bodoni-moda/latin-600-italic.css'
import '@fontsource/space-mono/latin-400.css'
import '@fontsource/space-mono/latin-700.css'
import '@fontsource/permanent-marker/latin-400.css'
import './style.css'
import { query } from './config'
import type { LOB, UserWrapData } from './data/schema'
import rich from './data/user.mock.json'
import thin from './data/user.thin.json'
import { StoryPlayer } from './components/StoryPlayer'

const profiles: Record<string,UserWrapData> = {rich,thin:{...thin,finale:{...thin.finale,untriedLOB:thin.finale.untriedLOB as LOB}}}

function App() {
  const [profile,setProfile] = useState((query.get('profile')==='thin' || window.__WRAP_DEBUG__?.thin)?'thin':'rich')
  return <MotionConfig reducedMotion="user">
    <StoryPlayer key={profile} data={profiles[profile]} profile={profile} onProfile={setProfile} />
  </MotionConfig>
}

createRoot(document.getElementById('root')!).render(<App />)
