# Sandy Labs

A subscription-based platform for creating and growing digital brands: each customer gets
their brand's own digital agency (brand name, logo, identity, website, social content, ad
creatives and funnels, SEO, automation), coordinated agents working from one brand memory.
This repo is the public site (Next.js 16.4 App Router, React 19, TypeScript, Tailwind CSS v4,
Lenis + GSAP ScrollTrigger, Motion; Lucide installed but unused). Accounts, the brand
workspace, agents, billing and the database are the next stage (`docs/saas-architecture.md`):
never fake them.

## Communication

- Explain things to the user in **Turkish**.
- Code, comments, commit messages, file names and UI copy stay in **English**.
- Whenever the user needs to run or update the site, give the commands as one copy-paste
  code block (`git pull origin <branch>`, `npm install` when needed, `npm run dev`), then the URL.

## Commands

```bash
npm run dev        # http://localhost:3000
npm run build
npm run lint
npm run typecheck
npm run test:e2e   # builds WITH test hooks (NEXT_PUBLIC_TEST_HOOKS=1), runs tests/e2e on :3100
npm run test:e2e:run  # the tests only, against a running build
npm run test:e2e:prod # normal build, then checks no test hooks reach visitors
npx playwright test --config playwright.unit.config.ts  # AI/agent unit tests
bash scripts/db/test-rls.sh  # schema + isolation suite on a throwaway local Postgres 16
```
(The e2e scripts set env vars bash-style; on Windows PowerShell set `$env:NEXT_PUBLIC_TEST_HOOKS="1"`
then run `npx next build` and `npx playwright test`.)

## Design workflow

Project skills live in `.claude/skills/` (provenance in `.claude/skills/README.md`).
Use them in this order, and only the ones the task needs:

1. **Art direction**: `frontend-design`. Write a compact plan (palette, type, layout, principles)
   and check it against the brief before coding.
2. **Design system and UX data**: `ui-ux-pro-max` for palettes, font pairings, UX rules and
   checklists. Treat its output as reference, not a decision: when it conflicts with the brief or
   the established identity, the brief wins. (Example: it suggests "Liquid Glass" for this project,
   which the brief rules out.)
3. **Plan UX and responsive layout** (mobile, tablet, desktop) before implementation.
4. **Choose the animation tool per interaction** (table below).
5. **Implement**, then check with `vercel-react-best-practices` (performance) and
   `web-design-guidelines` (accessibility, forms, motion, copy).
6. **Test in a browser**: Playwright with the preinstalled Chromium (`/opt/pw-browsers`) at
   1440×900 and 390×844, plus `reducedMotion: "reduce"`. Screenshot and look at the result.
7. **Critique and refine** spacing, type, transitions, responsiveness and interaction details,
   then re-test.

## Animation decisions

| Need | Tool |
| --- | --- |
| Hover/focus/colour changes, simple reveals, ambient loops | CSS transitions/keyframes (`app/globals.css`) |
| React state: enter/exit, steps, dialogs, list add/remove, layout, gestures | Motion (`motion-react` skill) |
| Multi-element timelines, pinned/scrubbed scroll storytelling, cinematic sequences | GSAP + ScrollTrigger via the scroll engine (`gsap-*` skills) |
| Real-time 3D that the user steers or inspects | React Three Fiber (`threejs-r3f` skill) |

Rules:
- One owner per element and property: never animate the same property of one element from two systems.
- One scroll owner per page section (CSS, Motion `useScroll` or ScrollTrigger, not several).
- three/R3F is **not installed**. Add it only when a concrete feature needs it, explain why, and
  keep it out of the initial bundle (dynamic import where possible).
- Scrolling is owned by the scroll engine (`lib/scroll/engine.ts`): one Lenis instance driven by
  `gsap.ticker` (`autoRaf: false`), ScrollTrigger updated from Lenis. Never create another Lenis
  instance or a separate requestAnimationFrame loop; add per-frame work with `gsap.ticker.add`.
- Scroll-linked scenes use `createScene` / `<ScrollScene>` (`lib/scroll/scene.ts`,
  `components/scroll/`): progress 0→1 follows the scroll (scrub), long scenes pin. Media hooks
  in through `SceneMedia.render(update)`. Update the DOM in scene callbacks, never React state.
- Every animation has a reduced-motion path. Animate `transform`/`opacity`.
- If Motion is used, wrap it in `LazyMotion features={domMax} strict` and use `m.*`, not `motion.*`.

## Current state

- The previous frontend was reset (October 2026). The old design (island visual identity, Fraunces/Manrope, intro film, questionnaire, sections)
  lives on the `backup/pre-frontend-reset` branch; don't reintroduce parts of it unless asked.
