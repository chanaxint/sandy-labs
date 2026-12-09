# Sandy Labs

Sandy Labs — The Journey: a cinematic website the visitor moves through by scrolling. The
homepage is currently one full-screen film driven by the scroll (no text or interface yet).
The previous site is kept on the `backup/pre-frontend-reset` branch.

Built with Next.js (App Router), React, TypeScript and Tailwind CSS v4, with Lenis smooth
scrolling and GSAP ScrollTrigger as the scroll engine.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint       # ESLint
npm run typecheck  # TypeScript
```

## Structure

```
app/layout.tsx              root layout (metadata, global styles, starts the scroll engine)
app/page.tsx                homepage: the journey film, then "What we do" (+ debug panel)
app/globals.css             Tailwind import and a white page background
lib/scroll/engine.ts        Lenis + GSAP ScrollTrigger, one shared ticker, one instance
lib/scroll/scene.ts         createScene(): scroll-scrubbed scenes with progress, pinning, media
components/scroll/          <SmoothScroll /> (engine starter) and <ScrollScene /> (React scene)
lib/journey/config.ts       the film's tuning: scroll pace, scrub, blending, sizes, caching
lib/journey/frameSource.ts  WebCodecs decoder: ranged downloads, frame cache, decode-ahead
lib/journey/film.ts         scroll progress → frame → full-screen canvas
components/journey/         <JourneyFilm /> and the <JourneyDebug /> panel (`?debug`)
public/media/journey/       encoded film (2160p/1440p/1080p/720p H.264, 720p AV1), frame indexes, poster, thumbnails
scripts/journey/            build-journey.sh + index.py: encodes the film from the source video
components/site/WhatWeDo.tsx "What we do": its opening (lib/site/whatWeDo.ts)
public/media/what-we-do/    its two layers; scripts/what-we-do/build-layers.py builds them from design/what-we-do/
public/media/{hero,intro}/  media from the previous site, kept but not used
scripts/intro/              pipeline that built the previous intro videos
```

## Scroll engine

- One Lenis instance (`autoRaf: false`) stepped from `gsap.ticker`, ScrollTrigger updated on
  every Lenis scroll event and `gsap.ticker.lagSmoothing(0)`: smooth scrolling, scroll-linked
  scenes and all GSAP animation share one requestAnimationFrame loop.
- `startScrollEngine()` is reference-counted, so Strict Mode, Fast Refresh or a second caller
  never create a second instance.
- Mouse wheel and trackpad are smoothed (`lerp` 0.09, a smooth glide of about half a second); touch keeps the
  device's native scrolling and momentum. With `prefers-reduced-motion`, smoothing is off and
  scenes follow the scroll directly.
- A scene's progress (0 → 1) is a function of the scroll position: it moves forward when
  scrolling down, back when scrolling up, stops when the scroll stops, and stays in sync at any
  speed. Long scenes pin their full-screen stage for `length` viewport heights.
- Media (image sequences, video seekers, timelines) plugs in through `SceneMedia.render()`.
- Ambient loops (CSS keyframes or free-running GSAP tweens) keep playing when scrolling stops.

## The journey film

The source (3840×2160, 60 fps, 84 s, 5034 frames) is encoded by
`scripts/journey/build-journey.sh <source.mp4>`. First `fix_duplicates.py` rebuilds the
in-between frames that the 60 fps conversion had copied from a neighbour (a stop twelve
times a second) from the optical flow, then `smooth_cuts.py` softens two rough spots (a light
zoom blur and fade over the hard cut at 36.6 s; time eased through the abrupt camera turn at
54 s with optical-flow in-betweens, +24 frames → 5058). Every frame is kept at 2160p (4K),
1440p ("2K") and 1080p in H.264, plus a light 720p at 30 fps in H.264 and AV1, no B-frames and a keyframe
every second, tuned against blocking and banding in flat sky and snow, plus a JSON index of
each frame's byte range. Files over 45 MB are split into `.bin` parts at keyframes (GitHub's
100 MB file limit). The player decodes frames itself with WebCodecs and draws the one the
scroll position asks for on a full-screen canvas:

- Scroll down plays forward, up plays back, stopping the scroll stops the film; the film is
  a function of the scroll position (`scrub: true`), smoothed only once, by Lenis.
- Pace: `pace` in `lib/journey/config.ts`, scroll distance per film second for each stretch
  of the film (slower where phrases are read in a short shot, quicker over empty stretches;
  ~30 screens in all, ~18% slower than an even 30vh per second). `lib/journey/pace.ts`.
  Smoothing: `scrollSettings.lerp` in `lib/scroll/engine.ts`. Both in one place each.
- While scrolling slowly, the two real frames around the position are cross-faded for the
  fraction of a frame in between, so it glides instead of stepping (not when scrolling
  faster, where it would double moving parts).
- No waiting: the page scrolls at once. The 720p fill-in (30 fps: light to fetch and
  decode) plays from the first moment; the size the screen needs loads alongside and takes
  over wherever its frames are ready. When the scroll is faster than the device decodes the
  sharp size, the sharp size pauses and the fill-in carries the motion, until the scroll
  slows again.
- Frames are copied into GPU textures and drawn with WebGL 2 (copying them into
  ImageBitmaps is what limits the frame rate on many machines); without a GPU, a 2D canvas.
  `?renderer=2d` / `?renderer=webgl` forces one, for comparison.
- The sharp size is chosen per screen and device: 2160p on screens 3000+ device pixels
  wide (not on touch devices), 1440p from 1700, 1080p from 1200; each only if the device
  decodes it fast enough (tested at start-up and again while scrolling), otherwise the
  next size down.
- Bytes load in ranges around the current position first, ahead of the scroll; past a
  memory budget the parts farthest away are let go (and fetched again if needed). Frames
  decode ahead in the scroll direction into a cache sized from a memory budget (fewer
  frames at 4K; hardware decoders have limited buffers).
- Never black: poster behind the canvas, then the nearest decoded frame or a thumbnail.
- Reloading keeps the position. Without WebCodecs it falls back to seeking a `<video>`.
- Debug panel: only with `?debug` in the URL (development and production alike).
- Phones and tablets get at most 1080p and a smaller frame cache (mobile browsers close
  tabs that use too much memory); touch keeps native scrolling.
- Testing on a phone: WebCodecs only runs on HTTPS (or localhost), so a phone opening
  `http://<computer-ip>:3000` gets the plain-video fallback. Serve the local build over
  HTTPS instead, e.g. `npx cloudflared tunnel --url http://localhost:3000`, and open the
  `https://….trycloudflare.com` address it prints (add `?debug` for the panel).

