import type { UserWrapData } from '../data/schema'
import type { Sound } from '../audio/sound'

export type Transition = 'slice' | 'shared' | 'number' | 'word' | 'color' | 'zoom'
export type Layout = 'signal' | 'hello' | 'title' | 'intro' | 'number' | 'map' | 'photo' | 'podium' | 'theme' | 'editorial' | 'sticker' | 'persona' | 'summary' | 'end'
type Data = UserWrapData
export type Content = {
  title?: string; accent?: string; copy?: string; number?: number; prefix?: string; suffix?: string
  date?: string; details?: string[]; rows?: { name: string; visits: number }[]
}
export interface Story {
  id: number; act: number; label: string; layout: Layout; art: string; priority: number
  showIf: (data: Data) => boolean; content: (data: Data) => Content
  duration?: number; sound?: Exclude<Sound, 'bed_loop'>
  enter: Transition; exit: Transition; sharedElements?: string[]; actTitle?: boolean
}

const always = () => true
const defined = (value: unknown) => Boolean(value)
const list = (values: string[]) => values.join(', ')
const story = (id: number, act: number, label: string, layout: Layout, art: string, showIf: Story['showIf'], content: Story['content'], options: Partial<Story> = {}): Story =>
  ({ id, act, label, layout, art, showIf, content, priority: 0, enter: 'slice', exit: 'slice', ...options })

