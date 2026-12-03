"use client";
/**
 * Browser audio for the kitchen device.
 * - speak(): server voice (gpt-4o-mini-tts) with the browser's speechSynthesis as fallback.
 * - Recorder: push-to-talk clip for transcription. The clip is sent once and never stored.
 * - VoiceActivity: counts seconds of voice-like sound per minute. Only the count leaves the device.
 */
import { spiritFor } from "../spirits";
import type { Lang } from "../types";

let currentAudio: HTMLAudioElement | null = null;
let cancelCurrent: (() => void) | null = null;
let speakGen = 0;
let unlocked = false;

/** Call inside a tap so later audio can play without another gesture (iOS, Chrome autoplay rules). */
export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  try {
    const a = new Audio(
      "data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQxAADB8AhSmxhIIEVCSiJrDCQBTcu3UrAIwUdkRgQbFAZC1CQEwTJ9mjRvBA4UOLD8nKVOWfh+UlK3z/177OXrfOdKl7pyn3Xf//WreyTRUoAWgBgkOAGbZHBgG1OF6zM82DWbZaUmMBptgQhGjsyYqc9ae9XFz280948NMBWInljyzsNRFLPWdnZGWrddDsjK1unuSrVN9jJsK8KuQtQCtMBjCEtImISdNKJOopIpBFpNSMbIHCSRpRR5iakjTiyzLhchUUBwCgyKiweBv/7UsQbg8isVNoMPMjAAAA0gAAABEVFGmgqK////9bP/6XCykxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq",
    );
    a.volume = 0;
    void a.play().catch(() => {});
  } catch {}
  try {
    if ("speechSynthesis" in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(""));
  } catch {}
}

export function stopSpeaking() {
  speakGen++;
  try {
    currentAudio?.pause();
  } catch {}
  currentAudio = null;
  const c = cancelCurrent;
  cancelCurrent = null;
  c?.();
  try {
    window.speechSynthesis?.cancel();
  } catch {}
}

function pickVoice(bcp47: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis?.getVoices?.() ?? [];
  const base = bcp47.split("-")[0];
  return (
    voices.find((v) => v.lang === bcp47) ||
    voices.find((v) => v.lang.replace("_", "-").startsWith(base)) ||
    null
  );
}

function speakBrowser(text: string, lang: Lang): Promise<"browser" | "none"> {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) return resolve("none");
    const spirit = spiritFor(lang);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = spirit.bcp47;
    const v = pickVoice(spirit.bcp47);
    if (v) u.voice = v;
    u.rate = 0.88;
    u.pitch = 0.95;
    let done = false;
    const finish = (r: "browser" | "none") => {
      if (!done) {
        done = true;
        resolve(r);
      }
    };
    u.onend = () => finish("browser");
    u.onerror = () => finish("none");
    cancelCurrent = () => finish("none");
    // Some browsers never fire onend: fall back to an estimate.
    setTimeout(() => finish("browser"), 1500 + text.length * 90);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  });
}

export type VoiceSource = "spirit" | "browser" | "none";

/** Plays a line in the spirit's voice. Resolves when finished. */
export async function speak(text: string, lang: Lang, opts: { allowServer?: boolean } = {}): Promise<VoiceSource> {
  stopSpeaking();
  const gen = speakGen;
  if (opts.allowServer !== false) {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, lang }),
      });
      if (res.status === 200) {
        const blob = await res.blob();
        if (gen !== speakGen) return "none";
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        currentAudio = audio;
        const ok = await new Promise<boolean>((resolve) => {
          cancelCurrent = () => resolve(true);
          audio.onended = () => resolve(true);
          audio.onerror = () => resolve(false);
          audio.play().catch(() => resolve(false));
        });
        URL.revokeObjectURL(url);
        if (currentAudio === audio) currentAudio = null;
        if (ok || gen !== speakGen) return "spirit";
      }
    } catch {}
  }
  if (gen !== speakGen) return "none";
  return speakBrowser(text, lang);
}

/** Plays a family voice message from a URL. */
export function playUrl(url: string): Promise<boolean> {
  stopSpeaking();
  return new Promise((resolve) => {
    const a = new Audio(url);
    currentAudio = a;
    cancelCurrent = () => resolve(false);
    a.onended = () => resolve(true);
    a.onerror = () => resolve(false);
    a.play().catch(() => resolve(false));
  });
}

/* ------------------------------------------------------------------ microphone */

let sharedStream: MediaStream | null = null;

/** Why the last getMic() returned null: the person (or the browser) blocked it, or this browser cannot record. */
export let micProblem: "denied" | "unsupported" | null = null;

export async function getMic(): Promise<MediaStream | null> {
  if (sharedStream && sharedStream.getAudioTracks().some((t) => t.readyState === "live")) return sharedStream;
  if (!navigator.mediaDevices?.getUserMedia) {
    micProblem = "unsupported";
    return null;
  }
  try {
    sharedStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    micProblem = null;
    return sharedStream;
  } catch (err) {
    const name = (err as { name?: string })?.name;
    micProblem = name === "NotFoundError" || name === "NotReadableError" ? "unsupported" : "denied";
    return null;
  }
}

