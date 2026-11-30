"""QC for a rendered teaser: streams/length, loudness + true peak, black/frozen/silent gaps, contact sheet,
and (optional) per-line VO intelligibility on the FINAL MIX with faster-whisper.
Usage: python3 qc_teaser.py video.mp4 [--expect 49] [--placement mix.placement.json --lines vo/lines.json] [--out qc/]
Needs ffmpeg/ffprobe; faster_whisper only for the VO check. Exit code 1 if any hard check fails."""
import argparse, json, os, re, subprocess, sys
ap = argparse.ArgumentParser(); ap.add_argument("video"); ap.add_argument("--expect", type=float)
ap.add_argument("--tol", type=float, default=0.5); ap.add_argument("--placement"); ap.add_argument("--lines")
ap.add_argument("--out", default="qc"); ap.add_argument("--lufs", type=float, default=-14); ap.add_argument("--tp", type=float, default=-1.0)
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); fails = []
run = lambda *c: subprocess.run(c, capture_output=True, text=True)
def check(ok, msg): print(("PASS " if ok else "FAIL ") + msg); ok or fails.append(msg)
# 1. streams + duration
p = json.loads(run("ffprobe", "-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:format=duration",
                   "-of", "json", a.video).stdout)
st = {s["codec_type"]: s for s in p["streams"]}; dur = float(p["format"]["duration"])
v = st.get("video", {}); print(f"video {v.get('codec_name')} {v.get('width')}x{v.get('height')} {v.get('r_frame_rate')} {v.get('pix_fmt')}; audio {st.get('audio', {}).get('codec_name')}; {dur:.2f} s")
check(v.get("pix_fmt") == "yuv420p", "pix_fmt yuv420p (plays everywhere)")
check("audio" in st, "has an audio stream")
if a.expect: check(abs(dur - a.expect) <= a.tol, f"duration {dur:.2f} s ~ {a.expect} s")
# 2. loudness (EBU R128) + true peak
e = run("ffmpeg", "-nostats", "-i", a.video, "-af", "ebur128=peak=true", "-f", "null", "-").stderr
I = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", e)[-1]); LRA = float(re.findall(r"LRA:\s+(-?[\d.]+) LU", e)[-1])
TP = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", e)[-1]); print(f"loudness I {I} LUFS, LRA {LRA} LU, true peak {TP} dBFS")
check(abs(I - a.lufs) <= 1.5, f"integrated loudness near {a.lufs} LUFS"); check(TP <= a.tp, f"true peak <= {a.tp} dBFS")
# 3. black frames, frozen frames, silence (flag, then eyeball)
bd = re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", run("ffmpeg", "-i", a.video, "-vf", "blackdetect=d=0.25:pix_th=0.08", "-an", "-f", "null", "-").stderr)
fz = re.findall(r"freeze_start: ([\d.]+)", run("ffmpeg", "-i", a.video, "-vf", "freezedetect=n=0.002:d=2.5", "-an", "-f", "null", "-").stderr)
sl = re.findall(r"silence_start: ([\d.]+)", run("ffmpeg", "-i", a.video, "-af", "silencedetect=n=-45dB:d=1.0", "-vn", "-f", "null", "-").stderr)
print("black:", bd or "none", "| frozen >2.5 s at:", fz or "none", "| silence >1 s at:", sl or "none", "(intended holds/blacks are OK; anything else is a bug)")
# 4. contact sheet (1 frame / 2.5 s) for the human review
run("ffmpeg", "-v", "error", "-y", "-i", a.video, "-vf", "fps=1/2.5,scale=320:-1,tile=4x6", "-frames:v", "1", f"{a.out}/contact.jpg")
print("contact sheet:", f"{a.out}/contact.jpg  (open it: look for typos, PII, logos, watermark, cut-off text)")
# 5. per-line VO check on the final mix (whisper small.en; pass numpy, not a path; group short lines)
if a.placement and a.lines:
    import numpy as np
    from faster_whisper import WhisperModel
    pl = json.load(open(a.placement)); L = json.load(open(a.lines))["lines"]
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", a.video, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).copy(); m = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=2)
    norm = lambda s: re.sub(r"[^a-z0-9 ]", "", s.lower().replace("-", " ")).split()
    rows = []
    for n, s, d in pl:
        if n not in L: continue
        w0, w1 = max(0, s - 0.6), s + d + 0.6   # pad: whisper hallucinates on sub-second clips
        segs, _ = m.transcribe(x[int(w0 * 16000):int(w1 * 16000)], language="en", beam_size=5, vad_filter=False, condition_on_previous_text=False, temperature=0.0)
        heard = " ".join(sg.text for sg in segs); want = norm(L[n]["text"]); got = norm(heard)
        r = sum(w in got for w in want) / max(1, len(want)); ok = r >= 0.75
        rows.append(f"{'PASS' if ok else 'FAIL'} {n:<8} @{s:6.2f}s want {L[n]['text']!r} heard {heard.strip()!r}")
        ok or fails.append(f"VO {n} unintelligible on mix")
    open(f"{a.out}/vo_whisper.txt", "w").write("\n".join(rows)); print("\n".join(rows))
print(f"\n{len(fails)} hard failure(s)"); sys.exit(1 if fails else 0)
