#!/bin/bash
# メジャーバトル PV（X 向け 1080×1080・約35秒）を最初から作る
#   BGM（かなでる）→ 撮影（Playwright で 1 コマずつ）→ 効果音を重ねる → mp4
#
# 使い方: KANADERU=/path/to/mp4mp3/daw tools/pv/make.sh [作業フォルダ] [出力.mp4]
# いるもの: node・Playwright（chromium）・ffmpeg・python3、かなでる（mp4mp3/daw）
set -euo pipefail
cd "$(dirname "$0")/../.."
ROOT=$PWD
W=$(realpath -m "${1:-/tmp/majorbattle-pv}")
OUT=$(realpath -m "${2:-promo/majorbattle-pv.mp4}")
: "${KANADERU:?かなでる（mp4mp3/daw）の場所を KANADERU に入れてください}"
mkdir -p "$W" "$(dirname "$OUT")"

echo "▶ BGM（かなでる）"
(cd "$KANADERU" && node tools/render.mjs "$ROOT/tools/pv/pv-bgm.json" "$W/bgm.wav")

echo "▶ 撮影"
rm -rf "$W/frames"
node tools/pv/record.mjs "$W/frames" --scale 2

echo "▶ 音を重ねる"
node tools/pv/mix.mjs "$W/frames/events.json" "$W/bgm.wav" "$W/mix.wav" --bgm 0.7 --sfx 0.55
# X の目安（-14 LUFS）にそろえる
I=$(ffmpeg -nostats -i "$W/mix.wav" -af ebur128 -f null - 2>&1 | grep -A3 Summary | awk '/I:/ {print $2}')
GAIN=$(python3 -c "print(round(-14 - ($I), 2))")
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$W/mix.wav")
FADE=$(python3 -c "print(round($DUR - 0.47, 2))")

echo "▶ mp4（ラウドネス $I LUFS → +$GAIN dB）"
ffmpeg -v error -y -framerate 30 -i "$W/frames/f%05d.jpg" -i "$W/mix.wav" \
  -vf "scale=1080:1080:flags=lanczos,format=yuv420p" \
  -c:v libx264 -profile:v high -level 4.1 -preset slow -crf 18 -g 60 -bf 2 \
  -af "volume=${GAIN}dB,alimiter=limit=0.84:attack=3:release=60:level=disabled,afade=t=out:st=${FADE}:d=0.47" \
  -c:a aac -b:a 192k -ar 48000 -shortest -movflags +faststart "$OUT"
echo "できあがり: $OUT"