export const registry: Story[] = [
  story(0,1,'Signal','signal','',always,()=>({}),{sound:'signal_tune'}),
  story(1,1,'Hello','hello','signal',always,d=>({title:`Hey ${d.user.firstName}.`,copy:'You had quite the year out.'}),{exit:'word',sharedElements:['season']}),
  story(2,1,'The drop','title','signal',always,()=>({title:'District',accent:'Rewind',number:2026,copy:"Your 2026 going-out season. Let's see what you've been up to."}),{enter:'word',exit:'number',sharedElements:['season','number']}),
  story(3,1,'The season in one number','map','map',always,d=>({number:d.totals.outings,copy:'times you stepped out with District this year. Your couch filed a missing person report.'}),{enter:'number',exit:'shared',sharedElements:['first-pin','number']}),
  story(4,1,'Where it began','photo','photo',always,d=>({title:d.user.firstDistrictVenue,date:d.user.firstDistrictDate,copy:`It all started on ${d.user.firstDistrictDate} at ${d.user.firstDistrictVenue}. Look how far you've come 🥹`}),{enter:'shared',sharedElements:['first-pin'],duration:8000}),
  story(5,2,'Dining','theme','dining',d=>(d.dining?.visits ?? 0)>=3,()=>({title:'Dining',copy:"First, let's talk about your stomach."}),{actTitle:true,sound:'tawa_sizzle_plate',enter:'color'}),
  story(6,2,'Cuisines','number','pasta',d=>(d.dining?.cuisines.length ?? 0)>=4,d=>({number:d.dining!.cuisines.length,copy:'cuisines in one year. Your passport is jealous of your taste buds.'}),{priority:72,enter:'number',exit:'number',sharedElements:['number']}),
  story(7,2,'Top 3','podium','podium',d=>(d.dining?.topRestaurants.length ?? 0)>=3,d=>({rows:[...d.dining!.topRestaurants].sort((a,b)=>b.visits-a.visits).slice(0,3),copy:"Your Top 3 this year. Gold, silver and 'one more round'."}),{priority:100,exit:'shared',sharedElements:['winner']}),
  story(8,2,'On repeat','number','dining',d=>d.dining?.topRestaurants.some(r=>r.visits>=3) ?? false,d=>{
    const winner = [...d.dining!.topRestaurants].sort((a,b)=>b.visits-a.visits)[0]
    return {number:winner.visits,copy:`visits to ${winner.name}. At this point you're basically staff.`}
  },{priority:97,enter:'shared',exit:'number',sharedElements:['winner','number']}),
  story(9,2,'Neighbourhoods','map','map',d=>(d.dining?.localities.length ?? 0)>=3,d=>({number:d.dining!.localities.length,copy:`neighbourhoods, one stomach. ${list(d.dining!.localities)}…`}),{priority:51,enter:'number',exit:'number',sharedElements:['number']}),
  story(10,2,'Distance','number','map',d=>(d.dining?.kmTravelled ?? 0)>=50,d=>({number:d.dining!.kmTravelled,suffix:'km',copy:`You travelled ${d.dining!.kmTravelled} km for food. That's Delhi to Jaipur, but tastier.`}),{priority:56,enter:'number',exit:'number',sharedElements:['number']}),
  story(11,2,'Biggest table','number','dining',d=>(d.dining?.biggestTable ?? 0)>=6,d=>({number:d.dining!.biggestTable,copy:`Table for ${d.dining!.biggestTable}?! Who's paying, though? 👀`}),{priority:50,enter:'number',sharedElements:['number']}),
  story(12,2,'Fine dining','number','dining',d=>(d.dining?.condeNastTop50Count ?? 0)>=1,d=>({number:d.dining!.condeNastTop50Count,copy:`You ate at ${d.dining!.condeNastTop50Count} of Condé Nast's Top 50. Very 'I know a place' of you.`}),{priority:54,enter:'number',sharedElements:['number']}),
  story(13,3,'Movies','theme','signal',d=>(d.movies?.count ?? 0)>=2,()=>({title:'Movies',copy:'Lights off. Phones on silent. Please.'}),{actTitle:true,sound:'projector_shh',enter:'zoom'}),
  story(14,3,'Hours in the dark','number','movies',d=>(d.movies?.hours ?? 0)>24,d=>({number:d.movies!.hours,copy:"hours in the dark. That's more than a full day, and we're not judging."}),{priority:95,enter:'number',exit:'number',sharedElements:['number']}),
  story(15,3,'Top cinema','editorial','movies',d=>(d.movies?.topCinema?.visits ?? 0)>=2,d=>({title:d.movies!.topCinema!.name,copy:`${d.movies!.topCinema!.name} is basically your second living room.`}),{priority:60}),
  story(16,3,'First day first show','number','movies',d=>(d.movies?.fdfsCount ?? 0)>=1,d=>({number:d.movies!.fdfsCount,copy:'FDFS. Spoilers fear you.'}),{priority:92,enter:'number',exit:'number',sharedElements:['number']}),
  story(17,3,'Late shows','number','movies',d=>(d.movies?.lateShows ?? 0)>=2,d=>({number:d.movies!.lateShows,copy:'shows after 10 PM. Sleep is just a suggestion 🦉'}),{priority:55,enter:'number',sharedElements:['number']}),
  story(18,3,'Popular movie','editorial','movies',d=>defined(d.movies?.popularMovie),d=>({title:d.movies!.popularMovie!.title,copy:`You and ${d.movies!.popularMovie!.audience} others watched ${d.movies!.popularMovie!.title}. A nation, united.`}),{priority:61}),
  story(19,4,'Shopping','theme','shopping',d=>(d.shopping?.visits ?? 0)>=2,()=>({title:'Shopping',copy:'Now… the wallet. Brace yourself.'}),{actTitle:true,sound:'bag_beep',enter:'color'}),
  story(20,4,'Top category','number','shopping',d=>(d.shopping?.topCategory?.stores ?? 0)>=2,d=>({number:d.shopping!.topCategory!.stores,copy:`${d.shopping!.topCategory!.name} stores 👟. Your shoe rack needs its own room.`}),{priority:80}),
  story(21,4,'Malls','number','shopping',d=>(d.shopping?.malls.length ?? 0)>=2,d=>({number:d.shopping!.malls.length,copy:`${list(d.shopping!.malls)}… ${d.shopping!.malls.length} malls conquered. Mall rat, certified.`}),{priority:53}),
  story(22,4,'Peak month','editorial','shopping',d=>defined(d.shopping?.peakMonth),d=>({title:d.shopping!.peakMonth,copy:`${d.shopping!.peakMonth} was your shopping era. Your wallet remembers.`}),{priority:50}),
  story(23,5,'Play','theme','play',d=>(d.play?.bookings ?? 0)>=1,()=>({title:'Play',copy:'Wait. You exercised?'}),{actTitle:true,sound:'shuttle_squeak',enter:'color'}),
  story(24,5,'Hours on court','number','play',d=>(d.play?.hours ?? 0)>=2,d=>({number:d.play!.hours,copy:`hours on court, and ${d.play!.topSport} stole your heart 🎾`}),{priority:94,enter:'number',exit:'number',sharedElements:['number']}),
  story(25,5,'Sports tried','editorial','play',d=>(d.play?.sportsTried.length ?? 0)>=2,d=>({title:d.play!.topSport,copy:`${list(d.play!.sportsTried)}. Can't pick? Pickle all.`}),{priority:59}),
  story(26,5,'Early bird','number','play',d=>(d.play?.earlySlots ?? 0)>=1,d=>({number:d.play!.earlySlots,copy:'slots at 6 AM. Who hurt you? (Respect, though.)'}),{priority:58,enter:'number',sharedElements:['number']}),
  story(27,5,'Calories','number','play',d=>(d.play?.hours ?? 0)>=3,d=>({prefix:'≈',number:d.play!.calories,copy:`calories burned, or about ${Math.round(d.play!.calories/350)} butter chickens earned 🍗`}),{priority:64,enter:'number',sharedElements:['number']}),
  story(28,6,'Events & Activities','theme','events',d=>(d.events?.count ?? 0)>=1,()=>({title:'Events',accent:'& Activities',copy:"You didn't just eat. You lived."}),{actTitle:true,sound:'crowd_roar_cut',enter:'color'}),
  story(29,6,'Events and type','number','events',d=>(d.events?.count ?? 0)>=2,d=>({number:d.events!.count,copy:`events, and ${d.events!.topType} won. You laughed for ${d.events!.hoursOfTopType} hours straight 😂`}),{priority:84}),
  story(30,6,'Biggest event','editorial','wristband',d=>defined(d.events?.biggestEvent),d=>({title:d.events!.biggestEvent!.name,copy:`You and ${d.events!.biggestEvent!.audience} others at ${d.events!.biggestEvent!.name}. Your voice is still recovering.`}),{priority:93}),
  story(31,6,'Genres','editorial','events',d=>(d.events?.activityGenres.length ?? 0)>=2,d=>({title:d.events!.topType,copy:`${list(d.events!.activityGenres)}. Main-character energy.`}),{priority:63}),
  story(32,7,'Self-care','number','salon',d=>(d.salon?.sessions ?? 0)>=2,d=>({number:d.salon!.sessions,copy:`sessions, ${d.salon!.hours} hours of pampering. Main-character maintenance 💅`}),{actTitle:true,sound:'scissors_dryer',enter:'color'}),
  story(33,8,'Top weekday','number','clock',always,d=>({number:d.totals.topWeekdayPct,suffix:'%',copy:`${d.totals.topWeekday}s got ${d.totals.topWeekdayPct}% of you. Weekdays are just loading screens.`}),{sound:'city_mashup',enter:'color',exit:'number',sharedElements:['number']}),
  story(34,8,'Busiest week','editorial','map',d=>defined(d.totals.busiestWeek),d=>{const w=d.totals.busiestWeek!;return {title:w.label,copy:`${w.label}: ${w.dinners} dinners, ${w.movies} movie, ${w.salon} salon. You were everywhere, everywhere.`}}),
  story(35,8,'Money saved','number','cash',d=>d.totals.amountSaved>=500,d=>({prefix:'₹',number:d.totals.amountSaved,copy:"with District. That's a whole other weekend."}),{sound:'cha_ching',enter:'number',exit:'number',sharedElements:['number']}),
  story(36,9,'Identity','theme','identity',always,()=>({title:'Who you',accent:'really are',copy:'Okay. Time to find out who you really are.'}),{actTitle:true,enter:'color'}),
  story(37,9,'Going-out age','number','identity',always,d=>({number:d.identity.goingOutAge,copy:`Your going-out age is ${d.identity.goingOutAge}. ${d.identity.ageLine}`}),{duration:8000,enter:'number',exit:'number',sharedElements:['number']}),
  story(38,9,'Food city','editorial','pasta',always,d=>({title:d.identity.foodCity,copy:`You eat like you live in ${d.identity.foodCity}. ${d.identity.foodCityLine}`})),
  story(39,9,'Soul pincode','map','map',always,d=>({title:d.identity.soulPincode,copy:`Your soul pincode is ${d.identity.soulPincode} (${d.identity.soulLocality}). You've never met a café you didn't 'just want to try'.`}),{duration:8000}),
  story(40,9,'Spirit animal','editorial','owl',always,d=>({title:d.identity.spiritAnimal,copy:`You're ${/^[aeiou]/i.test(d.identity.spiritAnimal)?'an':'a'} ${d.identity.spiritAnimal}. ${d.identity.spiritLine}`})),
  story(41,9,'Red flag','sticker','identity',always,d=>({copy:`🚩 ${d.identity.redFlag}`}),{sound:'buzzer'}),
  story(42,10,'Your year as a film','editorial','film',always,d=>({title:d.finale.filmTitle,copy:`If your 2026 was a movie, it'd be ${d.finale.filmTitle}. ${d.finale.filmLine}`}),{duration:8000,enter:'zoom',sound:'drumroll_stab'}),
  story(43,10,'Persona + award','persona','persona',always,d=>({title:d.finale.persona,copy:`🏆 ${d.finale.award}`,date:`No. ${d.finale.serial} of ${d.finale.totalWraps}`}),{duration:8000,sound:'drumroll_stab',enter:'zoom',exit:'shared',sharedElements:['persona-id']}),
  story(44,10,'2027 prophecy','editorial','prism',always,d=>({title:'2027',copy:`The stars say 2027 brings ${d.finale.prophecy}.`}),{duration:8000,sharedElements:['persona-id'],enter:'shared',exit:'shared'}),
  story(45,10,'Share summary','summary','prism',always,d=>({title:d.finale.persona}),{enter:'shared',sharedElements:['persona-id'],duration:8000}),
  story(46,10,'Signal fading','end','signal',always,()=>({title:'▶ PLAY 2027',copy:"That's a wrap on your 2026 going-out season.",details:['Rewind complete. See you out there in 2027 🖤']}),{sound:'signal_reverse'}),
]
