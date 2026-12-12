#!/bin/bash
set -euo pipefail
store=$1
python3 tools/voices.py "$store"
for kit in 7 8 9; do
 case $kit in 7) dur=3;; 8) dur=1;; 9) dur=5;; esac
 for sex in m f; do
  file="$store/$kit$sex"
  node --expose-gc tools/encounter-reel.mjs "$store" $kit $sex | ffmpeg -y -v error -f rawvideo -pix_fmt rgba -s 480x480 -r 20 -i - -i "$file.wav" -c:v libx264 -preset fast -threads 2 -pix_fmt yuv420p -crf 19 -c:a aac -ar 24000 -b:a 96k -movflags +faststart "$file.mp4"
  ffmpeg -v error -y -i "$file.mp4" -vn -af "apad,atrim=duration=$dur" -ar 24000 -ac 1 -c:a pcm_s16le -map_metadata -1 -fflags +bitexact -flags:a +bitexact "assets/sound/scene-$kit-$sex.wav"
  ffprobe -v error -show_entries format=filename,duration -of csv=p=0 "$file.mp4"
 done
done
python3 tools/voices.py "$store" --final