## Opening, header and menu

- Loading screen (`components/site/LoadingScreen.tsx`): white, with the island mark small
  and thin at the centre, its lines running round and chasing each other (CSS). Rendered
  on the server, it fades once the film has drawn its first frame (at least 1.4 s, at most
  8 s); not in the Studio. Reduced motion: the mark stands still.
- The opening (`components/site/IntroGate.tsx`): the full logo over the clouds and a "Let's
  take a journey" button at the bottom centre; scrolling does nothing until it is pressed.
  While it waits the clouds drift slowly to the left (`components/site/IntroClouds.tsx`:
  the poster's cloud band beside its mirror image, `intro-clouds.webp`, framed exactly like
  the film's first frame and faded in below the horizon; CSS keyframes; none with reduced
  motion). Once started they keep drifting and go down with the camera: as the film tips
  into the clouds (frames 230–315) the band rises and grows with it and fades as the screen
  fills with cloud, so nothing jumps back to the first frame.
  Pressing it fades the wordmark and the button and carries the mark up to the top centre
  while the film runs by itself (2.4 s, scroll still held) to the first phrase ("Let's
  see just how far an idea can take us.", as the camera goes into the clouds), then hands the scroll over with a small "Scroll" hint at the bottom
  centre, gone once the visitor scrolls. Back at the very start of the film, a new scroll
  up (wheel, swipe, ↑/PageUp/Home; not the momentum of the scroll that got there) brings
  the opening back, the mark coming down from the header. Skipped when the page opens
  mid-film (a reload) and in the Studio; reduced motion: a fade, then straight to the
  first phrase.
- No scrollbar: a thin progress line at the right edge stands in for it
  (`components/site/ScrollProgress.tsx`), from the island mark at the top to a moon (the
  night) at the bottom, filling with the scroll; shown once the journey has started.
- Header (`components/site/SiteHeader.tsx`): "Contact us" at the top left (not connected
  yet: there is no contact page or address), the mark at the top centre (back to the start)
  and a two-line menu button at the top right. The menu (Motion) has two entries for now:
  Home (back to the start of the film) and Create my website (`lib/site/copy.ts`).
- "Create my website" (`components/site/CreateFlow.tsx`, copy, industries and website
  types in `lib/site/create.ts`): the closing phrase's call to action, or the menu's, plays
  the film's dusk backwards by itself (scroll held) so the night turns back into morning
  (frame 4600), with a warm dawn light rising from the horizon on the way; the story's
  lines and the shooting stars step aside, and the steps open over the morning sky (drifting
  slowly to the right: `MorningSky.tsx`, the film's frame 4600 beside its mirror image,
  `morning-sky.webp`, made with `scripts/journey/frame_still.py`) in a
  see-through, softly blurred card (radio groups, keyboard and screen-reader friendly;
  each title slides up from behind its edge):
  1. which industry (eight, two columns; "Other" opens a small field in its own box);
  2. what kind of website: e-commerce, corporate, portfolio, booking or landing page,
     the ones that fit the industry, best first (marked recommended) and described for it
     (`sitesFor`); "Other" gets all five;
  3. the design style: minimal & luxury, modern & dynamic, 3D experience, cinematic
     scroll, playful & colourful, each shown as a small moving preview of abstract shapes
     (`components/site/StylePreview.tsx`, CSS keyframes `.sp-*`; still with reduced motion)).
  4. the dream website in the visitor's own words: the card gives way to large words in
     the middle (the title, then short lines about the studio in its place, 7 s each,
     each sliding up from behind its edge and leaving upwards: `dreamLines`) and a wide writing field (like a chat
     box) just below them, growing with the text, over a silent looping video (a flight round a
     seaside residence, `public/media/create`, AV1 and H.264 at 1080p and 720p, built by
     `scripts/create/build-dream.sh` from the GitHub release `create-video-2`: every scene
     re-timed to one even, slightly quick pace with optical-flow in-betweens at 60 fps by
     `scripts/create/dream_loop.py`, forward only; it ends on the shot it began with, and
     the in-betweens from its last frame to its first make the loop seamless, no cut or
     dissolve; a still poster with reduced motion).
  Back returns to the step before with the answers kept.
  There is no way back to the night from the steps; the menu's Home still leaves them. Nothing is sent anywhere (no backend), so step 4's Send isn't wired
  yet. Reduced motion: straight there, fades only.
