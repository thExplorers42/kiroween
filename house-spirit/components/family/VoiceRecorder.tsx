"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clock } from "@/lib/client/format";

export const MAX_SEC = 30;
export const MAX_BYTES = 400 * 1024;

export interface Clip {
  blob: Blob;
  sec: number;
}

type RecState =
  | { kind: "idle" }
  | { kind: "requesting" }
  | { kind: "recording"; left: number }
  | { kind: "recorded"; url: string; sec: number }
  | { kind: "denied" }
  | { kind: "unsupported" }
  | { kind: "error"; message: string };

function pickMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  for (const m of ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"]) {
    try {
      if (MediaRecorder.isTypeSupported(m)) return m;
    } catch {
      /* keep looking */
    }
  }
  return undefined;
}

/**
 * Press to record, up to 30 seconds with a countdown. Then preview, re-record or remove.
 * If the microphone is blocked or missing, says so and leaves the text box as the way to write.
 */
export function VoiceRecorder({
  onClip,
  resetSignal,
  disabled,
}: {
  onClip: (clip: Clip | null) => void;
  resetSignal: number;
  disabled?: boolean;
}) {
  const [state, setState] = useState<RecState>({ kind: "idle" });
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setState({ kind: "unsupported" });
    }
  }, []);

  const releaseStream = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (tick.current) clearInterval(tick.current);
    tick.current = null;
  };

  const clearUrl = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
  };

  const discard = useCallback(() => {
    clearUrl();
    onClip(null);
    setState((s) => (s.kind === "unsupported" || s.kind === "denied" ? s : { kind: "idle" }));
  }, [onClip]);

  // Parent asks for a clean slate after a message is sent.
  useEffect(() => {
    if (resetSignal === 0) return;
    clearUrl();
    setState((s) => (s.kind === "unsupported" || s.kind === "denied" ? s : { kind: "idle" }));
  }, [resetSignal]);

  useEffect(
    () => () => {
      try {
        if (rec.current && rec.current.state !== "inactive") rec.current.stop();
      } catch {
        /* already stopped */
      }
      releaseStream();
      clearUrl();
    },
    [],
  );

  const stop = () => {
    const r = rec.current;
    if (r && r.state !== "inactive") r.stop();
  };

  const start = async () => {
    discard();
    setState({ kind: "requesting" });
    let s: MediaStream;
    try {
      s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") setState({ kind: "denied" });
      else if (name === "NotFoundError") setState({ kind: "error", message: "No microphone was found on this device." });
      else setState({ kind: "error", message: "The microphone could not start. You can still write a message." });
      return;
    }
    stream.current = s;
    const mime = pickMime();
    let r: MediaRecorder;
    try {
      r = new MediaRecorder(s, mime ? { mimeType: mime, audioBitsPerSecond: 48_000 } : { audioBitsPerSecond: 48_000 });
    } catch {
      releaseStream();
      setState({ kind: "error", message: "This browser cannot record audio. You can still write a message." });
      return;
    }
    rec.current = r;
    chunks.current = [];
    r.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.current.push(e.data);
    };
    r.onstop = () => {
      const sec = Math.min(MAX_SEC, (Date.now() - startedAt.current) / 1000);
      releaseStream();
      const blob = new Blob(chunks.current, { type: r.mimeType || mime || "audio/webm" });
      if (blob.size === 0 || sec < 0.6) {
        setState({ kind: "error", message: "That was too short to hear. Press and speak for a moment." });
        return;
      }
      if (blob.size > MAX_BYTES) {
        setState({ kind: "error", message: "That recording is too large to send. Try a shorter message." });
        return;
      }
      clearUrl();
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      const rounded = Math.max(1, Math.round(sec));
      setState({ kind: "recorded", url, sec: rounded });
      onClip({ blob, sec: rounded });
    };
    startedAt.current = Date.now();
    r.start(250);
    setState({ kind: "recording", left: MAX_SEC });
    tick.current = setInterval(() => {
      const left = MAX_SEC - (Date.now() - startedAt.current) / 1000;
      if (left <= 0) stop();
      else setState({ kind: "recording", left });
    }, 200);
  };

  if (state.kind === "unsupported") {
    return (
      <div className="rec rec-note">
        <p>Voice messages are not available in this browser. A written message works just as well: the spirit reads it aloud.</p>
      </div>
    );
  }
  if (state.kind === "denied") {
    return (
      <div className="rec rec-note" role="status">
        <p>
          The microphone is blocked for this site, so you can send a written message instead. The spirit reads it
          aloud. To record, allow the microphone in your browser settings and reload.
        </p>
      </div>
    );
  }

  return (
    <div className="rec">
      {state.kind === "recording" ? (
        <button type="button" className="recbtn recbtn-on" onClick={stop} aria-describedby="rec-live">
          <span className="recdot" aria-hidden="true" />
          Stop recording
          <span className="rec-count">{clock(Math.ceil(state.left))} left</span>
        </button>
      ) : state.kind === "recorded" ? (
        <div className="rec-preview">
          <audio controls src={state.url} preload="metadata" aria-label="Your recording" />
          <div className="rec-actions">
            <span className="muted">{clock(state.sec)} recorded</span>
            <button type="button" className="linkbtn" onClick={start} disabled={disabled}>
              Record again
            </button>
            <button type="button" className="linkbtn linkbtn-danger" onClick={discard} disabled={disabled}>
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="recbtn"
          onClick={start}
          disabled={disabled || state.kind === "requesting"}
          aria-describedby="rec-live"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
            <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          {state.kind === "requesting" ? "Waiting for the microphone" : "Record a voice message"}
          <span className="rec-count muted">up to {MAX_SEC} s</span>
        </button>
      )}
      <p id="rec-live" className="hint" aria-live="polite">
        {state.kind === "recording"
          ? "Recording. Press again to stop."
          : state.kind === "error"
            ? state.message
            : ""}
      </p>
    </div>
  );
}
