/**
 * The home page's opening (components/site/HomeOpening.tsx): the full logo over the clouds
 * with the start button, then the camera going down into the clouds (a short clip of the
 * journey film's first frames, scripts/opening/build-descent.sh) and out onto the start screen.
 */
export const openingMedia = {
  /** The film's first frame: the opening's still picture and the clip's first frame. */
  poster: "/media/journey/journey-poster.jpg",
  sources: [
    { src: "/media/opening/descent-720.av1.mp4", type: 'video/mp4; codecs="av01.0.05M.08"', media: "(max-width: 900px)" },
    { src: "/media/opening/descent-720.h264.mp4", type: "video/mp4", media: "(max-width: 900px)" },
    { src: "/media/opening/descent-1080.av1.mp4", type: 'video/mp4; codecs="av01.0.08M.08"' },
    { src: "/media/opening/descent-1080.h264.mp4", type: "video/mp4" },
  ],
  /** Clip time (s) where the start screen starts showing through the cloud. */
  fadeAt: 1.75,
  /** How long that cross-fade lasts (s). */
  fadeSeconds: 0.9,
};

/** Read by the loading screen: the opening's picture and clip can be shown. */
export const openingStatus = { ready: false };
