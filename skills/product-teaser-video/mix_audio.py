"""Teaser audio mix: music bed + VO lines at placements + SFX hits, VO-keyed ducking, limiter, loudness target.
Usage: python3 mix_audio.py mix.json out.wav
mix.json: {"dur": 49.0, "music": "music/bed.wav", "music_gain_db": -6, "duck_db": -10,
  "vo_dir": "vo/v1", "vo": [["n1", 0.8], ["n2", 2.6]],            # line id (vo_dir/<id>.wav), start s
  "sfx": [["sfx/whoosh.wav", 6.0, -8], ["sfx/boom.wav", 44.6, -6]],  # file, start s, gain dB (keep booms OFF speech)
  "music_fade_out": 1.0, "lufs": -14, "true_peak": -1.5}
Writes out.wav (48k stereo) and out.placement.json (id, start, dur) for qc_teaser.py and the Remotion cue table."""
import json, sys, subprocess, numpy as np, soundfile as sf
from scipy import signal
from scipy.ndimage import maximum_filter1d
SR = 48000; C = json.load(open(sys.argv[1])); out = sys.argv[2]; N = int(C["dur"] * SR)
def rd(p, ch=2):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-f", "f32le", "-ac", str(ch), "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(r, dtype=np.float32).reshape(-1, ch).T.copy()
def place(buf, x, at, g=1.0):
    i = int(at * SR); j = min(N, i + x.shape[1])
    if j > i: buf[:, i:j] += g * x[:, :j - i]
db = lambda d: 10 ** (d / 20)
def lp(x, fc): b, a = signal.butter(1, fc / (SR / 2)); return signal.lfilter(b, a, x)
vo = np.zeros((2, N)); placed = []
for n, s in C["vo"]:
    x = rd(f"{C['vo_dir']}/{n}.wav"); place(vo, x, s); placed.append([n, s, round(x.shape[1] / SR, 3)])
for (n1, s1, d1), (n2, s2, _) in zip(placed, placed[1:]):
    if s1 + d1 > s2: print(f"WARN overlap: {n1} ends {s1+d1:.2f} > {n2} starts {s2:.2f}")
mus = np.zeros((2, N))
if C.get("music"): place(mus, rd(C["music"]), 0.0, db(C.get("music_gain_db", -6)))
fo = int(C.get("music_fade_out", 1.0) * SR); mus[:, N - fo:] *= np.linspace(1, 0, fo)
# sidechain: envelope of VO (held 250 ms, smoothed) pulls the bed down by duck_db
ev = maximum_filter1d(lp(np.abs(vo).mean(0), 12), int(0.25 * SR)); ev = np.clip(ev / max(1e-6, ev.max() * 0.15), 0, 1)
duck = 1 - (1 - db(C.get("duck_db", -10))) * lp(ev, 8)
sfx = np.zeros((2, N))
for f, s, g in C.get("sfx", []): place(sfx, rd(f), s, db(g))
mix = mus * duck + sfx * duck + vo
sf.write("/tmp/_premix.wav", mix.T.astype(np.float32), SR, subtype="FLOAT")
L, TP = C.get("lufs", -14), C.get("true_peak", -1.5)
import re
def meas(f):
    e = subprocess.run(["ffmpeg", "-nostats", "-i", f, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", e)[-1])
g = L - meas("/tmp/_premix.wav")   # static gain to target, then a true-peak limiter (2 passes: limiter shaves a little)
for _ in range(2):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/_premix.wav", "-af",
                    f"volume={g:.2f}dB,alimiter=limit={db(TP):.4f}:level=disabled:attack=1:release=50", "-ar", str(SR), out], check=True)
    g += L - meas(out)
json.dump(placed, open(out.rsplit(".", 1)[0] + ".placement.json", "w"))
print("wrote", out, "| verify with: ffmpeg -i", out, "-af ebur128=peak=true -f null -")
