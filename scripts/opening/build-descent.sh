#!/usr/bin/env bash
# The home page's opening: the camera going down into the clouds (the journey film's first
# frames), as a short clip played once after the start button (components/site/HomeOpening.tsx).
# Frames 0–239 (the still drift over the clouds) at 3x, 240–365 (the dive) at 2x: ~2.4 s.
# Requirements: ffmpeg with libx264 and libsvtav1, Python 3. Run from the repo root.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT=public/media/opening
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"
python3 "$HERE/annexb.py" 1080 365 "$TMP/src.h264"
SEL="select='if(lt(n\,240)\,not(mod(n\,3))\,not(mod(n-240\,2)))',setpts=N/60/TB"
for h in 1080 720; do
  vf="$SEL,scale=-2:$h:flags=lanczos"
  ffmpeg -v error -y -r 60 -i "$TMP/src.h264" -an -vf "$vf" -r 60 -c:v libx264 -preset slow -crf 21 -g 30 \
    -pix_fmt yuv420p -movflags +faststart "$OUT/descent-$h.h264.mp4"
  ffmpeg -v error -y -r 60 -i "$TMP/src.h264" -an -vf "$vf" -r 60 -c:v libsvtav1 -crf 34 -g 30 \
    -pix_fmt yuv420p -movflags +faststart "$OUT/descent-$h.av1.mp4"
done
ls -la "$OUT"
