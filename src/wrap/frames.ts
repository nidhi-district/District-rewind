/* District Rewind, screen by screen, in the 402 × 874 iPhone 17 frame.

   The opening follows Figma D-Rewind (Section 1) exactly; the rest of the story is the storyline
   in Section 2, set over the editorial chrome cutouts in design/editorial.

   Type, one family (Unbounded) and three levels, so it is clear what to read first:
     .sub   17  the lead-in and the aside, cream
     .head  32  the sentence that matters, white (the Figma statement size)
     .hero  48  the fact itself: a number, a name, a date (the Figma title size)
   The designed "Guess who made the cut?" (27) and "YOU" (97) keep their Figma sizes.
   Nothing is set above y = 128: that band belongs to the close and share buttons.

   `clip` screens show the chrome-hand video (public/wrap/hand.mp4, from the Gemini clip in the
   project root): "Guess who made the cut?" rests on its first frame, and scrolling to "YOU"
   scrubs it, so the hand turns to point at you; on "YOU" it then plays on and holds.

   `stage` screens put the words first: they rise in the middle of the screen, glide up to
   `stage.top`, and only then does the picture (the `hero` layers) rise in under them.
   `layers` is the picture, rendered into plates (with and without the hero layers);
   `text` is set live on top; `next` is how this screen turns into the next one. */

export type Layer =
  | { kind: 'img'; src: string; left: string; top: number; width: number; height: number; centered?: boolean; opacity?: number; blur?: number; blend?: string; fit?: 'contain'; hero?: boolean; fadeTop?: number }
  | { kind: 'glowTop' }        // node 4:30: the violet glow, rotated, blurred, 60%
  | { kind: 'glowWarm'; at: 'centre' | 'corner' } // nodes 7:29 / 4:35: the warm glow frame
  | { kind: 'card'; left: number; top: number; width: number; height: number; src: string; hero?: boolean } // the alter-ego card

export type Anim = 'rise' | 'letters' | 'type' | 'punch' | 'wave' | 'fade'
export type Text = { html: string; style: string; anim?: Anim; delay?: number }
export type Move = 'melt' | 'shutter' | 'iris' | 'burn' | 'swipe' | 'swipeDown' | 'drip' | 'bulge' | 'clip'
export type Rect = { left: number; top: number; width: number; height: number }
export type Frame = {
  id: string; bg: string; wash?: string; layers: Layer[]; text: Text[]
  next?: { move: Move; amt?: number }; focus?: [number, number]; figma?: string
  stage?: { top: number }
  clip?: { at: number; rect: Rect }
}

/* The hand clip (720 × 1280). Its first frame is the Figma crossed-fingers hand at 0.977×, so this
   rect lines the two up exactly (fingertip at y 358). On "YOU" the clip sits 150 px higher, so the
   fist ends up under the word. The clip's own black is #0c0d0c; the Gemini mark stays off-frame. */
export const CLIP = {
  black: [11.7 / 255, 12.9 / 255, 11.7 / 255] as [number, number, number],
  morphEnd: 2.0, // seconds: the hand has turned into the pointing fist
  guess: { left: -67.01, top: 232.51, width: 533.39, height: 948.25 } as Rect,
  you: { left: -67.01, top: 82.51, width: 533.39, height: 948.25 } as Rect,
}
const clipStill = (name: string, rc: Rect): Layer =>
  ({ kind: 'img', src: `clip/${name}`, left: `${rc.left}px`, top: rc.top, width: rc.width, height: rc.height, blend: 'lighten', hero: true })

const U = "font-family:'Unbounded Variable','Unbounded',sans-serif;font-weight:700;line-height:normal;"
const TITLE = 48.047, STATEMENT = 32.399, ASIDE = 27.263, BIG = 97.26
const WHITE = '#fff', CREAM = '#fff2c5'
const ls = (size: number) => `letter-spacing:${(-size / 100).toFixed(4)}px;`
/** a centred statement or aside, as on Figma 4:17 / 4:23 */
const mid = (top: number, size: number, color: string, width = 339.699) =>
  `${U}left:201px;top:${top}px;width:${width}px;transform:translateX(-50%);text-align:center;font-size:${size}px;${ls(size)}color:${color};`
