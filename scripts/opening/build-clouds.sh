#!/usr/bin/env bash
# The home page's opening clip (components/site/HomeOpening.tsx): the owner's video down
# through the clouds onto the building (design/opening/clouds-to-building-source.mp4, 1280×720,
# 24 fps), which ends where the start screen's video (public/media/create/dream-*) begins.
# 1. Every frame is upscaled to 3840×2160 with Real-ESRGAN (upscale.py; slow, resumable).
# 2. Played 1.25x faster (owner's brief): 24 fps becomes exactly 30, each frame shown twice at 60 fps.
# 3. Its colours already match the start video's first frame; its last 0.25 s dissolve into that
#    frame itself (held still: the start video moves fast from there, so its moving frames would
#    double the building), so the page carries on with that video from frame HANDOVER without a
#    seam (lib/site/opening.ts `handoverFrame`).
# Sizes: 2160 (large and high-density screens), 1080, 720; AV1 + H.264 each.
# Usage: build-clouds.sh [source.mp4]   MODEL=path/to/realesr-general-x4v3.pth   WORK=dir (kept, to resume)
# Requirements: ffmpeg with libx264 and libsvtav1, Python 3 with spandrel. Run from the repo root.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="${1:-design/opening/clouds-to-building-source.mp4}"
MODEL="${MODEL:?set MODEL to realesr-general-x4v3.pth}"
WORK="${WORK:-$(mktemp -d)}"
OUT=public/media/opening
SPEED=1.25
FADE=0.25
HANDOVER=1 # the clip ends on the start video's frame 0; the page resumes that video at 1
mkdir -p "$OUT" "$WORK/in" "$WORK/up"
[ -f "$WORK/in/0001.png" ] || ffmpeg -v error -y -i "$SRC" -an "$WORK/in/%04d.png"
python3 "$HERE/upscale.py" "$MODEL" "$WORK/in" "$WORK/up"
N=$(ls "$WORK/in" | wc -l)
OFFSET=$(python3 -c "print(round($N / 24 / $SPEED - $FADE, 4))")
for h in 2160 1080 720; do
  w=$((h * 16 / 9))
  DREAM="public/media/create/dream-$([ $h = 720 ] && echo 720 || echo 1080).h264.mp4"
  fc="[0:v]setpts=PTS/$SPEED,fps=60,scale=$w:$h:flags=lanczos,setsar=1,format=yuv420p,settb=1/60[a];"
  fc+="[1:v]trim=end_frame=1,setpts=PTS-STARTPTS,loop=loop=14:size=1,fps=60,scale=$w:$h:flags=lanczos,setsar=1,format=yuv420p,settb=1/60[b];"
  fc+="[a][b]xfade=transition=fade:duration=$FADE:offset=$OFFSET[v]"
  IN=(-framerate 24 -i "$WORK/up/%04d.png" -i "$DREAM")
  ffmpeg -v error -y "${IN[@]}" -filter_complex "$fc" -map "[v]" -an -c:v libx264 -preset slow -crf 18 -g 60 \
    -pix_fmt yuv420p -movflags +faststart "$OUT/clouds-$h.h264.mp4"
  ffmpeg -v error -y "${IN[@]}" -filter_complex "$fc" -map "[v]" -an -c:v libsvtav1 -crf 27 -preset 6 -g 60 \
    -pix_fmt yuv420p -movflags +faststart "$OUT/clouds-$h.av1.mp4" 2>/dev/null
done
ffmpeg -v error -y -i "$OUT/clouds-2160.h264.mp4" -frames:v 1 -vf scale=2560:-2 -q:v 2 "$OUT/clouds-poster.jpg"
ls -la "$OUT"
