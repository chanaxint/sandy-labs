"use client";

import { ScrollScene } from "@/components/scroll/ScrollScene";
import { journeyConfig } from "@/lib/journey/config";
import { createFilm } from "@/lib/journey/film";
import { filmLength } from "@/lib/journey/pace";
import { createJumpBeat } from "@/lib/journey/jumpBeat";
import { createQuestionStops } from "@/lib/journey/questionStops";
import { createRider } from "@/lib/journey/rider";
import { createStory } from "@/lib/journey/storyTimeline";
import { createVeils, veils, wallImages } from "@/lib/journey/veils";
import type { SceneMedia } from "@/lib/scroll/scene";
import { StoryOverlays } from "./CinematicTextOverlay";
import { ShootingStars } from "./ShootingStars";

const { media, scrub } = journeyConfig;
/** Scene length in viewport heights, from the film's duration and the scroll pace. */
const length = filmLength;

/** The film, the cloud over two of its cuts, the story on it, the rider in front of the jump's phrase, the jump's beat and the question stops. */
function journeyMedia(stage: HTMLElement): SceneMedia {
  // The jump's beat and the question stops go last: they may set the scroll back (onto the
  // take-off frame, onto a stop), which runs every part again with that position before
  // anything draws.
  const parts = [createFilm(stage), createVeils(stage), createStory(stage), createRider(stage), createJumpBeat(stage, "journey"), createQuestionStops()];
  return {
    render: (u) => parts.forEach((p) => p.render(u)),
    dispose: () => parts.forEach((p) => p.dispose?.()),
  };
}

/**
 * Sandy Labs — The Journey: a full-screen film the visitor moves through by scrolling.
 * The stage stays pinned while the film plays; it can be scrolled at once (a light
 * size plays first, the sharp one takes over as it loads), and the poster shows
 * until the first frame is drawn.
 */
export function JourneyFilm() {
  return (
    <ScrollScene
      id="journey"
      length={length}
      scrub={scrub}
      media={journeyMedia}
    >
      <div aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${media.poster})` }} />
      <canvas aria-hidden className="absolute inset-0 block size-full" />
      {/* A wall of cloud over two hard cuts (lib/journey/veils.ts), under the story's lines. */}
      {veils.map((v) => (
        <div key={v.id} aria-hidden data-veil={v.id} className="veil pointer-events-none absolute inset-0 overflow-hidden">
          {(["back", "front"] as const).map((layer) => (
            <div key={layer} data-wall={layer} className="veil-wall">
              {/* eslint-disable-next-line @next/next/no-img-element -- set when near, by the scene */}
              <img alt="" data-src={wallImages[layer]} decoding="async" />
              <span className="veil-inside" data-bg={wallImages.inside} />
              {/* eslint-disable-next-line @next/next/no-img-element -- set when near, by the scene */}
              <img alt="" data-src={wallImages[layer]} decoding="async" className="veil-under" />
            </div>
          ))}
        </div>
      ))}
      {/* Now and then over the night at the end, behind the story's lines. */}
      <ShootingStars />
      <StoryOverlays />
      {/* The snowboarder's cut-out, over the jump's line (lib/journey/rider.ts). */}
      <canvas aria-hidden data-rider className="pointer-events-none absolute inset-0 z-20 block size-full" />
    </ScrollScene>
  );
}
