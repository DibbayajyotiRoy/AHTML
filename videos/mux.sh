#!/bin/bash
# mux.sh v1  -> final H.264 + AAC files, posters, srt
V=${1:-v1}; O=out/ahtml-launch/$V
for a in 16x9 1x1; do
 ffmpeg -v error -y -i $O/silent-$a.mp4 -i out/audio_mix.wav -af "loudnorm=I=-14:TP=-1.5:LRA=7" -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf "scale=in_range=tv:out_range=tv,format=yuv420p" -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest $O/ahtml-launch-$a.mp4
 ffmpeg -v error -y -ss 38.9 -i $O/ahtml-launch-$a.mp4 -frames:v 1 $O/ahtml-launch-$a-poster.png
done
cp out/captions.srt $O/ahtml-launch.srt
ls -la $O
