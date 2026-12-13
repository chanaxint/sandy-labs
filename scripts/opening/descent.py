#!/usr/bin/env python3
"""The opening's descent: the owner's cloud video, re-timed to run into the start video as one shot.

Inputs: the cloud video's frames upscaled to 3840x2160 (upscale.py) and the start video's
first frame at 4K (frame 0 of its source, release `create-video-2`, 1104.mp4, which is also
frame 0 of public/media/create/dream-*). Output: 60 fps PNG frames at 3840x2160.

1. How far the picture moves, step by step (median optical flow on small grey frames), the
   last step being from the cloud video's last frame to the start video's first.
2. Re-timed from rest: the camera sets off from the opening's still picture and speeds up
   (speed ∝ t^p) through the clouds, reaching exactly the start video's own opening pace
   (`END_PACE`, measured the same way on dream-1080) as it arrives, after `FRAMES` frames.
3. Each output frame blends the pictures its half-open shutter covers (like the start video),
   between source frames a crossfade (they move a fraction of a pixel apart), and across the
   last step optical-flow in-betweens, so the camera simply moves on into the start video's
   first frame: no cut, no dissolve. The clip's last frame is that frame itself: the page starts
   that video from it as the clip ends (lib/site/opening.ts `handoverFrame` 0), and the time a
   browser takes to start it is the time that video's clock runs on, so the shot keeps its pace.
4. Over its last `SOFTEN` frames the picture eases to 1080p sharpness, as the start video is
   1080p: the 4K size reaches the join as sharp as what follows it.

  python3 descent.py <upscaled frames dir> <start frame 0 png> <out dir>
Needs OpenCV and numpy (pip install opencv-python-headless numpy).
"""
import glob
import os
import sys
from functools import lru_cache

import cv2
import numpy as np

SRC_DIR, START0, OUT = sys.argv[1:4]
FRAMES = 84  # 1.4 s at 60 fps, from rest to the start video's pace
END_PACE = 1.43  # px per 60 fps frame (median flow at 480 px wide): dream-1080 frames 0→1
SHUTTER = 0.5
SOFTEN = 30
W, H = 3840, 2160
os.makedirs(OUT, exist_ok=True)

paths = sorted(glob.glob(os.path.join(SRC_DIR, "*.png")))
n = len(paths)


@lru_cache(maxsize=24)
def frame(i: int) -> np.ndarray:
    """Source picture i (n = the start video's first frame), float32 BGR at 4K."""
    im = cv2.imread(START0 if i == n else paths[i])
    if im.shape[1] != W:
        im = cv2.resize(im, (W, H), interpolation=cv2.INTER_LANCZOS4)
    return im.astype(np.float32)


def grey(i: int, w: int = 480) -> np.ndarray:
    return cv2.cvtColor(cv2.resize(frame(i), (w, w * 9 // 16), interpolation=cv2.INTER_AREA).astype(np.uint8), cv2.COLOR_BGR2GRAY)


def flow(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    return cv2.calcOpticalFlowFarneback(a, b, None, 0.5, 5, 25, 3, 5, 1.1, 0)


# 1. Distance per step (the last one into the start video's first frame).
greys = [grey(i) for i in range(n + 1)]
steps = np.array([float(np.median(np.linalg.norm(flow(greys[i], greys[i + 1]), axis=2))) for i in range(n)])
cum = np.concatenate([[0.0], np.cumsum(steps)])
total = cum[-1]

# 2. Speed from rest, ∝ (k/F)^p, reaching END_PACE on the step into the start video's frame 0.
lo, hi = 0.0, 20.0
for _ in range(60):
    p = (lo + hi) / 2
    dist = END_PACE * sum((k / FRAMES) ** p for k in range(1, FRAMES + 1))
    lo, hi = (p, hi) if dist > total else (lo, p)
pace = [END_PACE * (k / FRAMES) ** p for k in range(1, FRAMES + 1)]
pos = np.concatenate([[0.0], np.cumsum(pace)])  # distance at output frame f; pos[FRAMES] = total
print(f"steps {n}, distance {total:.1f}px, p {p:.2f}, last step {steps[-1]:.2f}px")

# Flow across the last step, at 1920 wide, scaled to 4K.
fw = 1920
a = cv2.cvtColor(cv2.resize(frame(n - 1), (fw, fw * 9 // 16)).astype(np.uint8), cv2.COLOR_BGR2GRAY)
b = cv2.cvtColor(cv2.resize(frame(n), (fw, fw * 9 // 16)).astype(np.uint8), cv2.COLOR_BGR2GRAY)
join = cv2.resize(flow(a, b), (W, H)) * (W / fw)
gx, gy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))


def sample(d: float) -> np.ndarray:
    """The picture at distance d along the way."""
    i = int(np.clip(np.searchsorted(cum, d, side="right") - 1, 0, n - 1))
    t = float(np.clip((d - cum[i]) / max(steps[i], 1e-6), 0, 1))
    if i < n - 1:
        return frame(i) * (1 - t) + frame(i + 1) * t
    # The last step: both ends moved along the flow to the in-between, then blended.
    fa = cv2.remap(frame(n - 1), gx - t * join[..., 0], gy - t * join[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    fb = cv2.remap(frame(n), gx + (1 - t) * join[..., 0], gy + (1 - t) * join[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return fa * (1 - t) + fb * t


# 3–4. Frames 0 … FRAMES (frame FRAMES is the start video's own first frame).
for f in range(FRAMES + 1):
    v = pace[f - 1] if f > 0 else 0.0
    span = v * SHUTTER
    taps = max(1, int(np.ceil(span / 0.25)))
    ds = [pos[f]] if taps == 1 else list(np.linspace(pos[f] - span / 2, pos[f] + span / 2, taps))
    pic = frame(n) if f == FRAMES else sum(sample(min(max(d, 0.0), total)) for d in ds) / len(ds)
    k = (f - (FRAMES - SOFTEN)) / SOFTEN
    if k > 0:
        soft = cv2.resize(cv2.resize(pic, (1920, 1080), interpolation=cv2.INTER_AREA), (W, H), interpolation=cv2.INTER_LINEAR)
        k = k * k * (3 - 2 * k)
        pic = pic * (1 - k) + soft * k
    cv2.imwrite(os.path.join(OUT, f"{f:04d}.png"), np.clip(pic + 0.5, 0, 255).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 1])
    print(f, flush=True) if f % 12 == 0 else None