/** a left-set stack of .sub / .head / .hero lines */
const stack = (top: number, x = 24, width = 354) => `${U}left:${x}px;top:${top}px;width:${width}px;`
/** a centred stack */
const stackMid = (top: number, width = 354) => `${U}left:201px;top:${top}px;width:${width}px;transform:translateX(-50%);text-align:center;`
const sub = (html: string) => `<p class="sub">${html}</p>`
const head = (html: string, color = '') => `<p class="head"${color ? ` style="color:${color}"` : ''}>${html}</p>`
const hero = (html: string) => `<p class="hero">${html}</p>`
const stat = (n: number, label: string) => `<p class="stat"><span class="hero" data-count="${n}">${n}</span><span class="sub">${label}</span></p>`

// Two off-centre pools of light with a charcoal break behind the copy, sampled from the opening.
const wash = (upper: string, lower: string) => [
  `radial-gradient(ellipse 76% 32% at 11% 10%, ${upper} 0%, transparent 94%)`,
  `radial-gradient(ellipse 99% 59% at 89% 85%, ${lower} 0%, transparent 95%)`,
  'linear-gradient(154deg, #252323, #1c1b21 55%, #19171d)',
].join(', ')
const editorial = (name: string, left: string, top: number, width: number, height: number): Layer =>
  ({ kind: 'img', src: `editorial/${name}.webp`, left, top, width, height, centered: true, fit: 'contain', hero: true })

const TOP = 132 // where the words settle, under the close and share buttons

