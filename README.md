# District Rewind ’26

District’s 2026 going-out recap for the District Home prototype. The app itself (with the native host `MyApp/DistrictWrap.swift`, which opens `DistrictRewind.html` in a WKWebView and handles close, share and haptics) lives in the District-Stores repo. Check this repo out as `district-rewind/` inside that app and `npm run bundle:wrap` writes straight into its `MyApp` folder. A standalone clone writes the bundle and the Home banner to `native/` instead.

## District Home prototype

The active 16-screen story uses `src/wrap/frames.ts`, the cutouts under `design/figma/` and `design/editorial/`, and the WebGL player at `wrap.html`. Start `npm run dev` and open `/wrap.html`. Use `?s=8&still=1` to inspect an individual scene.

Run `npm run plates` after changing story art or gradients, then `npm run bundle:wrap` to update the iOS asset `MyApp/DistrictRewind.html`.

- **Words first.** Screens with `stage` in `frames.ts` set their words in the middle of the screen, glide them up under the close and share buttons, then raise the picture in. Each of them also gets a plate without its picture (`public/wrap/bg-N.jpg`). A tap while a screen is still staging finishes it before moving on.
- **Type.** There are three levels: `.sub` (17, cream) for lead-ins, `.head` (32, white) for the sentence that matters, and `.hero` (48) for the number, name or date. Nothing sits above y = 128.
- **The hand clip.** "Guess who made the cut?" rests on the first frame of the Gemini clip (`design/clip/source.mp4`), and scrolling to "YOU" scrubs it, turning the hand to point at you. On "YOU" the page moves the clip on by seeking and holds its last frame. Run `npm run clip` after replacing the video. It re-encodes the clip with a keyframe every 4 frames to `public/wrap/hand.mp4` and exports the stills the plates use.
- **Sound** is synthesised with Web Audio in `src/wrap/sound.ts`, so no files are needed. The speaker button mutes it.
- **Debug.** `?s=N&still` opens a finished screen, `?s=N&at=1.2` opens it 1.2 s into its sequence, `?t=3.5` parks halfway between two screens, and `?debug` sends the clip's state to `/__log` on the serving host.

The seven editorial cutouts were generated with the built-in ImageGen tool using the opening’s chrome hand as a material reference. The prompt set called for a hand with a cinema ticket and orbital crescent, pasta lifted on a chrome fork, a hand holding fries, a dining/cinema/live-music still life, a hand supporting a mirror ball, a gold flip calendar, and a hand holding rupee coins. Each cutout uses transparent edges, dark mirror reflections with violet and orange highlights, and a large silhouette that can sit over the plate gradients.

## Earlier React prototype

The earlier React story prototype is still available at the Vite root. Its build and profile instructions follow.

## Run locally

From `district-rewind/`:

```sh
npm install
npm run dev
```

Open the printed local URL. The **Profile** menu switches between Hardik’s full 30-story recap and Mira’s 20-story recap. The thin sample includes the first cinema outing in the annual total and omits the Movies act because it has only one visit. Production browser builds can expose the switch with `?dev=1`. To inspect a single story, use its registry ID, for example `?card=43&still=1` or `?profile=thin&card=45&still=1`.

Tap either side or swipe horizontally to navigate. Hold the screen or use the pause button to stop the timer. Swipe down to dismiss. The keyboard arrows, Space and Escape offer the same controls. Tune in on the first screen to start the soundtrack. Share produces a 1080 × 1920 PNG. **Compare with a friend** shares the recap with a persona prompt through the system share sheet where available.

### Build the earlier native fallback

```sh
npm run bundle:native
```

This rebuilds the self-contained `MyApp/DistrictWrap.html` with onboard artwork, audio and fonts. The shared Swift host supports this bundle as a fallback. Xcode Debug builds accept `-openDistrictWrap -wrapCard 43` and `-wrapThin`. Run the bundle command before rebuilding in Xcode after a web source change.

## Change an asset

