"""Cut a raw screen recording into a tight demo using marks.json from record_demo.js.
Usage: python3 cut_from_marks.py raw/raw.webm marks.json out.mp4 [--target 68] [--offset -0.7] [--hold name=2.5 ...]
Keeps each <name>_start..<name>_end segment, drops the waits between, optionally freezes the last frame of a
segment (--hold), and pads holds evenly to reach --target seconds. Writes out.mp4 (1080p30 h264 +faststart) and out_720p.mp4."""
import json, subprocess, sys, argparse, os, tempfile
ap = argparse.ArgumentParser(); ap.add_argument("raw"); ap.add_argument("marks"); ap.add_argument("out")
ap.add_argument("--target", type=float); ap.add_argument("--offset", type=float, default=-0.7,
  help="recordVideo starts slightly after T0; raw time ~= mark + offset"); ap.add_argument("--hold", action="append", default=[])
a = ap.parse_args()
m = dict(json.load(open(a.marks))); names = [k[:-6] for k in m if k.endswith("_start") and k[:-6] + "_end" in m]
holds = {h.split("=")[0]: float(h.split("=")[1]) for h in a.hold}
segs = [(n, max(0, m[n + "_start"] + a.offset), m[n + "_end"] + a.offset) for n in names]
base = sum(e - s for _, s, e in segs) + sum(holds.values())
if a.target and a.target > base:   # spread the missing time over the segment ends
    extra = (a.target - base) / len(segs); holds = {n: holds.get(n, 0) + extra for n, _, _ in segs}
tmp = tempfile.mkdtemp(); parts = []
for i, (n, s, e) in enumerate(segs):
    p = f"{tmp}/p{i:02d}.mp4"; hold = holds.get(n, 0)
    vf = "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p" + (f",tpad=stop_mode=clone:stop_duration={hold:.2f}" if hold else "")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{s:.3f}", "-to", f"{e:.3f}", "-i", a.raw, "-an", "-vf", vf,
                    "-c:v", "libx264", "-crf", "18", "-preset", "medium", p], check=True); parts.append(p)
lst = f"{tmp}/list.txt"; open(lst, "w").write("".join(f"file '{p}'\n" for p in parts))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", "-movflags", "+faststart", a.out], check=True)
root, ext = os.path.splitext(a.out)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.out, "-vf", "scale=1280:-2", "-c:v", "libx264", "-crf", "26", "-movflags", "+faststart", root + "_720p" + ext], check=True)
t = 0.0
for n, s, e in segs:
    d = e - s + holds.get(n, 0); print(f"{int(t//60)}:{t%60:05.2f}-{int((t+d)//60)}:{(t+d)%60:05.2f}  {n}"); t += d
print(f"total {t:.1f} s -> {a.out}")
