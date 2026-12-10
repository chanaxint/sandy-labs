/**
 * The introduction's opening, right after the journey (its copy: lib/site/home.ts): the valley at dawn (the user's
 * painting), the village on its hill a layer of its own that rises a little with the
 * scroll (components/site/WhatWeDo.tsx). Media from scripts/what-we-do/build-layers.py.
 */
export const whatWeDo = {
  media: {
    /** The painting, its own village taken out, with more sky above: the frame (16:10). */
    valley: { src: "/media/what-we-do/valley.webp", width: 2000, height: 1250 },
    /** The village and its hill, in the same frame, the hill carried on below it. */
    village: { src: "/media/what-we-do/village.webp", width: 2000, height: 1750 },
    /** The earth under it, from where the risen village ends down into black (scripts/what-we-do/build-earth.py). */
    earth: { src: "/media/what-we-do/earth.webp", width: 2000, height: 1500 },
  },
  /** Scroll distance of the opening, in viewport heights (the stage stays pinned). */
  length: 1.2,
  /** How far the village rises over it, as a share of its own picture's height. */
  rise: 0.05,
  /** The darkness the earth goes down into (and the footer under it). */
  night: "#070707",
  /** Where the village stands across the painting (share of its width): kept in view on narrow screens. */
  focusX: 0.55,
};
