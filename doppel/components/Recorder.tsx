"use client";
import { useEffect, useRef, useState } from "react";
import { pulse } from "@/lib/organs";

const MAX_SECONDS = 90;

/** Records a voice note with MediaRecorder. Hands back the blob when stopped. */
export function Recorder({ onDone, disabled }: { onDone: (blob: Blob, filename: string) => void; disabled?: boolean }) {
  const [state, setState] = useState<"idle" | "rec" | "denied" | "unsupported">("idle");
  const [secs, setSecs] = useState(0);
  const [level, setLevel] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const raf = useRef<number | null>(null);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => () => stopAll(), []);

  function stopAll() {
    if (timer.current) clearInterval(timer.current);
    if (raf.current) cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
  }

  async function start() {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) { setState("unsupported"); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t)) || "";
      const r = new MediaRecorder(s, type ? { mimeType: type } : undefined);
      const chunks: BlobPart[] = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        stopAll();
        const mime = r.mimeType || "audio/webm";
        const ext = mime.includes("mp4") ? "m4a" : "webm";
        onDone(new Blob(chunks, { type: mime }), `voice-note.${ext}`);
        setState("idle");
      };
      r.start();
      rec.current = r;
      setSecs(0);
      setState("rec");
      pulse("ear", 800);
      timer.current = setInterval(() => setSecs((n) => {
        if (n + 1 >= MAX_SECONDS) r.state === "recording" && r.stop();
        return n + 1;
      }), 1000);
      // input level for the meter
      const ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      ctx.createMediaStreamSource(s).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount);
      const tick = () => {
        an.getByteTimeDomainData(buf);
        let peak = 0;
        for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
        setLevel(peak / 128);
        raf.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setState("denied");
    }
  }

  function stop() { rec.current?.state === "recording" && rec.current.stop(); }

  return (
    <div className="card" style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <button
        className="btn"
        onClick={state === "rec" ? stop : start}
        disabled={disabled}
        aria-label={state === "rec" ? "Stop recording" : "Record a voice note"}
        style={{
          width: 64, height: 64, borderRadius: "50%", padding: 0, flex: "none",
          background: state === "rec" ? "var(--blood)" : "var(--panel-2)",
          borderColor: state === "rec" ? "var(--blood)" : "var(--line-2)",
          boxShadow: state === "rec" ? `0 0 0 ${4 + level * 18}px rgba(226,109,92,0.18)` : undefined,
          transition: "box-shadow 80ms linear, background 160ms",
        }}
      >
        <span aria-hidden style={{ width: state === "rec" ? 18 : 22, height: state === "rec" ? 18 : 22, borderRadius: state === "rec" ? 4 : "50%", background: state === "rec" ? "#fff" : "var(--blood)", display: "block" }} />
      </button>
      <div className="stack" style={{ gap: 2, minWidth: 0 }}>
        <span className="label">{state === "rec" ? `Recording · ${secs}s / ${MAX_SECONDS}s` : "Ear · record"}</span>
        <span className="small muted">
          {state === "rec" ? "Tap to stop. Say anything, the way you'd say it to a friend." :
           state === "denied" ? "Microphone blocked. Allow it in your browser, or use the sample note below." :
           state === "unsupported" ? "This browser can't record. Use the sample note below." :
           "Up to 90 seconds. Audio is sent once to be transcribed, then dropped."}
        </span>
      </div>
    </div>
  );
}
