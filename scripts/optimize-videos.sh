#!/usr/bin/env bash
# Re-encodes gallery videos (shown ~276px tall) to H.264 <=576p <=30fps, muted, faststart,
# plus an AV1 sibling (N.av1.mp4) that ProjectCard serves first, H.264 being the fallback for Safari without AV1 hardware.
# Safe to rerun: an H.264 file is only replaced when the re-encode is smaller, or 20% smaller if already within limits,
# and the AV1 sibling is only rebuilt when the source is newer than it.
# Usage: scripts/optimize-videos.sh [file.mp4 ...]   (defaults to every mp4 in src/assets)
set -euo pipefail
export SVT_LOG=1

files=("$@")
[ ${#files[@]} -eq 0 ] && while IFS= read -r -d '' f; do files+=("$f"); done < <(find src/assets -name '*.mp4' ! -name '*.av1.mp4' -print0)

for f in "${files[@]}"; do
  IFS=, read -r codec height rate < <(ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,height,r_frame_rate -of csv=p=0 "$f")
  fps=$(( ${rate%/*} / ${rate#*/} ))
  audio=$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$f")
  vf="scale=-2:'min(576,ih)'"
  [ "$fps" -gt 30 ] && vf+=",fps=30"
  av1="${f%.mp4}.av1.mp4"
  # Encoded from the source before the H.264 pass replaces it. VMAF vs H.264 CRF 26: AV1 CRF 42 above on 4/4 samples, CRF 46 on 3/4.
  if [ ! "$av1" -nt "$f" ]; then
    ffmpeg -v error -y -i "$f" -map 0:v:0 -vf "$vf" -c:v libsvtav1 -preset 5 -crf 44 -pix_fmt yuv420p -an -movflags +faststart "$av1"
    echo "$av1: $(( $(wc -c < "$av1") / 1024 ))K"
  fi
  tmp="${f%.mp4}.tmp.mp4"
  ffmpeg -v error -y -i "$f" -map 0:v:0 -vf "$vf" -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -an -movflags +faststart "$tmp"
  old=$(wc -c < "$f")
  new=$(wc -c < "$tmp")
  over=$([ "$height" -gt 576 ] || [ "$fps" -gt 30 ] || [ -n "$audio" ] && echo 1 || true)
  if [ "$codec" != h264 ] || { [ -n "$over" ] && [ "$new" -lt "$old" ]; } || [ $((new * 5)) -lt $((old * 4)) ]; then
    mv "$tmp" "$f"
    touch "$av1"
    echo "$f: $((old / 1024))K -> $((new / 1024))K"
  else
    rm "$tmp"
    echo "$f: kept"
  fi
done
