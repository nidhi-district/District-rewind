import { MAX_STORIES } from '../config'
import type { UserWrapData } from '../data/schema'
import { registry, type Story, type Transition } from './registry'

const byPriority = (a: Story,b: Story) => b.priority-a.priority || a.id-b.id

export function assemble(data: UserWrapData): Story[] {
  const available = registry.filter(story => story.showIf(data))
  const core = available.filter(story => story.act === 1 || story.act >= 8)
  const titles = available.filter(story => story.act >= 2 && story.act <= 7 && story.actTitle)
  const lobCards = titles.flatMap(title =>
    available.filter(story => story.act === title.act && !story.actTitle).sort(byPriority).slice(0,4))
  const count = Math.max(0,MAX_STORIES - core.length - titles.length)
  return [...core,...titles,...lobCards.sort(byPriority).slice(0,count)].sort((a,b)=>a.id-b.id)
}

export function resolveTransition(from: Story, to: Story): Transition {
  if (from.act !== to.act && (to.enter === 'color' || to.enter === 'zoom')) return to.enter
  if (to.enter === 'zoom') return 'zoom'
  const shared = from.sharedElements?.some(id => to.sharedElements?.includes(id))
  return shared && from.exit === to.enter ? to.enter : 'slice'
}
