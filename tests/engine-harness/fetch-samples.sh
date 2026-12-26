#!/bin/bash
# Fetches the recorded pianos used to train and measure the note recognizer and decodes them to 48 kHz mono.
# bash fetch-samples.sh <empty folder>   (needs curl, npm and ffmpeg). Nothing fetched here is shipped, except the few notes named in assets/sounds/CREDITS.md.
# Salamander Grand Piano (Alexander Holm, CC BY 3.0); Fluid R3 (Frank Wen, CC BY 3.0); Musyng Kite and FatBoy (CC BY-SA 3.0); tonejs-instruments piano (public domain sources).
# Trained on: sal4 sal8 sal12 musyng fatboy bright. Never trained on: fluid egrand nbro sal15.
#
# Then: node generate.mjs <folder>/raw <out> <seed> <scenes> sal4,sal8,sal12,musyng,fatboy,bright   (BAND=1 adds the app's backing band)
#       python train.py weights.json <minutes> <out>... -- <validation>...   (START=, LR= to continue)
#       node pack-model.mjs weights.json;  node evaluate.mjs <folder>/raw;  node evaluate-songs.mjs <folder>/raw
set -e
cd "$1"; N=(C Db D Eb E F Gb G Ab A Bb B); GM=https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages
wav() { mkdir -p "raw/$2"; ffmpeg -v error -y -t 5 -i "$1" -ac 1 -ar 48000 -f f32le "raw/$2/$3.f32"; }
for set in fluid:FluidR3_GM/acoustic_grand_piano egrand:FluidR3_GM/electric_grand_piano musyng:MusyngKite/acoustic_grand_piano bright:MusyngKite/bright_acoustic_piano fatboy:FatBoy/acoustic_grand_piano; do
  for m in $(seq 36 96); do curl -sf -o note.mp3 "$GM/${set#*:}-mp3/${N[$((m % 12))]}$((m / 12 - 1)).mp3"; wav note.mp3 "${set%%:*}" "$m"; done
done
for m in 28 32 36 40 44 48; do curl -sf -o note.mp3 "$GM/FluidR3_GM/acoustic_bass-mp3/${N[$((m % 12))]}$((m / 12 - 1)).mp3"; wav note.mp3 band-bass "$m"; done
for m in 48 52 56 60 64 68 72 76; do curl -sf -o note.mp3 "$GM/FluidR3_GM/string_ensemble_1-mp3/${N[$((m % 12))]}$((m / 12 - 1)).mp3"; wav note.mp3 band-strings "$m"; done
midi() { local l=${1:0:1} r=${1:1} a=0; case $r in s* | \#*) a=1; r=${r:1} ;; esac; local s; case $l in C) s=0 ;; D) s=2 ;; E) s=4 ;; F) s=5 ;; G) s=7 ;; A) s=9 ;; esac; echo $(((r + 1) * 12 + s + a)); }
for n in A1 A2 A3 A4 A5 A6 C2 C3 C4 C5 C6 C7 E2 E4 E5 G3 Ds2 Ds3 Ds4 Ds5 Ds6 Fs2 Fs3 Fs4 Fs5 Fs6; do curl -sf -o note.mp3 "https://raw.githubusercontent.com/nbrosowsky/tonejs-instruments/master/samples/piano/$n.mp3"; wav note.mp3 nbro "$(midi $n)"; done
for v in 4 8 10 12 15; do mkdir -p "sal$v"; (cd "sal$v" && npm pack "@audio-samples/piano-mp3-velocity$v" > /dev/null && tar xzf ./*.tgz); for f in "sal$v"/package/audio/*.mp3; do wav "$f" "sal$v" "$(midi "$(basename "$f" "v$v.mp3")")"; done; done
rm -f note.mp3
