"""Narration as ONE continuous TTS take, split into per-line wavs (consistent voice, pacing and level).
  python3 vo_take_split.py take  script.json OUTDIR   # ElevenLabs API call; key from env ELEVENLABS_API_KEY (never print it)
  python3 vo_take_split.py split script.json OUTDIR   # no API: split by character alignment + energy, trim, fade, level-match
script.json: {"voice_id": "...", "model": "eleven_multilingual_v2",
  "settings": {"stability":0.5,"similarity_boost":0.8,"style":0.2,"use_speaker_boost":true,"speed":0.9},
  "seed": 11, "lines": [["n1","Ideas are cheap.",1.0], ["n2","Next line.",0.8], ...]}   # [id, text, pause after (s)]
Writes OUTDIR/take.mp3, take_alignment.json, n*.wav (48 kHz float, -20 LUFS each) and lines.json (text, dur)."""
import os, sys, json, base64, subprocess, urllib.request
import numpy as np, soundfile as sf, pyloudnorm as pyln
mode, cfg_path, OUT = sys.argv[1], sys.argv[2], sys.argv[3]; os.makedirs(OUT, exist_ok=True)
C = json.load(open(cfg_path)); LINES = C["lines"]
SR, TARGET, HEAD, TAIL, FI, FO = 48000, -20.0, 0.04, 0.04, 0.008, 0.025

def take():
    key = os.environ["ELEVENLABS_API_KEY"]
    text = " ".join(t + (f' <break time="{p:.1f}s" />' if p else "") for _, t, p in LINES)
    body = {"text": text, "model_id": C.get("model", "eleven_multilingual_v2"), "voice_settings": C["settings"], "seed": C.get("seed", 11)}
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{C['voice_id']}/with-timestamps?output_format=mp3_44100_192",
                                 data=json.dumps(body).encode(), headers={"xi-api-key": key, "Content-Type": "application/json"})
    try: r = json.loads(urllib.request.urlopen(req, timeout=300).read())
    except urllib.error.HTTPError as e: sys.exit(f"HTTP {e.code} {e.read()[:300]!r}")
    open(f"{OUT}/take.mp3", "wb").write(base64.b64decode(r["audio_base64"]))
    json.dump({"text": text, "alignment": r.get("alignment")}, open(f"{OUT}/take_alignment.json", "w"))
    print("take ok,", len(text), "chars")

def split():
    x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f"{OUT}/take.mp3", "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
                                     capture_output=True).stdout, dtype=np.float32).copy()
    al = json.load(open(f"{OUT}/take_alignment.json"))["alignment"]
    S, cs, ce = "".join(al["characters"]), al["character_start_times_seconds"], al["character_end_times_seconds"]
    hop = int(0.005 * SR); edb = 20 * np.log10(np.array([np.sqrt(np.mean(x[i:i + 2 * hop] ** 2) + 1e-12) for i in range(0, len(x), hop)]))
    spans, cur = [], 0
    for n, t, _ in LINES:
        i = S.find(t, cur)
        if i < 0: sys.exit(f"line {n} not found in alignment")
        j = i + len(t) - 1; cur = j + 1; spans.append((cs[i], ce[j]))
    meter, meta = pyln.Meter(SR, block_size=0.2), {}
    for k, ((n, t, _), (a0, a1)) in enumerate(zip(LINES, spans)):
        lo = spans[k - 1][1] + 0.05 if k else 0.0
        hi = spans[k + 1][0] - 0.05 if k + 1 < len(spans) else len(x) / SR
        fa, fb = int(max(lo, a0 - 0.25) / 0.005), int(min(hi, a1 + 0.45) / 0.005)
        seg = edb[fa:fb]; on = np.nonzero(seg > seg.max() - 42)[0]
        t0, t1 = (fa + on[0]) * 0.005, (fa + on[-1] + 2) * 0.005
        y = x[max(0, int((t0 - HEAD) * SR)):min(len(x), int((t1 + TAIL) * SR))].astype(np.float64)
        ni, no = int(FI * SR), int(FO * SR); y[:ni] *= np.linspace(0, 1, ni); y[-no:] *= np.linspace(1, 0, no) ** 2
        L = meter.integrated_loudness(y); y *= 10 ** ((TARGET - L) / 20)
        sf.write(f"{OUT}/{n}.wav", y.astype(np.float32), SR, subtype="FLOAT")
        meta[n] = {"text": t, "dur": round(len(y) / SR, 3), "loud_before": round(L, 1)}
        print(f"{n:<8} dur {len(y)/SR:5.2f}s  {L:6.1f} -> {TARGET} LUFS  {t}")
    json.dump({"voice_id": C["voice_id"], "model": C.get("model"), "settings": C["settings"], "lines": meta},
              open(f"{OUT}/lines.json", "w"), indent=1)

{"take": take, "split": split}[mode]()
