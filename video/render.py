"""Puts the overlays and the voiceover on a screen recording.

python render.py FOOTAGE.mp4 OUT.mp4   (footage is scaled to fit 1920x1080; use 'none' for a caption-only preview)
"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(HERE, "overlays")
AUDIO = os.path.expanduser("~/Downloads/peetu-demo-audio.mp3")
footage, out = sys.argv[1], sys.argv[2]
items = json.load(open(os.path.join(O, "items.json")))
dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", AUDIO]).decode()) + 1.5
args = ["ffmpeg", "-v", "error", "-y"]
if footage == "none":
    args += ["-f", "lavfi", "-i", f"color=c=0x2b2f36:s=1920x1080:r=30:d={dur}"]
else:
    args += ["-i", footage]
args += ["-i", AUDIO]
for p, *_ in items: args += ["-loop", "1", "-framerate", "30", "-t", str(dur), "-i", os.path.join(O, p)]
chain = ["[0:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0x0a0b0d,fps=30,format=yuv420p[v0]"]
last = "v0"
for n, (p, x, y, a, b) in enumerate(items, start=1):
    fade = "" if p == "endcard.png" else ""
    chain.append(f"[{last}][{n+1}:v]overlay=x={x}:y={y}:enable='between(t,{a},{min(b, dur)})'[v{n}]")
    last = f"v{n}"
open(os.path.join(O, "filter.txt"), "w").write(";\n".join(chain))
args += ["-filter_complex_script", os.path.join(O, "filter.txt"), "-map", f"[{last}]", "-map", "1:a", "-t", str(dur),
         "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out]
subprocess.run(args, check=True); print("wrote", out)
