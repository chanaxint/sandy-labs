#!/usr/bin/env bash
# The home page's opening clip (components/site/HomeOpening.tsx): the owner's video down
# through the clouds onto the building (design/opening/clouds-to-building-source.mp4, 848×480,
# 24 fps), which ends where the start screen's video (public/media/create/dream-*) begins.
# Its colour is matched to that first frame and it is scaled up; its last 0.25 s dissolve into
# that first frame itself (held still: the start video moves fast from there, so its moving
# frames would double the building), so the page carries on with that video from frame
# HANDOVER without a seam (lib/site/opening.ts `handoverFrame`).
# Requirements: ffmpeg with libx264 and libsvtav1. Run from the repo root.
set -euo pipefail
SRC="${1:-design/opening/clouds-to-building-source.mp4}"
OUT=public/media/opening
FADE=0.25
HANDOVER=1 # the clip ends on the start video's frame 0; the page resumes that video at 1
mkdir -p "$OUT"
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$SRC")
OFFSET=$(python3 -c "print(round($DUR - $FADE, 4))")
# Colour: fitted per channel on the last frame against the start screen video's first frame.
GRADE="lutrgb=r='clip(val*0.859+25.7,0,255)':g='clip(val*0.878+24.5,0,255)':b='clip(val*0.956+14,0,255)'"
for h in 1080 720; do
  w=$((h * 16 / 9))
  fc="[0:v]fps=60,scale=$w:$h:flags=lanczos,unsharp=5:5:0.5,$GRADE,setsar=1,format=yuv420p,settb=1/60[a];"
  fc+="[1:v]trim=end_frame=1,setpts=PTS-STARTPTS,loop=loop=14:size=1,fps=60,setsar=1,format=yuv420p,settb=1/60[b];"
  fc+="[a][b]xfade=transition=fade:duration=$FADE:offset=$OFFSET[v]"
  DREAM="public/media/create/dream-$h.h264.mp4"
  ffmpeg -v error -y -i "$SRC" -i "$DREAM" -filter_complex "$fc" -map "[v]" -an -c:v libx264 -preset slow -crf 20 -g 60 \
    -pix_fmt yuv420p -movflags +faststart "$OUT/clouds-$h.h264.mp4"
  ffmpeg -v error -y -i "$SRC" -i "$DREAM" -filter_complex "$fc" -map "[v]" -an -c:v libsvtav1 -crf 32 -g 60 \
    -pix_fmt yuv420p -movflags +faststart "$OUT/clouds-$h.av1.mp4" 2>/dev/null
done
ffmpeg -v error -y -i "$OUT/clouds-1080.h264.mp4" -frames:v 1 -q:v 3 "$OUT/clouds-poster.jpg"
ls -la "$OUT"