- Logo: traced from the brand artwork (`design/brand/sandy-labs-logo.jpg`) into SVG paths
  (`lib/brand/logo.ts`, `components/brand/SandyLogo.tsx`).

## The story

The film tells one story, scene by scene, in short phrases that follow each other: from
the invitation above the clouds, through the island, the take-off, the plane swap in the
fog, the fjord, the snowboarder's jump, Miami and the jet, to the night sky and the call
to action. Each phrase is tied to a moment in the footage, not to a time.

- Copy (English and Turkish), timing and placement: `lib/journey/story.ts`, as scenes of
  phrases (the final approved story, 01–14: 01 is the start button's line, 12, the camera
  tilting up to the sky, has no line; Sandy Labs is told as a brand ecosystem, not only a
  website maker). Each phrase has four film frames, `in` → `shown` →
  `out` → `gone` (the gap to the next `in` is the pause between phrases, with film-only
  stretches between events). Every ordinary phrase sits in one fixed place, centred low on
  the screen (`storyPlace`: desktop and phone), one block at a time; it comes in with a
  fade and a small rise and goes with a soft fade. The clouds' lines (04, 06) stand in the
  middle and show where the cloud is behind them (`cloudPlace`); the jet's two lines (10–11) stand in
  the sky above the skyline (`skyPlace`), the jet filling the lower middle there; the jump's
  phrase is large either side of the rider; the closing line and its call to action stand
  on the left. Text tone (light or dark) follows the footage behind it.
- Reading rhythm: each line's stretch of film is paced (`pace` in config) so that, at a
  calm scroll of about 45 vh a second, it comes in over ~0.6 s, stays 2.2–3.4 s by its
  length (about 105–140 vh of scrolling) and goes over ~0.5 s; the frames in story.ts
  match. Stretches without a line keep their own pace.