- `public/media/` still holds the previous site's media (hero art, intro videos); it is not
  used. Never delete the user's media without asking, and never reference asset paths that
  don't exist.
- `scripts/intro/` is the pipeline that built the old intro videos. Playwright's Chromium
  cannot play H.264, so browser tests exercise AV1 files.
- No backend exists yet (no API routes, database, auth or env vars). Never fake them.
- **The home page opens** (owner's brief, December 2026) with the loading screen (`LoadingScreen.tsx`), then
  `HomeOpening` (`components/site/HomeOpening.tsx`, media in `lib/site/opening.ts`): the logo over the clouds
  (the first frame of the owner's video, `design/opening/clouds-to-building-source.mp4`) and "Get started"
  (`copy.getStarted`). Pressed, the mark flies to the header and the camera dives through the clouds onto the
  building and on into the start video as one shot, no cut and no dissolve (owner's brief): 1.4 s, from rest,
  speeding up to the start video's own pace (optical flow); over its last 0.3 s the page slows it (to 0.5×) onto
  the building, pauses 0.35 s, and the start video goes on at full speed (`openingMedia`, owner's brief), optical-flow in-betweens into its first frame, which
  is the clip's last (`scripts/opening/descent.py`; frames upscaled to 4K with Real-ESRGAN, `upscale.py`; built by
  `build-clouds.sh`, which needs the `create-video-2` release video for that frame; 2160p for large or
  high-density screens, easing to 1080p sharpness at the join, 1080p, 720p on phones). StartHero's video
  (`data-start-video`) is held at frame 0 and plays as the clip ends (measured: the browser's start-up time is
  the time its clock runs on, so the pace holds); the start screen's words fade in after it and it stays inert
  until then. Every load of `/` starts with it; a hash skips it. e2e `openHome` presses start (`passOpening`)
  unless `{ opening: true }`. The source is 1280×720, 24 fps; a sharper export would still improve it.
- **The home page now starts on `StartHero`** (owner's brief, December 2026, `components/site/StartHero.tsx`):
  the yacht video (`dreamVideo` in `lib/site/create.ts`, 1080p/720p 60 fps, AV1 + H.264) loops silently
  behind, the current step's question stands large over it and its answers sit in the glass box below
  (CreateFlow's exported steps, their own titles left out through `TitleOutside`; brand, need, website
  kind + style with SandySites, the brief, the summary; answers are the start flow's draft). Nothing
  follows it: the home page is the start screen alone (owner's brief, December 2026); the old sections'
  components stay in `components/home/`. Contact is its own page (`/contact`), the ready-made bots too
  (`/bots`, `components/bots-page/BotsPage.tsx`, copy `lib/site/botsPage.ts`; it opens on the valley
  painting, `ValleyOpening` in `WhatWeDo.tsx`, the village rising a little with the scroll; its header is the
  mark alone, centred, on a see-through bar over the picture, `PageHeader logoOnly`; the painting's foot
  falls softly into black (`ValleyOpening fadeTo`, a long gradient, no cut; the painted-earth version was
  tried and dropped by the owner), below it the bots' story on black (`components/bots-page/BotStory.tsx`, words in
  `lib/site/botStories.ts`): an opening sentence lit word by word on a pinned stage, then a scene per bot (an
  emotional headline over the plain facts, beside a small picture of its input turning into its output),
  and a closing line ("Choose the team that works while you sleep.", no note under it) over the packages (`BotPackages.tsx`, `lib/site/botPackages.ts`: sets by
  the work they take off, "Money matters", "Customers & team", "Sales & growth", "Brand & marketing" ("All eight" removed by the owner), each led by a
  feeling; the set holding the work picked on the start screen stands out; "Build your own set" (`BotBuilder.tsx`, a card standing beside
  the sets, standing out when their picks spread over several sets: every bot as a toggle row, their picks already in, a count, "Start with my set"); the cards come in one
  after another when the row is reached (`data-in`, CSS `pack-in`); a wide card for a bot built for them,
  priced separately ("Tell us the work" opens /contact with `?topic=flow&about=` written into the form, or shown under
  the not-connected notice); prices "announced at launch"; "Let's start with this set" opens the set's setup
  (`/bots/setup`, see "Business bots on the platform" below)); every scene is driven by one `--p` (0→1) written by a scrubbed scroll scene (a bot's scene follows its
  picture: from its top at 95% of the screen to its middle at 30%, so it plays in full view) and
  read in CSS (`ramp`), finished at once with reduced motion; the footer black; a first version, to be
  designed next), and picking automation alone ends the start screen there instead of the brand reveal. The
  menu: Home, Build your brand, Business bots, Contact; `homeHref` sends removed sections to `/`. The journey film, its IntroGate, the question
  stops, the progress line, CreateFlow's night-to-morning overlay and the Story
  Studio bridge are **off the page**; their code and all media stay in the repo for later use (the
  state before the change is the commit before "Home: start on the looping video"). `introStore`
  starts at "done"; the menu's Home and Build Your Brand go to `#start` (`lib/site/sections.ts`).
  "I need a name" (NameStep, /api/name-ideas) was removed by the owner (December 2026): the brand
  step asks for a name; `brand.needsName` stays in the draft type (the account import reads it), always false.
  "Other" in their own words (owner's brief, December 2026; one field, `OwnWords.tsx`): the wishes
  (`otherOn`/`other` in the hooks answers), who it is for (`audienceOther`), the feel (`feel` "other",
  `feelOther`), the website's kind and look (`siteOwn`/`siteOther`, `styleOwn`/`styleOther`, then `site`/
  `style` null; the preview uses the closest template and says so). Every one of them reaches the reveal's
  lines and the brand book.
  The loading screen's mark grows into the opening's mark over the clouds (`fly` in LoadingScreen,
  `[data-opening-mark]`, `markLanded` in `lib/site/opening.ts`); then "Sandy Labs" is written in under it
  and "Get started" comes up.
  Before the form, one screen: "What matters for your brand?" (owner's brief: speak to the visitor's
  hopes; `lib/site/hooks.ts`, `WishesScreen` in `components/site/StartHooks.tsx`): three wish cards (lower
  costs + visibility, rising sales, "my work goes on even while I sleep"), each with its small Motion-drawn picture
  (drawn again when the opening leaves #start and on each hover),
  picked one, several, all or none (role="checkbox"), then "Continue". No "no" to press and no forced
  "yes" (chosen by the owner after research on confirmshaming); no promised numbers; the picked wishes
  come back as lines of their brand; answers in localStorage "sandy-start-hooks".
  Once named, the questions call the brand by its name. The end is no summary but `BrandReveal`
  (components/site/BrandReveal.tsx, copy and templates in `lib/site/preview.ts`), about a minute long
  (owner's brief): over the video alone, centred, a percentage filling while their own answers pass as
  lines ("Almost ready" near the end; no skip, by the owner's choice; tests finish it with the test hook
  `window.__reveal.finish()`); nothing behind until 88%, then the
  brand's website comes in out of a blur (`SitePreview.tsx`: one template per kind of site, dressed in
  the chosen style, the industry's words, their name and first sentence; no photos, no prices); with no
  website asked for, a brand board (mark, name, colours, type). Then it stands alone, scrollable, with
  only "Edit answers" under it (owner's brief: nothing else on screen); a click on it (or its "Full screen" button) opens it over the whole screen, closed with X or Escape. e2e `openHome` goes past the wishes unless `{ hooks: true }`.
  Identity (owner's brief, December 2026; `lib/site/identity.ts`, cards in `components/site/IdentitySteps.tsx`, each icon with its own small CSS motion on arrival, hover and while chosen, `.pick-ico` / `data-ico` in globals.css):
  a brand is asked who it is for (`audience`, any; "Other" opens a field for their own words, `audienceOther`, read through `audienceLabels`) and how it should feel (`feel`, one; it sets the brand
  book's look when no website style was chosen); automation is asked which work takes their
  time (`tasks`, each a bot); automation alone goes straight to /bots, those bots first with "You picked this"
  (`startSteps(needs)`). The reveal's frame holds the brand book (`BrandBook.tsx`: logo
  draft, colours, type, story, vision, positioning, who it speaks to, its feel, the website on its
  template, and the package from their answers, no prices). The story/vision/positioning/tagline come from
  `POST /api/brand-story` (Haiku 5.5, structured output, the owner's own words as the spine, no invented
  facts; limits per IP and per day); without an AI key it answers `not_configured` and the book shows their
  own words and says so.
  The need step is `NeedsStep` (IdentitySteps.tsx, `lib/site/goals.ts`, owner's brief December 2026):
  several picks at once (logo & identity, website, social content, ads & being found, automation & bots,
  Other in own words), `draft.needs`; `choiceFor` keeps a plan for the account import, `startSteps(needs)`
  sets the steps (website → its kind and look, automation → `tasks`; automation alone ends on /bots).
  `packageFor` lists every pick one by one in the brand book (`data-package-item`), then the suggestions
  their wishes point to; nothing picked is dropped. The work step has "Other work" (`tasksOther`): a bot built for it, "priced separately" in the package.
  Automation is offered as "Work that runs while I sleep"; when
  the package holds bots, "Watch your bots at work" under it opens /bots (their picks first). Older drafts' single `needGoal` is read into `needs`. Every visit starts again from the wishes screen; earlier answers come
  back filled in (no resuming mid-way).
  The bullets below describe that kept code, not the live page.
- The homepage is the journey film (`components/journey/`, `lib/journey/`): a WebCodecs
  frame player driven by a pinned `ScrollScene`. Tune it in `lib/journey/config.ts`; rebuild the
  media with `scripts/journey/build-journey.sh` (source video: GitHub release `journey-60fps`,
  4K 60 fps; the 30 fps original is release `sandy`). A 720p 30 fps fill-in plays at once, the sharp size
  takes over as it loads; there is no blocking preload.
  The story over the film (scenes of EN/TR phrases, frame timing, desktop/phone placement)
  lives in `lib/journey/story.ts`, rendered by `CinematicTextOverlay`, on a timeline following
  the film (`storyTimeline.ts`): the final approved story 01–14 (01 is the start button's line; no
  line while the camera tilts to the sky); its closing CTAs: Build Your Brand (Create my website) and
  Explore Our Services (#ecosystem). Scroll pace is set per stretch (`pace` in config, `pace.ts`).
  The snowboard jump has its own beat (`jumpBeat.ts`: from the approach the film plays itself,
  holds with the board side-on as the phrase cuts in either side of the rider, his cut-out in front
  of it (`rider.ts`), runs through the landing until the rider leaves the frame, scroll handed back).
  Ordinary phrases share one fixed place (`storyPlace` in `story.ts`). A wall of cloud rises over the
  film's two hard cuts (`veils.ts`, cumulus banks and their inside from `cloud_wall.py` via
  `build-journey.sh`); cloud A (880–1072) covers both cuts and opens on the open sea, its line (04)
  still in the middle, shown only where the cloud is behind it; cloud B (2166–2458) carries line 06
  the same way and opens at frame 2458, line 07 comes with the snowboarder. Lines are paced
  for reading (in ~0.6 s, 2.2–3.4 s, out ~0.5 s at a calm scroll; README "Reading rhythm"); the closing line and its CTA stand on the left. The closing CTA (and the menu's, and any
  `/#create` link) opens the brand start flow (`components/site/CreateFlow.tsx`, steps and copy in
  `lib/site/start.ts` and `lib/site/create.ts`): the night plays back to morning and the steps open
  (1. brand name or "I need a name" + industry, 2. a bundle or one service from
  `lib/ecosystem/plans.ts`, 3–4. website kind and design style only when SandySites is included,
  then the brief in a wide writing field over a silent video, `public/media/create`, release
  `create-video-2`, and a summary). Nothing is sent (no backend): the answers are saved on the
  device (`localStorage` "sandy-start-draft", versioned) and the summary says so. `/studio` is the Story Studio (layout editor, not linked):
  its saved `lib/journey/story-layout.json` is applied over `story.ts` (`storyStore.ts`);
  when the user sends one, commit it as that file.
  A white loading screen (`LoadingScreen.tsx`, the mark's lines running) comes first.
  The opening (`components/site/IntroGate.tsx`: logo + start button over drifting clouds (`IntroClouds.tsx`, they go down with the camera on start), scroll held until
  start, scroll before it does nothing; the film runs quickly to the first phrase, then a "Scroll"
  hint shows) hands over to the header (`SiteHeader.tsx`: "Contact us" top left (to #contact), mark top
  centre, menu with Home, the sections, Build Your Brand, the four services and EN/TR) and the
  progress line that replaces the scrollbar (`ScrollProgress.tsx`). Logo paths: `lib/brand/logo.ts` (traced from
  `design/brand/sandy-labs-logo.jpg`).
  Shooting stars cross the night at the end now and then (`components/journey/ShootingStars.tsx`).
- After the journey (Phase 1, ecosystem foundation; README "After the journey"): the introduction
  (opening on the user's valley painting, the village rising as its own layer: `WhatWeDo.tsx`,
  layers via `scripts/what-we-do/build-layers.py`), Our Ecosystem, Sandy Platform (vision, in
  development), About, Contact, footer (`components/home/`, copy in `lib/site/home.ts`). Four
  service pages `/sites` `/reach` `/presence` `/flow` from one layout (`app/[service]`,
  `components/ecosystem/ServicePage.tsx`); every service comes from `lib/ecosystem/services.ts`.
  `/flow` also lists the ready-made business bots (`lib/ecosystem/bots.ts`, `BusinessBots.tsx`); the
  bots themselves run on a separate bot server (not in this repo, never commit their code here).
  Links go through `SmartLink` (`/#section` loads home there, `/#create` opens Create my website).
  The progress line follows the journey only. Accounts, workspaces, Sandy Dashboard: later phases,
  not built (`plannedRoutes` in `lib/site/nav.ts`).
  Home: introduction (valley), ecosystem, how it works, plans (`HomePlans.tsx`: bundles from
  `plans.ts`, prices `null` → "Pricing announced at launch", never invented), Sandy Platform
  (brand memory + one team, in development), about, contact. Service pages show what the service
  covers and how to subscribe (alone, or in which bundles).
  `JourneyDebug` is a tuning panel shown with `?debug` (also the test hooks `__journey`, `__jump`,
  `__pace.scrollFor/goTo`), but only in development or a build made with NEXT_PUBLIC_TEST_HOOKS=1;
  `next.config.ts` always inlines that variable, so a normal production build drops it entirely.
- Start questions inside the journey (owner's brief, December 2026; `lib/journey/questions.ts`): the
  opening's start button starts the journey with its questions (no "just watch" option, by the
  owner's choice). The film holds at four stops where no line is on
  screen (`questionStops`: brand + industry at 610, need at 3290, website kind + style at 4400 only
  with SandySites, and at 4975 after the closing line the start flow opens on its writing field and
  summary, `openCreate("brief")`). `lib/journey/questionStops.ts` (a part of the film scene, after the
  jump's beat) holds the scroll on reaching a stop going forward from just before it (a jump across it
  asks nothing; every journey asks again, earlier answers filled in); `components/site/JourneyQuestions.tsx`
  shows the step (CreateFlow's own exported steps) in a card over the film, answered or skipped
  ("Skip for now", Escape). Answers are the start flow's draft. Opened mid-film: nothing is asked.
- Business bots on the platform (approved plan: `docs/business-bots-platform.md`): each bot is set up
  by the customer in a one-question-per-screen flow (`components/bots/SetupFlow.tsx`, inputs in
  `SetupFields.tsx`); questions are data in `lib/bots/setup/<bot>.ts` (shared opening in `shared.ts`),
  and each bot's `toSettings` turns the answers into the bot engine's settings (its former YAML
  shape; keys follow the doc's draft, to be checked against the engine). All twelve bots are written (thirteen with the order bot) (the four brand bots, website, emails, content, creatives: doc "The brand bots", migration `0008_brand_bots.sql`; their desk has a brief box sent as a .txt, and drafts may carry a `file` to download, the website's `index.html` with a sandboxed preview)
  (helpers in `read.ts`). A set is one flow (`combine.ts`: the business asked once, then each bot's own
  questions under its name, ids `<bot>.<id>`; `split`/`join`). Customers reach it from /bots: every package's
  start and "Start with my set" open `/bots/setup?bots=…` (`components/bots/BotSetupPage.tsx`, noindex; earlier
  answers come back; in the start screen's look, `SetupFlow dream`: the yacht video behind, glass box, answer
  cards coming in one after another, a chosen tick popping, `.setup-dream` overrides in globals.css). What the start
  screen already told us (`fromStart`: brand name, industry) is greeted on the first screen ("Let's set up X's bots.",
  "we already know…") and skipped (`known`), the business questions sit under the name. No review screen in the set flow (owner's brief; `SetupFlow review={false}`): the last answer saves it. Typed answers are checked (`lib/bots/setup/validate.ts`, `check` on text/list questions: phone, e-mail, url, tax no, IBAN with mod-97, NACE, place, prefix; prices in price lists): letters are dropped from number fields as typed, a wrong answer keeps its question with a message under it (`data-setup-error`); a text answer with no check still needs 2+ letters/digits, the address a full one. Continue needs an answer: an optional question left empty is passed only with its Skip (its own words, `skip`: "I only work online", "I don't have one"). The start screen too (`lib/text/wordy.ts`): brand name 2+ letters, "Other" fields 3+, the brief 10+ (`data-brief-short` hint), audience/feel/work need a pick. The end (`lib/bots/setup/handoff.ts`): each bot's
  answers saved on the device under its own key (`lib/bots/setup/store.ts`, for the account import), the
  honest "not connected yet" note, and "Send to Sandy Labs" (/contact with a short note); with accounts connected,
  `SaveBots` instead (sign in, pick the brand or a new one, `POST /api/workspaces/{id}/bots`: `lib/bots/setup/check.ts`
  re-checks on the server, `save_bot_install` in `db/migrations/0004_business_bots.sql`, `lib/data/bots.ts`). The
  workspace's Bots tab (`/workspace/{id}/bots`, `components/bots/WorkspaceBots.tsx`): each bot's four steps as they
  stand (setup → ready → testing → live/paused; only the bot engine's answer, `confirm_bot_engine`, moves a bot past
  ready), Edit setup (`/bots/setup?bots=x&to={id}` with the saved answers), more bots, device setups offered. The bot
  engine (`lib/bots/engine.ts`, `BOT_ENGINE_URL` + `BOT_ENGINE_SECRET`, signed 60 s tokens `engineToken.ts`) is not
  connected: every complete setup waits as `ready` and the page says so. The engine itself lives in the separate private repo
  `chanaxint/sandy-labs-engine` (never in this repo). Each card's Put it to work / Pause / Resume calls the engine
  (`/api/workspaces/{id}/bots/{bot}/state`, `lib/data/botRunning.ts`, acts "test"/"pause"); bots whose plan ended are
  paused there (`pauseWithoutAccess`: Bots tab, iyzico notification, daily sweep `/api/bots/engine/sweep` with `CRON_SECRET`, `vercel.json`); the same sweep sends the trial-ending e-mail
  once per trial, about a day before (`lib/data/trialReminders.ts`, words `lib/billing/trialEmail.ts`, claimed first with
  `claim_trial_reminder`, `db/migrations/0007_trial_reminder.sql`, Resend; needs `RESEND_API_KEY` + `EMAIL_FROM`). The assistant's
  inbox (`AssistantInbox.tsx` on `/workspace/{id}/bots/assistant#inbox`, `lib/bots/inbox.ts`, `lib/data/botInbox.ts`, act "inbox")
  reads the chat's requests and handovers from the engine and marks them done. Customer path: the doc's "How a customer gets
  a bot". The invoices desk (owner's choice: invoices are uploaded on the site; doc "The invoices desk"):
  `/workspace/{id}/bots/invoices` (`components/bots/InvoiceDesk.tsx`, copy `lib/bots/invoices/copy.ts`): drop/choose/photo,
  PDF/photo/e-Fatura XML up to 8 MB checked by type, extension and first bytes, stored under `<ws>/bots/invoices/`,
  duplicates caught by SHA-256 (`add_bot_document`, `db/migrations/0005_bot_documents.sql`, `lib/data/botDocuments.ts`),
  real statuses only, read results validated (`lib/bots/invoices/result.ts`), CSV for Turkish Excel; the engine gets each
  file by a signed link and answers at `POST /api/bots/engine/results` (its own signed token, act "result").
  SQL tests: `scripts/db/bots-test.sql` (run by test-rls.sh); unit `tests/unit/invoices.spec.ts`. The order suggestion bot (beta, the
  13th, in "Money matters"; doc "The order suggestion bot"): `/workspace/{id}/bots/orders` (`OrderDesk.tsx`, `OrderResult.tsx`,
  `lib/bots/orders/`): four Excel/CSV files read in the browser, columns matched, personal columns never sent, sales summed per
  product and month here and sent as one JSON; the engine's arithmetic shown step by step, Excel download; migration
  `0010_order_bot.sql`, unit `tests/unit/orders.spec.ts`, e2e `tests/e2e/orders.spec.ts`, preview `/studio/orders`. The other bots'
  connect pages (doc "The other bots' connect pages"): `/workspace/{id}/bots/{bot}`, opened from each card on the Bots
  tab; the file bots (collections, reports, products, knowledge, quotes, grants) upload on the same table and calls
  (`FileDesk.tsx`, shared parts `DocumentParts.tsx`, kinds per bot `lib/bots/documents/files.ts`, results
  `lib/bots/documents/result.ts`, words `lib/bots/documents/copy.ts`); the customer assistant shows its website code
  and chat link only once the engine serves them (`AssistantConnect.tsx`, `getChannels`, act "channels"). What a file bot made from a file
  (`output`: figures, table, drafts, notes; `botOutputSchema` in `lib/bots/documents/result.ts`, fixtures dumped by the
  engine's tests in `tests/unit/fixtures/engine-results.json`) is shown under it (`BotOutput.tsx`: CSV, copy, WhatsApp/e-mail
  links). The knowledge desk asks its documents once the bot runs (`KnowledgeAsk.tsx`, `/api/workspaces/{id}/bots/knowledge/ask`,
  act "ask"); deleting a document there asks the engine to forget it first (act "forget").
  The person's data (KVKK; `/account`, `lib/data/account.ts`): "Download my data" (`GET /api/account/export`, one JSON of
  everything their RLS client reads) and "Delete my account" (`POST /api/account/delete`: their e-mail typed again, a
  sign-in in the last 15 minutes from the `amr` claim, `lib/account/recent.ts`; brands they alone own are deleted after
  their iyzico subscription is cancelled, the engine forgets each install (act "remove") and their stored files go; any
  failed step stops it before the account goes; brands with another owner are only left). Single-bot preview at `/studio/bots/<bot>` (Studio lock).
  Bot subscriptions with iyzico (built, not connected; `docs/billing-iyzico.md`): the Bots tab's plan (`BotPlan.tsx`):
  the packages (`lib/billing/catalog.ts`: proposed prices listed in euro, €29 / €19 / €24, charged in lira at `eurTry` (1,610 / 1,050 / 1,330 TL; "Brand & marketing" €39 / 2,160 TL proposed; iyzico EUR plans take only foreign cards, Decision 32) and monthly limits, `docs/bot-pricing.md`, shown once payments open; documents counted by the site, assistant replies and a spend stop by the engine from the `limits` sent with settings and each start, `lib/billing/limits.ts`), a 7-day free trial without a card
  (once per person and brand), "Subscribe" only with a price + iyzico keys + its pricing plan (`IYZICO_PRICING_PLANS`,
  made by `scripts/billing/iyzico-plans.mjs`); the subscribe page (`/workspace/{id}/bots/subscribe`, `Subscribe.tsx`):
  billing details (never stored) then iyzico's own form (CSP opened for `*.iyzipay.com` on that page only). iyzico's
  answers are always read back from its API (`lib/billing/iyzico.ts`, IYZWSv2 in `iyzicoAuth.ts`): the callback
  (`/api/billing/iyzico/callback`), the webhook (body only a hint) and a re-check after an hour. Owners change the card on
  `/workspace/{id}/bots/card` (`CardUpdate.tsx`, iyzico's card-update form, read back at `/api/billing/iyzico/card`);
  the plan's "Payment history" reads the orders from iyzico when opened (`lib/billing/charges.ts`), nothing stored. Migration
  `0006_billing.sql` (tests `scripts/db/billing-test.sql`); access in `lib/billing/status.ts` (trial or paid only) gates
  what is sent to the bot engine (`botsAllowed`); unit `tests/unit/billing.spec.ts`.
  Unit tests: `tests/unit/bot-setup.spec.ts`; e2e walks a set's setup.
- The daily call list (internal, owner's brief December 2026; `docs/call-list.md`): not a bot. The engine's
  night search (Google Places, place IDs only) fills `call_leads`; weekdays the day's 35 IDs are picked; `/internal/calls`
  (`components/internal/CallList.tsx`, phone-first) asks the engine (`lib/internal/calls/engine.ts`, act "calls") for
  each place's details live and keeps them only in the page (Google forbids storing or pre-fetching them); outcomes
  through `record_call` ("don't call again" is for good), discovery notes, `/internal/calls/summary` (weekly log,
  CSV). Migration `0009_call_list.sql` (RLS: `internal_staff` only, added by hand), tests `scripts/db/calls-test.sql`,
  unit `tests/unit/calls.spec.ts`, preview `/studio/calls`. Place Details stop at `ENGINE_CALLS_DETAILS_CAP` a month.
  The team (owner's brief December 2026; doc "The team", migration `0011_call_team.sql`): `internal_staff` has a role
  (manager, caller, closer), a name and active; the manager adds people by their sign-up e-mail on `/internal/team`
  (`TeamManager.tsx`, `/api/internal/team`); each caller gets their own 35 a day plus their call-backs (engine rev 2:
  token `install` = user id); "interested" hands a place to a closer with a note; the closer queue
  (`/internal/calls/queue`, `CloserQueue.tsx`, details on request via `/api/internal/calls/places`), a place's history
  (`/internal/calls/place/<id>`), each person's numbers (`TeamNumbers.tsx`, `lib/internal/calls/team.ts`); RLS by role
  (`can_see_call_place`), `record_call` checks the role; minutes talked on every answered call (`0012_call_duration.sql`,
  suggested from the time since "Call" was pressed). Every call-team page sits in `InternalShell`: the team's
  leaderboard on the left (most calls first, today/this week, `call_leaderboard` in `0013_call_board.sql`,
  `/api/internal/calls/board`, `lib/internal/calls/board.ts`; one line that opens on phones) and "Your day" (`MyDay`)
  over the list and the queue. Sign-in: password or a code by e-mail (`codeSignInAction`, existing accounts only).
  Bots paid by hand (owner's choice until iyzico; `0014_manual_access.sql`, docs/billing-iyzico.md "Paid by hand"): the
  manager's `/internal/customers` (`CustomerAccess.tsx`, `lib/internal/customers.ts`) lists every brand and opens its bots
  until a day (provider `manual`, ended by `standing` once the day passes; `bots-custom` limits = `customLimits`); saving
  pauses bots left out and sends the new limits to the engine (`pushLimits`, also in the sweep). The sweep runs hourly;
  it also e-mails once (`0015_bot_notices.sql`, `lib/data/notices.ts`): 80% of the month used (engine act "usage",
  `getUsage`) and paid time ending in 3 days, to the owners and `CONTACT_TO_EMAIL`. Out of its month, the assistant takes
  the visitor's name and number into the inbox instead of answering. Hosting (owner's choice): Cloudflare DNS + one Hetzner server for the site and the engine (Docker, the engine repo's
  `server/setup.sh`: stage 1 showcase without Supabase, stage 2 full; the sweep by cron); docs/saas-architecture.md. Preview `/studio/calls?view=queue|summary|team`.
- Film media loading: each size downloads only a window around the position (`readAheadSeconds`
  45, phones 20, `readBehindSeconds` 8 in `lib/journey/config.ts`), so the first 8 s on a phone
  cost ~12 MB instead of ~29 MB; the rest follows the scroll.
- Security: headers and CSP in `next.config.ts` (all same-origin; inline allowed for Next's
  static pages; dev adds eval/websocket). Check the CSP when adding any external service.
  `proxy.ts`: `/studio` is open in development, 404 in production unless `STUDIO_PASSWORD` is set
  on the server (then HTTP Basic auth).
- Tests: Playwright (`playwright.config.ts`, `tests/e2e`): headers, the Studio lock, the start screen
  (looping video, first question), home sections, service pages, the start flow, accounts, SEO; desktop
  and phone projects (the journey's own tests went with it off the page). Run them before every push.
- Phase 02 (SaaS MVP, built, not yet connected): Supabase auth (`app/(account)/auth/*`, callback with
  same-site `next` only, `lib/account/next.ts`), `/dashboard`, `/workspace/[id]` (overview, assistant,
  memory, tasks, files, plan), API routes under `app/api/`. Data access in `lib/data/` (server only):
  reads through the user's RLS client; the secret-key admin client (`lib/supabase/admin.ts`) only after
  `memberContext` confirmed membership, every query filtered by `workspace_id`. Schema and policies:
  `db/migrations/0001_foundation.sql`, `0002_storage.sql`; table contract `lib/db/types.ts` (keep in
  step); isolation tests on a throwaway local Postgres: `bash scripts/db/test-rls.sh`.
  AI: `lib/ai/` provider layer (Claude default `claude-opus-5-5`, OpenAI optional; `SANDY_AI_PROVIDER`),
  `lib/agents/` (router = central Sandy assistant, four specialists, proposals wait for the customer's
  approval before they become brand memory; limits per workspace), contract `lib/agents/contracts.ts`,
  unit tests `npx playwright test --config playwright.unit.config.ts`. Env vars: `.env.example`.
  Without Supabase/AI keys every account feature shows an honest "not connected yet" state.
- Launch integration / Phase 03 (built, external services not connected):
  migration `0003_launch_integration.sql`: atomic idempotent onboarding import (`import_start_draft`),
  spend reservations (`reserve_usage`/`settle_usage`/`release_usage`, row-locked, so concurrent calls
  can't overshoot), `hit_rate_limit`, `fail_stale_tasks`, `contact_messages`. Assistant: conversation
  history (~6k tokens, fenced as data) + brand memory with prompt caching; every model call reserves
  its worst-case cost first; models without a verified price (pricing.ts) are blocked unless the owner
  sets SANDY_AI_PRICE_*; agents never execute external or irreversible actions (`lib/agents/policy.ts`:
  they are listed for the customer to carry out); per-call timeouts, SDK retries for retryable errors,
  `retryTask` (max 2). Paid access: pending subscriptions get services only while
  SANDY_PENDING_ACCESS="preview" (default), within the workspace limits; no checkout exists.
  Rate limits on auth actions and API routes (`lib/account/guard.ts`, table in its header), errors
  never leak internals. Workspace: per-service team pages, approvals, deliverables, plan/subscription
  status. Site: SEO (`lib/site/seo.ts`, sitemap, robots, canonical, OG, JSON-LD with only real facts;
  no hreflang because both languages share one URL), legal pages (`app/legal/[doc]`, show "being
  prepared" until `lib/site/company.ts` facts and lawyer-reviewed text in `lib/site/legal.ts` exist;
  never invent them), contact form (`app/actions/contact.ts`: stores via Supabase and/or e-mails via
  Resend; says honestly when neither is configured). Supabase setup steps: `docs/supabase-setup.md`.
- Unused media from the previous site: `public/media/intro` (~129 MB) and `public/media/hero`
  (~0.7 MB); only `scripts/intro/` refers to them. Don't delete without the owner's approval.

## Code conventions

- Data and copy for repeatable sections live in `lib/`.
- Keep components small and typed; use Tailwind.
