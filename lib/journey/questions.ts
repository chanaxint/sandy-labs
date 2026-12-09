/**
 * The start questions asked inside the journey (owner's brief, December 2026): after the
 * opening, the questions of "Let's build your brand" come one by one between the story's
 * lines, at quiet moments of the film. At each stop the film holds (the scroll is held)
 * until the visitor answers or skips; then the story goes on. The last stop, with the
 * closing line, opens the writing field ("Tell us about your brand") and the summary of
 * the full flow (components/site/CreateFlow.tsx).
 *
 * The opening's start button (components/site/IntroGate.tsx) starts the journey with its
 * questions; opened mid-film (a reload, a link) nothing is asked. Every journey asks them
 * again, answers from an earlier visit filled in. Answers are the start flow's own draft
 * on this device (lib/site/start.ts).
 */

/** "ask": the journey with its questions (from the start button); "watch": the film only; null: not started from the opening (no questions). */
export type JourneyMode = "ask" | "watch" | null;

/** The question stops, in film order. Frames sit where no line is on screen. */
export const questionStops = [
  // The runway, after "every journey begins with a small idea" (gone 584), before take-off.
  { id: "brand", frame: 610 },
  // The long snowfield after the jump ("You want to feel it", landing done at 3224).
  { id: "need", frame: 3290 },
  // Dusk over the city, after "We help them grow" (gone 4344): only with SandySites.
  { id: "site", frame: 4400 },
  // The closing line ("Now it's time to tell yours", shown 4930) has been read.
  { id: "brief", frame: 4975 },
] as const;

export type StopId = (typeof questionStops)[number]["id"];

/**
 * A stop asks only when the scroll reaches it from just before, going forward: a jump
 * across it (the menu, a long fling) lands more than this many frames past it and asks
 * nothing.
 */
export const stopReach = 220;

type State = { mode: JourneyMode; open: StopId | null; done: StopId[] };
let state: State = { mode: null, open: null, done: [] };
const listeners = new Set<() => void>();
const emit = (next: State) => {
  state = next;
  for (const l of listeners) l();
};

export const questionStore = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
  setMode(mode: JourneyMode) {
    if (state.mode !== mode) emit({ ...state, mode, open: mode === "ask" ? state.open : null });
  },
  open(id: StopId) {
    emit({ ...state, open: id });
  },
  /** Answered or skipped: the stop is passed for this visit, the film goes on. */
  close(id: StopId) {
    emit({ ...state, open: state.open === id ? null : state.open, done: state.done.includes(id) ? state.done : [...state.done, id] });
  },
};

/** For tests and the debug panel. */
export const questionStatus = { get: () => state };
