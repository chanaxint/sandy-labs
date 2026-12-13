#!/usr/bin/env bash
# The home page's opening clip (components/site/HomeOpening.tsx): the owner's video down
# through the clouds onto the building (design/opening/clouds-to-building-source.mp4, 1280×720,
# 24 fps), which ends where the start screen's video (public/media/create/dream-*) begins.
# 1. Every frame upscaled to 3840×2160 with Real-ESRGAN (upscale.py; slow, resumable).
# 2. Re-timed into one shot with the start video (descent.py): from rest, speeding up through
#    the clouds to the start video's own pace, then optical-flow in-betweens into its first
#    frame, which is the clip's last; the page plays that video on from frame 0 as the clip ends.
# 3. Encoded at 2160 (large and high-density screens), 1080 and 720; AV1 + H.264 each.
# Usage: build-clouds.sh [source.mp4]
#   MODEL=path/to/realesr-general-x4v3.pth (Real-ESRGAN release v0.2.5.0)
#   DREAM_SOURCE=path/to/1104.mp4 (release `create-video-2`; its frame 0 is the start video's)
#   WORK=dir (kept, so a run can resume)
# Requirements: ffmpeg with libx264 and libsvtav1, Python 3 with spandrel and OpenCV. Run from the repo root.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="${1:-design/opening/clouds-to-building-source.mp4}"
MODEL="${MODEL:?set MODEL to realesr-general-x4v3.pth}"
DREAM_SOURCE="${DREAM_SOURCE:?set DREAM_SOURCE to the create-video-2 release video (1104.mp4)}"
WORK="${WORK:-$(mktemp -d)}"
OUT=public/media/opening
mkdir -p "$OUT" "$WORK/in" "$WORK/up"
[ -f "$WORK/in/0001.png" ] || ffmpeg -v error -y -i "$SRC" -an "$WORK/in/%04d.png"
python3 "$HERE/upscale.py" "$MODEL" "$WORK/in" "$WORK/up"
ffmpeg -v error -y -i "$DREAM_SOURCE" -frames:v 1 "$WORK/start0.png"
rm -rf "$WORK/clip"
python3 "$HERE/descent.py" "$WORK/up" "$WORK/start0.png" "$WORK/clip"
rm -f "$OUT"/clouds-*.mp4
for h in 2160 1080 720; do
  w=$((h * 16 / 9))
  IN=(-framerate 60 -i "$WORK/clip/%04d.png" -vf "scale=$w:$h:flags=lanczos,format=yuv420p")
  ffmpeg -v error -y "${IN[@]}" -an -c:v libx264 -preset slow -crf 17 -g 30 -movflags +faststart "$OUT/clouds-$h.h264.mp4"
  ffmpeg -v error -y "${IN[@]}" -an -c:v libsvtav1 -crf 26 -preset 6 -g 30 -movflags +faststart "$OUT/clouds-$h.av1.mp4" 2>/dev/null
done
ffmpeg -v error -y -i "$WORK/clip/0000.png" -vf scale=2560:-2 -q:v 2 "$OUT/clouds-poster.jpg"
ls -la "$OUT"
