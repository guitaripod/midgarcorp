#!/usr/bin/env bash
# films.sh NAME SOURCE TOLD [FROM:TO[:SPEED]...] : makes a film of Crucible's page out of a recording, in
# public/screenshots/crucible/films: AV1 and H.264, the still it starts from (<name>.webp) and one from TOLD
# seconds into it, which says the most (<name>-told.webp). Pieces of the recording are joined in the order they are given.
#
# WIDE is how wide it is drawn: 1280 on the television, 880 on the phone. CROP is ffmpeg's crop, for a recording with more
# on it than the screen.
set -euo pipefail

name=$1 source=$2 told=$3
shift 3
out=$(cd "$(dirname "$0")/../.." && pwd)/public/screenshots/crucible/films
wide=${WIDE:-1280}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$out"

seen=$(ffprobe -v error -select_streams v -show_entries stream=color_primaries -of csv=p=0 "$source")
tones=
[[ $seen == smpte432* ]] && tones="colorspace=iprimaries=smpte432:itrc=iec61966-2-1:ispace=bt709:irange=tv:primaries=bt709:trc=iec61966-2-1:space=bt709:range=tv:format=yuv420p10,"
export SVT_LOG=1

graph="" joined="" count=0
for piece in "${@:-0:9999}"; do
  IFS=: read -r from to speed <<< "$piece"
  graph+="[0:v]trim=$from:$to,setpts=(PTS-STARTPTS)/${speed:-1}[p$count];"
  joined+="[p$count]"
  count=$((count + 1))
done
ffmpeg -v error -y -i "$source" -filter_complex \
  "$graph${joined}concat=n=$count,${CROP:+crop=$CROP,}${tones}fps=${RATE:-60},scale=$wide:-2:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p10le" \
  -an -c:v ffv1 "$work/whole.mkv"
tone=(-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv)
ffmpeg -v error -y -i "$work/whole.mkv" -an -pix_fmt yuv420p -c:v libsvtav1 -preset 4 -crf "${AV1:-36}" -g 240 "${tone[@]}" \
  -movflags +faststart "$out/$name.av1.mp4" &
ffmpeg -v error -y -i "$work/whole.mkv" -an -pix_fmt yuv420p -c:v libx264 -preset slower -crf "${H264:-25}" -profile:v high -g 240 \
  "${tone[@]}" -movflags +faststart "$out/$name.mp4" &
ffmpeg -v error -y -i "$work/whole.mkv" -frames:v 1 -vf scale=in_color_matrix=bt709:in_range=tv -c:v libwebp -quality 84 "$out/$name.webp"
ffmpeg -v error -y -ss "$told" -i "$work/whole.mkv" -frames:v 1 -vf scale=in_color_matrix=bt709:in_range=tv -c:v libwebp -quality 84 "$out/$name-told.webp"
wait
ls -l "$out/$name"[.-]* | awk '{print $5, $9}'
ffprobe -v error -show_entries stream=width,height,duration,nb_frames -of csv=p=0 "$out/$name.mp4"