- A wall of cloud over the two hard cuts (`lib/journey/veils.ts`): A, the take-off to the
  flight over the sea (frames 880–1072: rising as the plane leaves the ground, covering the
  screen before the cut at 908–918 and on past the smoothed cut from the coast to the open
  sea at 1020–1036, so it opens with the plane already over the sea, followed from behind,
  and no runway, coast or island is seen again), with "And the right beginning…"; B, the
  snowy plane's peaks to the snowboard slope (2166–2458: it stays over the start of the slope
  and has gone at 2458, below the crest, where the film carries on), with "Because every new
  horizon brings new possibilities." (06, moved here from the fjord; "That's when watching
  isn't enough…" then comes with the snowboarder). As if the camera sank through a bank of cumulus: the
  cloud's edge rises from the bottom until the screen is white, drifts, then its underside
  rises out of the top and the new scene shows from the bottom up. Each cloud's phrase stands still in
  the middle of the screen, as if it had always been there and the cloud brought it out: it
  shows only where the cloud is behind it (veils.ts gives its place a soft mask that follows
  the cloud's edge up through it, and its underside out), and stays masked once the cloud
  has gone. Two banks (the back one leads
  in and lingers out) of thin cumulus billows, big ones along the bank with smaller ones on
  their tops, lit from above, soft at the edge; between the edges the cloud's inside is the
  film's own view from inside a cloud (frame 340), lightened and repeating downwards
  (`public/media/journey/veil-wall*.webp`, `veil-inside.webp`, `scripts/journey/cloud_wall.py`,
  run by `build-journey.sh`); driven by the film frame, so it plays backwards exactly. The scroll
  pace is slow all through it (`pace` in config), so it passes unhurried. Reduced motion:
  the white just fades.
- `components/journey/CinematicTextOverlay.tsx` renders a phrase; `lib/journey/storyTimeline.ts`
  puts them on a GSAP timeline in film frames, set from the film scene's scroll progress
  (through the pace mapping) with a short glide (`follow`, 0.65 s): they play backwards when
  scrolling up and stop when the scroll stops. Lines move as whole lines (fade and ~16px,
  or a mask), never word by word, a short offset apart; a line waiting its turn rests
  hidden. No timers. Reduced motion: fades only, no glide.
- Text colours: each scene has an `ink` (light and dark) in `lib/journey/story.ts`, taken
  from its own footage (light text in the colour of the scene's light, dark text in the
  colour of its shadows: dawn-cloud umber, island sand, glacier navy and ice, steel navy on
  the snow, Miami sand, moonlight silver at night). Each was made as rich as legibility
  allows over the frames its phrases sit on: never much below plain snow/ink there, and
  7:1 or more where those reach it. A phrase uses its scene's colour for its tone.
- Every phrase stays on screen (`lib/journey/fit.ts`): text that would run past an edge
  (a longer Turkish line, a narrow window) gets smaller until it fits, then moves in from
  that edge; phrases that fit stay exactly as laid out.
- Shooting stars (`components/journey/ShootingStars.tsx`): over the night at the end
  (from frame 4860), one every 5–6.5 s from a random place in the upper sky, faint and
  quick, behind the story's lines; CSS keyframes, scheduled with `gsap.delayedCall`; none
  with reduced motion.
- The jump (`lib/journey/jumpBeat.ts`): scrolling forward onto the approach to the lip
  (3062), the scroll is held and the film plays by itself, a little faster than its own
  speed, and stops dead on the frame where the board is side-on in the air (3116); it holds
  0.8 s as "You want to feel it." cuts in, then breaks out at full speed through the landing
  and on until the rider has carved off the left of the frame (3224), easing out only at
  the very end; the phrase goes and the scroll is handed
  back (the scroll position itself is animated, so film, ScrollTrigger and scroll stay in
  step). Once per pass: it re-arms after stepping back a little before the approach;
  scrolling back through it or jumping over it plays nothing. Reduced motion: no beat, the
  phrase fades with the scroll.
  The phrase is large in the sky either side of the rider (on the snow below him on
  phones), and his cut-out (`lib/journey/rider.ts`, frames in `public/media/journey/rider/`
  from `scripts/journey/matte_rider.py`) is drawn in front of it.
- Story Studio, `/studio` (not linked anywhere): the site in an iframe at desktop or phone
  size; pick a phrase and the film goes to it; drag it into place (it snaps to the centre and
  thirds guides; arrow keys nudge it, buttons centre it), set its size, text (EN/TR),
  colour, shade, entrance/exit and frames; "Play" previews it with the real scroll animation.
  Desktop and phone layouts are separate. A draft is kept in the browser. "Save…" writes
  `story-layout.json` (Chrome can write it straight into `lib/journey/`), or Download / Copy
  JSON. The site applies `lib/journey/story-layout.json` over the phrases designed in
  `story.ts` (`lib/journey/storyStore.ts`); commit that file to publish a layout.
- Language: English or Turkish, from the browser's language until the visitor picks one
  (the menu's EN / TR, the service pages' header and the footer; remembered).
  `lib/i18n/lang.tsx`, shared types in `lib/i18n/types.ts`.
- Type: Instrument Serif for the phrases, Instrument Sans for the button and the language
  switch (next/font). Readability comes from a soft text shadow, plus a faint local shade
  behind busy footage (`veil`); the film itself is never darkened.
- The closing line has two buttons: "Build Your Brand" opens Create my website (its steps;
  nothing is sent, there is no backend) and "Explore Our Services" goes to the ecosystem on
  the home page (`#ecosystem`).

## After the journey: Sandy Labs (Phase 1, ecosystem foundation)

The home page goes on after the film with the company's own content, then each service has
its page. Everything shares one design system and one set of data.

| Part | Where |
| --- | --- |
| 1. The Journey (unchanged) | `components/journey/`, `lib/journey/` |
| 2. Introduction (opening on the valley) | `components/site/WhatWeDo.tsx`, `HomeIntroduction` |
| 3. Our Ecosystem (four cards → service pages) | `HomeEcosystem`, `components/ecosystem/ServiceCard.tsx` |
| 4. Sandy Platform (the vision; in development) | `HomePlatform` |
| 5. About Sandy Labs | `HomeAbout` |
| 6. Contact / CTA | `HomeContact`, `components/layout/SiteFooter.tsx` |
| Service pages `/sites` `/reach` `/presence` `/flow` | `app/[service]/page.tsx` → `components/ecosystem/ServicePage.tsx` |

- Services: `lib/ecosystem/services.ts` is the one source (name, route, accent, copy EN/TR,
  categories, call to action, the Sandy Platform module each becomes). A new service is a
  new entry there; its page, card, menu and footer links follow.
- SandyFlow's page adds the ready-made business bots (`lib/ecosystem/bots.ts`,
  `components/ecosystem/BusinessBots.tsx`): what goes in and what comes out of each. The bots
  run on a separate bot server, not in this repo; the site does not talk to it yet.