export const FRAMES: Frame[] = [
  { // Figma 2:5
    id: 'cover', figma: '2:5', bg: '#1d1d1d', next: { move: 'iris' }, focus: [200, 470],
    layers: [
      { kind: 'img', src: 'figma/hands-cupped', left: '-38.43px', top: 258.5, width: 478.864, height: 615.496 },
      { kind: 'glowTop' },
      { kind: 'glowWarm', at: 'centre' },
    ],
    text: [
      { html: 'District', anim: 'letters', style: `${U}left:32.85px;top:273.45px;font-size:${TITLE}px;letter-spacing:-0.4805px;color:#fff;white-space:nowrap;` },
      { html: 'Rewind', anim: 'letters', delay: 280, style: `${U}left:165.9px;top:332.58px;font-size:${TITLE}px;letter-spacing:-0.4805px;color:#fff;white-space:nowrap;` },
    ],
  },
  { // storyline 1, second beat: inside the cupped hands
    id: 'yes', bg: '#1d1d1d', next: { move: 'swipeDown' }, focus: [200, 470],
    layers: [
      { kind: 'img', src: 'figma/hands-cupped', left: '-110px', top: 205, width: 622.5, height: 800.1 },
      { kind: 'glowTop' },
      { kind: 'glowWarm', at: 'centre' },
    ],
    text: [
      { html: head('The good times we had') + sub('Every good memory starts with a little ‘YES’.'), anim: 'rise', style: stackMid(TOP, 330) },
    ],
  },
  { // Figma 4:17
    id: 'memories', figma: '4:17', bg: '#1d1d1d', next: { move: 'shutter' },
    layers: [
      { kind: 'img', src: 'figma/hands-cd', left: '-22.65px', top: 285.04, width: 479.79, height: 719.685, opacity: .5 },
      { kind: 'glowWarm', at: 'centre' },
    ],
    text: [
      { html: 'We went through some of our favourite memories.', anim: 'rise', style: mid(327.04, STATEMENT, WHITE) },
    ],
  },
  { // Figma 4:23, the hand now the first frame of the clip
    id: 'guess', figma: '4:23', bg: '#0c0d0c', next: { move: 'clip' }, clip: { at: 0, rect: CLIP.guess },
    layers: [
      { kind: 'glowWarm', at: 'corner' },
      clipStill('hand-0', CLIP.guess),
    ],
    text: [
      { html: 'Guess who made the cut?', anim: 'letters', style: mid(283, ASIDE, CREAM, 285.847) },
    ],
  },
  { // Figma 7:40: the clip after the hand has turned to point at you
    id: 'you', figma: '7:40', bg: '#0c0d0c', next: { move: 'iris' }, focus: [205, 560], clip: { at: CLIP.morphEnd, rect: CLIP.you },
    layers: [
      { kind: 'glowWarm', at: 'corner' },
      clipStill('hand-end', CLIP.you),
    ],
    text: [
      { html: 'it’s', anim: 'fade', style: mid(243, ASIDE, CREAM, 285.847) },
      { html: 'YOU', anim: 'punch', delay: 420, style: mid(268.46, BIG, WHITE, 285.847) },
    ],
  },
  { // storyline 3
    id: 'interstellar', stage: { top: TOP }, bg: '#252327', wash: wash('#71506a', '#39327a'), next: { move: 'drip' }, focus: [201, 551],
    layers: [
      editorial('first-movie', 'calc(50% + 22px)', 325, 488, 580),
    ],
    text: [
      { html: sub('Let&#39;s go back to where it all began.') + hero('<span data-scramble>Interstellar</span>') + sub('14 February, 2025'), anim: 'rise', style: stack(TOP) },
    ],
  },
  { // Figma 7:70's heels, with the storyline 4 copy
    id: 'night', figma: '7:70', stage: { top: TOP }, bg: '#2c2b2b', next: { move: 'burn' }, focus: [256, 620],
    layers: [
      { kind: 'glowWarm', at: 'corner' },
      { kind: 'img', src: 'figma/heels', left: '-53.19px', top: 236, width: 618.094, height: 618.094, hero: true, fadeTop: 170 },
    ],
    text: [
      { html: sub('That was just the beginning.') + hero('<span data-count="24">24</span>') + head('little escapes from the everyday'), anim: 'rise', style: stack(TOP) },
    ],
  },
  { // Figma 7:85
    id: 'type', figma: '7:85', bg: '#2c2b2b', next: { move: 'bulge' },
    layers: [
      { kind: 'img', src: 'figma/flow-blue', left: '-251.55px', top: -85.56, width: 994.65, height: 994.65, blur: 57 },
    ],
    text: [
      { html: sub('We&#39;ve been getting to know you.') + '<p class="head" data-type>And we think we know your type</p>', anim: 'type', style: stack(360, 21, 348) },
    ],
  },
  { // Figma 7:100
    id: 'food', figma: '7:100', stage: { top: TOP }, bg: '#262424', wash: wash('#815449', '#42316b'), next: { move: 'swipe' }, focus: [190, 565],
    layers: [
      { kind: 'img', src: 'figma/ribbons', left: '50%', centered: true, top: .21, width: 491.51, height: 873.795, opacity: .30, blend: 'color-dodge' },
      editorial('dining', 'calc(50% + 22px)', 325, 474, 596),
    ],
    text: [
      { html: sub('It&#39;s a love story. With food.') + hero('<span data-count="12">12</span>') + head('dining experiences'), anim: 'rise', style: stack(TOP) },
    ],
  },
  { // Figma 7:116, with the end of storyline 6
    id: 'fries', figma: '7:116', stage: { top: TOP }, bg: '#262525', wash: wash('#675077', '#66382e'), next: { move: 'shutter' }, focus: [187, 538],
    layers: [
      { kind: 'img', src: 'figma/flow-orange', left: '-395.07px', top: -149.29, width: 736, height: 1445, blur: 44, opacity: .63 },
      editorial('fries', 'calc(50% - 13px)', 344, 498, 615),
    ],
    text: [
      { html: head('Turns out the love of your life comes with a side of fries.'), anim: 'wave', style: stackMid(TOP, 350) },
    ],
  },
  { // storyline 7
    id: 'box', stage: { top: TOP }, bg: '#262525', wash: wash('#675071', '#3c426c'), next: { move: 'swipeDown' }, focus: [202, 571],
    layers: [
      editorial('outings', '50%', 384, 422, 420),
    ],
    text: [
      { html: sub('But you&#39;re not one to put yourself in a box.') + stat(12, 'delicious adventures.') + stat(8, 'cinematic escapes.') + stat(3, 'nights of live music.'), anim: 'rise', style: stack(TOP) },
    ],
  },
  { // storyline 8
    id: 'saturday', stage: { top: TOP }, bg: '#211e25', wash: wash('#74556f', '#493877'), next: { move: 'iris' }, focus: [214, 554],
    layers: [
      editorial('saturday', 'calc(50% + 22px)', 346, 482, 592),
    ],
    text: [
      { html: sub('If happiness had a day of the week…<br>Yours would be') + hero('<span data-roll="Monday|Tuesday|Wednesday|Thursday|Friday|Saturday">Saturday</span>'), anim: 'rise', style: stack(TOP) },
    ],
  },
  { // storyline 9
    id: 'golden', stage: { top: TOP }, bg: '#262424', wash: wash('#855840', '#593645'), next: { move: 'drip' }, focus: [204, 600],
    layers: [
      editorial('golden-month', 'calc(50% + 14px)', 444, 442, 412),
    ],
    text: [
      { html: sub('And then there was your golden month.') + hero('<span data-roll="January 2026|March 2026|May 2026|July 2026|August 2026|October 2026">October 2026</span>') + head('<span data-count="6">6</span> experiences.') + sub('A month worth reliving. The other months could never.'), anim: 'rise', style: stack(TOP) },
    ],
  },
  { // storyline 10
    id: 'saved', stage: { top: TOP }, bg: '#262321', wash: wash('#80614a', '#483763'), next: { move: 'bulge' }, focus: [198, 553],
    layers: [
      editorial('savings', 'calc(50% - 18px)', 339, 493, 577),
    ],
    text: [
      { html: sub('Good times came with good things.') + hero('<span data-count="4820" data-format="inr">₹4,820</span> <span class="unit">saved</span>') + sub('Good taste and good decisions?'), anim: 'rise', style: stack(TOP) },
    ],
  },
  { // storyline 11
    id: 'alterego', stage: { top: TOP }, bg: '#262525', wash: wash('#605073', '#4e325c'), next: { move: 'burn' }, focus: [197, 535],
    layers: [
      { kind: 'card', left: 25, top: 300, width: 344, height: 470, src: 'figma/hand-crossed', hero: true },
    ],
    text: [
      { html: sub('We&#39;ve seen enough. And it&#39;s official.') + head('Meet your going-out alter ego.'), anim: 'rise', style: stack(TOP) },
      // placeholder: the storyline doesn't name the persona yet
      { html: head('<span data-scramble>The After Hours Regular</span>'), anim: 'rise', delay: 2900, style: stack(676, 49, 296) },
    ],
  },
  { // Figma 18:213, with the storyline 12 copy; the cupped hands come back
    id: 'bye', figma: '18:213', stage: { top: TOP }, bg: '#262525', wash: wash('#765068', '#3c386e'), focus: [200, 640],
    layers: [
      { kind: 'img', src: 'figma/hands-cupped', left: '-38.43px', top: 440, width: 478.864, height: 615.496, hero: true },
    ],
    text: [
      { html: head('And to think, it all started with a little ‘yes’.') + sub('Here&#39;s to more firsts.<br>More favourites.<br>More “you had to be there.”') + head('Bye! see you outside!', CREAM), anim: 'rise', style: stack(TOP) },
    ],
  },
]