- Put a PNG at `public/assets/heroes/<cardId>.png` to override one card, for example `43.png`. Use a near-black edge and keep the brightest area around the upper-middle so it clears the stats. Without an override, the card uses its named WebP hero and falls back to an abstract glow if it cannot be loaded. The Home poster uses `MyApp/DistrictRewindCover.jpg`.
- Put a file named `<sound>.mp3` in `public/audio/`. Use these IDs: `signal_tune`, `bed_loop`, `tawa_sizzle_plate`, `projector_shh`, `bag_beep`, `shuttle_squeak`, `crowd_roar_cut`, `scissors_dryer`, `city_mashup`, `ticker`, `shing`, `buzzer`, `cha_ching`, `drumroll_stab`, `signal_reverse`. Set the bed at 120 BPM and trim it to loop on a beat. When files are absent or fail to load, Web Audio synthesizes them.
- The Google Fonts families ship locally so the native app and exports work offline. Unbounded is the display font, Bodoni Moda italic supplies the accent, Space Mono carries the HUD and copy, and Permanent Marker is used on the sticker.

## Add a card

Add a stable numeric ID and an act to `src/engine/registry.ts`. Use a layout from `src/components/cards/`, supply the art name, write a pure `showIf(data)` predicate and return the personalised text and stats from `content(data)`. Use a higher priority to keep a category card under the story cap. Keep the category opener marked `actTitle`. Declare the `enter` and `exit` transition and the same `sharedElements` ID on both sides of a morph. Story order comes from IDs and runtime neighbours come from the assembled list.

## Eligibility

Opening, Big Picture, Identity and Finale are always represented. A category is included only when its opener qualifies. The engine keeps up to four eligible detail cards per category, then drops the lowest-priority category details until the recap is at most 30 stories. Order is chronological by registry ID. The share summary uses the same category gates.

| IDs | Stories | `showIf` |
| --- | --- | --- |
| 0–4 | Opening | Always |
| 5 | Dining | At least 3 visits |
| 6 | Cuisines | At least 4 cuisines |
| 7 | Dining Top 3 | At least 3 distinct restaurants |
| 8 | On repeat | At least 3 visits to the most visited restaurant |
| 9 | Dining neighbourhoods | At least 3 localities |
| 10 | Dining distance | At least 50 km |
| 11 | Biggest table | At least 6 people |
| 12 | Fine dining | At least 1 Condé Nast Top 50 venue |
| 13 | Movies | At least 2 movies |
| 14 | Hours in the dark | More than 24 hours, matching the copy |
| 15 | Top cinema | At least 2 visits to that cinema |
| 16 | First day first show | At least 1 first-day-first-show visit |
| 17 | Late shows | At least 2 shows after 10 PM |
| 18 | Popular movie | Title and audience data available |
| 19 | Shopping | At least 2 visits |
| 20 | Top shopping category | At least 2 stores in the category |
| 21 | Malls | At least 2 malls |
| 22 | Peak shopping month | Month available |
| 23 | Play | At least 1 booking |
| 24 | Hours on court | At least 2 hours |
| 25 | Sports tried | At least 2 sports |
| 26 | Early bird | At least 1 6 AM slot |
| 27 | Calories | At least 3 hours of play |
| 28 | Events & Activities | At least 1 event |
| 29 | Events and type | At least 2 events |
| 30 | Biggest event | Event and audience data available |
| 31 | Event genres | At least 2 genres |
| 32 | Salon | At least 2 sessions |
| 33 | Top weekday | Always |
| 34 | Busiest week | Week data available |
| 35 | Saved | At least ₹500 |
| 36–46 | Identity and finale | Always. The prophecy adds an untried category CTA when supplied. |

## Artwork direction

The built-in ImageGen tool generated a CRT with a prismatic flare and an illuminated gold lily with horizontal pixel-sort tears. Three production sheets added an isolated photoreal object per story theme on near-black. The objects include the cloche, cinema ticket, sneaker, shuttlecock, mic and scissors, plus the NCR-style route map, café Polaroid, chrome iris, owl, film reel, grid light burst, podium, pasta, wristband, clock, currency and cat. Prompts specified one centered hero, iridescent RGB streaks, controlled ambient lighting, generous negative space and artwork free of text so the app could typeset and animate the copy.