- Copy: `lib/site/home.ts` (home sections), `lib/site/servicePage.ts` (shared service page
  copy), `lib/site/copy.ts` (chrome). No client names, quotes or figures: none are real yet.
- Navigation: `lib/site/nav.ts` (home sections; routes reserved for later phases:
  `/account`, `/workspace`, `/dashboard`, not built or linked). `components/ui/SmartLink.tsx`
  decides how a link goes: another route through next/link; a home section (`/#id`)
  scrolls there on the home page or loads the home page there from elsewhere
  (`components/home/HomeEntry.tsx`, which also skips the opening); `/#create` opens Create
  my website. The home page itself (`/`) is a full load, so the journey starts at its opening.
- Chrome: on the home page the header turns to ink over the content (`data-chrome` on
  <html>) and the menu lists the sections, the services and the language; other pages use
  `components/layout/PageHeader.tsx`. Every page ends with `SiteFooter`.
- Design system (`app/globals.css`): ivory, cream and beige grounds, stone for quiet text,
  ink hairlines (`--color-ivory/cream/beige/stone/line`); `eyebrow`, `display-1/2/3`,
  `lede`, `btn btn-solid` / `btn-quiet`, `text-link`, `card-link`; one accent per service
  (`--accent`, from the config). Components: `components/ui/` (Section, SectionHeading,
  SmartLink, LangSwitch).
- A route change starts each page clean (`components/scroll/SmoothScroll.tsx`: top, scroll
  free, ScrollTrigger re-measured).
- Not built (later phases): accounts, brand workspaces, Sandy Dashboard, any backend. The
  contact section offers Create my website and the services; there is no form or address yet.

### The introduction's opening

After the journey comes the introduction (`components/site/WhatWeDo.tsx`, copy and tuning in
`lib/site/whatWeDo.ts`). Its opening is the user's painting of the valley at dawn, whole
and bottom-aligned (as wide as the screen; on phones as wide as keeps the whole village
in view, its sky going on above). The stage pins for 1.2 screens while only the village
and its hill rise a little (5% of their picture), as a layer of their own; their hill goes
on below the picture, so nothing opens under it. Reduced motion: it stays still.

The layers come from `design/what-we-do/` (the painting, and the village alone on white)
through `scripts/what-we-do/build-layers.py`: the village is cut out of its white (the snow
on the hill stays), placed exactly over the painting's village (matched by features), its
hill carried on downwards as its own lowest slope enlarged in steps (nearer ground) into
shade; the painting has its own village filled in from around it (only ever seen at the
village's edges as it rises) and more sky above it, so the frame is 16:10. The pictures are
2000 px wide; larger originals would make them sharper on large screens.

The progress line at the right follows the journey only (`ScrollProgress.tsx`).

## What is (and isn't) connected

There is no backend yet: no API routes, database, authentication or environment variables.
