/**
 * The journey's question stops (lib/journey/questions.ts), driven by the film scene's
 * updates like the jump's beat: reaching a stop going forward holds the scroll on its
 * frame and opens its question (components/site/JourneyQuestions.tsx); answering or
 * skipping hands the scroll back. A stop already answered in the saved draft, or one that
 * doesn't apply (the website questions without SandySites), is passed silently. The last
 * stop opens the start flow's writing field and summary (CreateFlow), which holds and
 * releases the scroll itself.
 */
import { holdScroll, introStore, releaseScroll } from "@/lib/site/intro";
import { openCreate } from "@/lib/site/create";
import { chosenServices, loadDraft } from "@/lib/site/start";
import type { SceneMedia, SceneUpdate } from "@/lib/scroll/scene";
import { goToFrame } from "./navigate";
import { frameAt } from "./pace";
import { questionStops, questionStore, stopReach, type StopId } from "./questions";
import { storyStore } from "./storyStore";

/** Whether a stop still has something to ask, from the answers saved on this device. */
function asks(id: StopId): boolean {
  const d = loadDraft();
  switch (id) {
    case "brand":
      return !(d.brand.needsName || d.brand.name.trim()) || !d.sector;
    case "need":
      return !d.choice;
    case "site":
      return chosenServices(d.choice).includes("sites") && (!d.site || !d.style);
    case "brief":
      return true;
  }
}

export function createQuestionStops(): SceneMedia {
  let last = -1;
  let holding: StopId | null = null;

  // Answered or skipped: the film goes on.
  const unsubscribe = questionStore.subscribe(() => {
    const { open } = questionStore.get();
    if (holding && open !== holding) {
      holding = null;
      releaseScroll();
    }
  });

  return {
    render(update: SceneUpdate) {
      const frame = frameAt(update.progress);
      const html = document.documentElement;
      const { mode, open, done } = questionStore.get();
      const quiet =
        mode !== "ask" ||
        open !== null ||
        introStore.get() !== "done" ||
        storyStore.get().studio.mode === "edit" ||
        html.classList.contains("create-mode");
      if (quiet) {
        last = frame;
        return;
      }
      if (update.direction > 0 && last >= 0) {
        for (const stop of questionStops) {
          if (done.includes(stop.id) || last >= stop.frame || frame < stop.frame) continue;
          // Jumped across it (the menu, a long fling): nothing is asked.
          if (frame - stop.frame > stopReach) continue;
          if (!asks(stop.id)) {
            questionStore.close(stop.id);
            continue;
          }
          last = stop.frame;
          if (stop.id === "brief") {
            questionStore.close(stop.id);
            openCreate("brief");
            return;
          }
          holding = stop.id;
          holdScroll();
          // Back onto the stop's own frame if the scroll ran a little past it.
          goToFrame(stop.frame, frame - stop.frame > 6 ? 0.45 : undefined);
          questionStore.open(stop.id);
          return;
        }
      }
      last = frame;
    },
    dispose() {
      unsubscribe();
      if (holding) releaseScroll();
    },
  };
}
