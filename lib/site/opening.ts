/**
 * The home page's opening (components/site/HomeOpening.tsx): the full logo over the clouds
 * with the "Get started" button, then the owner's video down through the clouds onto the
 * building, re-timed into one shot with the start screen's own video (StartHero, `dreamVideo` in
 * lib/site/create.ts): from rest it speeds up through the clouds to that video's pace and moves
 * on into its first frame (scripts/opening/descent.py, built by build-clouds.sh), which is the
 * clip's last. As the clip ends the page plays that video from `handoverFrame`; the moment the
 * browser takes to start it is the time that video's clock runs on, so the shot keeps its pace.
 */
/** Screens that show the 4K clip: wider than 1080p, or from 1200px wide at 1.5x density and up. */
const hiRes = "(min-width: 1921px), (min-width: 1200px) and (min-resolution: 1.5dppx)";

export const openingMedia = {
  /** The clip's first frame: the opening's still picture. */
  poster: "/media/opening/clouds-poster.jpg",
  /**
   * From frames upscaled to 4K (Real-ESRGAN): 2160p for large or high-density screens, 1080p otherwise, 720p
   * on phones (the start screen's video switches at the same 900px). All are 16:9, so the
   * clip's last frame lies exactly on the start video's first.
   */
  sources: [
    { src: "/media/opening/clouds-720.av1.mp4", type: 'video/mp4; codecs="av01.0.05M.08"', media: "(max-width: 900px)" },
    { src: "/media/opening/clouds-720.h264.mp4", type: "video/mp4", media: "(max-width: 900px)" },
    { src: "/media/opening/clouds-2160.av1.mp4", type: 'video/mp4; codecs="av01.0.12M.08"', media: hiRes },
    { src: "/media/opening/clouds-2160.h264.mp4", type: "video/mp4", media: hiRes },
    { src: "/media/opening/clouds-1080.av1.mp4", type: 'video/mp4; codecs="av01.0.08M.08"' },
    { src: "/media/opening/clouds-1080.h264.mp4", type: "video/mp4" },
  ],
  /** The start screen video's frame (60 fps) that follows the clip's last one. */
  handoverFrame: 0,
  fps: 60,
  /**
   * The look at the building (owner's brief): the clouds go by at the clip's own speed; over its
   * last `settleSeconds` of clip time it slows to `settleRate` (about a second on screen), rests
   * on the building `lookSeconds` (a short pause, owner's brief), and the start video goes on
   * from `fromRate` to its own pace over `setOffSeconds` (1 and 0: straight at full speed).
   */
  settleSeconds: 0.3,
  settleRate: 0.5,
  lookSeconds: 0.35,
  setOffSeconds: 0,
  fromRate: 1,
  /** The start screen's words and box come in this long (s) after the cut. */
  uiFadeSeconds: 0.9,
};

/** Read by the loading screen: the opening's picture and clip can be shown. */
export const openingStatus = { ready: false };

/**
 * The loading screen's mark has grown into the opening's (or the loading screen went
 * without it): the opening shows its mark, then writes "Sandy Labs" under it.
 */
export const markLanded = {
  done: false,
  listeners: new Set<() => void>(),
  land() {
    if (this.done) return;
    this.done = true;
    for (const f of this.listeners) f();
  },
  on(f: () => void) {
    if (this.done) f();
    else this.listeners.add(f);
    return () => void this.listeners.delete(f);
  },
};
