/**
 * The home page's opening (components/site/HomeOpening.tsx): the full logo over the clouds
 * with the start button, then the owner's video down through the clouds onto the building (4K,
 * 1.25x faster),
 * which carries straight on into the start screen's own video (StartHero, `dreamVideo` in
 * lib/site/create.ts). Built by scripts/opening/build-clouds.sh: its last 0.25 s dissolve into
 * that video's first frame, so the page hands over to it at `handoverFrame` without a seam.
 */
/** Screens that show the 4K clip: wider than 1080p, or from 1200px wide at 1.5x density and up. */
const hiRes = "(min-width: 1921px), (min-width: 1200px) and (min-resolution: 1.5dppx)";

export const openingMedia = {
  /** The clip's first frame: the opening's still picture. */
  poster: "/media/opening/clouds-poster.jpg",
  /**
   * Upscaled to 4K (Real-ESRGAN): 2160p for large or high-density screens, 1080p otherwise, 720p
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
  handoverFrame: 1,
  fps: 60,
  /** The start screen's words and box come in this long (s) after the cut. */
  uiFadeSeconds: 0.9,
};

/** Read by the loading screen: the opening's picture and clip can be shown. */
export const openingStatus = { ready: false };