/** Lets go of the microphone so the phone's mic light goes off between turns. */
export function releaseMic() {
  sharedStream?.getTracks().forEach((t) => t.stop());
  sharedStream = null;
}

/** A 0..1 loudness meter on the open microphone, for the lantern's glow. Returns a stop function. */
export function meter(stream: MediaStream, onLevel: (v: number) => void): () => void {
  const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!AC) return () => {};
  const ctx = new AC();
  const src = ctx.createMediaStreamSource(stream);
  const an = ctx.createAnalyser();
  an.fftSize = 512;
  src.connect(an);
  const buf = new Uint8Array(an.fftSize);
  let raf = 0;
  const tick = () => {
    an.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      sum += v * v;
    }
    onLevel(Math.min(1, Math.sqrt(sum / buf.length) * 5));
    raf = requestAnimationFrame(tick);
  };
  tick();
  return () => {
    cancelAnimationFrame(raf);
    try {
      src.disconnect();
      void ctx.close();
    } catch {}
  };
}

function recorderMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported?.(m)) return m;
  }
  return undefined;
}

export class Recorder {
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;

  static supported(): boolean {
    return typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
  }

  async start(maxMs: number, onAutoStop: () => void): Promise<boolean> {
    const stream = await getMic();
    if (!stream) return false;
    this.chunks = [];
    const mimeType = recorderMime();
    try {
      this.rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    } catch {
      return false;
    }
    this.rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    this.rec.start();
    this.timer = setTimeout(onAutoStop, maxMs);
    return true;
  }

  stop(): Promise<Blob | null> {
    if (this.timer) clearTimeout(this.timer);
    const rec = this.rec;
    this.rec = null;
    if (!rec || rec.state === "inactive") return Promise.resolve(null);
    return new Promise((resolve) => {
      rec.onstop = () => {
        const blob = new Blob(this.chunks, { type: rec.mimeType || "audio/webm" });
        this.chunks = [];
        resolve(blob.size > 1200 ? blob : null);
      };
      rec.stop();
    });
  }
}

/** Browser speech recognition, used when the server cannot transcribe. */
export function browserRecognition(lang: Lang): Promise<string | null> {
  const W = window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any };
  const SR = W.SpeechRecognition || W.webkitSpeechRecognition;
  if (!SR) return Promise.resolve(null);
  return new Promise((resolve) => {
    const r = new SR();
    r.lang = spiritFor(lang).bcp47;
    r.interimResults = false;
    r.maxAlternatives = 1;
    let text: string | null = null;
    r.onresult = (e: any) => {
      text = e.results?.[0]?.[0]?.transcript ?? null;
    };
    r.onerror = () => resolve(null);
    r.onend = () => resolve(text);
    try {
      r.start();
    } catch {
      resolve(null);
    }
    setTimeout(() => {
      try {
        r.stop();
      } catch {}
    }, 9000);
    // Some browsers never fire onend when the microphone is blocked: never leave the screen on "Listening".
    setTimeout(() => resolve(text), 11_000);
  });
}

export function hasBrowserRecognition(): boolean {
  const W = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return Boolean(W.SpeechRecognition || W.webkitSpeechRecognition);
}

/* ------------------------------------------------------------------ voice activity */

/**
 * Energy-based voice activity counter. Samples the mic level ten times a second, tracks the room's
 * noise floor, and counts frames that rise clearly above it in the speech band. Every minute it
 * reports seconds of activity. No audio is kept: each frame is reduced to one number and dropped.
 */
export class VoiceActivity {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private flush: ReturnType<typeof setInterval> | null = null;
  private floor = 0.01;
  private activeFrames = 0;
  muted = false;
  level = 0;

  constructor(private onMinute: (seconds: number) => void, private onLevel?: (level: number, active: boolean) => void) {}

  async start(): Promise<boolean> {
    const stream = await getMic();
    if (!stream) return false;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC();
    if (this.ctx.state === "suspended") await this.ctx.resume().catch(() => {});
    const src = this.ctx.createMediaStreamSource(stream);
    const band = this.ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 900; // centre of the speech band
    band.Q.value = 0.7;
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    src.connect(band).connect(this.analyser);
    const buf = new Float32Array(this.analyser.fftSize);
    this.timer = setInterval(() => {
      if (!this.analyser) return;
      this.analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      // Floor falls fast and rises slowly, so steady noise (fridge, fan) becomes the baseline.
      this.floor = rms < this.floor ? rms * 0.5 + this.floor * 0.5 : this.floor * 0.995 + rms * 0.005;
      const active = !this.muted && rms > Math.max(0.006, this.floor * 3);
      if (active) this.activeFrames++;
      this.level = rms;
      this.onLevel?.(Math.min(1, rms * 12), active);
    }, 100);
    this.flush = setInterval(() => this.report(), 60_000);
    return true;
  }

  /** Report now (used by the demo button and on page hide). */
  report() {
    const seconds = Math.round(this.activeFrames / 10);
    this.activeFrames = 0;
    if (seconds > 0) this.onMinute(Math.min(60, seconds));
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    if (this.flush) clearInterval(this.flush);
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.analyser = null;
  }
}
