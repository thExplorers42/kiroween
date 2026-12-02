"use client";
// Browser-side calls to the API routes, each wrapped in the organ that does the work.
import type {
  DraftRequest, DraftResponse, EmbedResponse, Twin, TwinBrief, VoiceResponse, TranscribeResponse, StockVoice,
  RoomPublic, CreateRoomResponse,
} from "./types";
import { using, pulse } from "./organs";
import { briefFor } from "./retrieve";
import { computeProfile } from "./style";
import { fallbackDrafts, fallbackVoiceNotes } from "./fallback";
import { likeness } from "./style";
import { DEMO_NAME, DEMO_SAMPLES } from "./seed";

async function post<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const data = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
  if (!r.ok) throw new ApiFail(r.status, (data as { error?: string }).error || `HTTP ${r.status}`);
  return data as T;
}
export class ApiFail extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Embed texts in batches of 96. Returns [] for each batch the model could not do. */
export async function embedAll(texts: string[], onProgress?: (done: number, total: number) => void): Promise<{ vectors: (string | null)[]; mode: "model" | "offline" }> {
  const out: (string | null)[] = new Array(texts.length).fill(null);
  let mode: "model" | "offline" = "model";
  for (let i = 0; i < texts.length; i += 96) {
    const batch = texts.slice(i, i + 96).map((t) => t.slice(0, 600));
    try {
      const res = await using("memory", post<EmbedResponse>("/api/embed", { inputs: batch }));
      if (res.mode === "offline" || res.vectors.length !== batch.length) { mode = "offline"; break; }
      res.vectors.forEach((v, j) => { out[i + j] = v; });
    } catch {
      mode = "offline";
      break;
    }
    onProgress?.(Math.min(texts.length, i + 96), texts.length);
  }
  return { vectors: out, mode };
}

export async function embedOne(text: string): Promise<string | null> {
  try {
    const res = await using("memory", post<EmbedResponse>("/api/embed", { inputs: [text.slice(0, 600)] }));
    return res.vectors[0] ?? null;
  } catch {
    return null;
  }
}

/** Retrieval (Memory) then a brief for the Mouth. */
export async function briefWithMemory(twin: Twin, query: string, k = 14): Promise<TwinBrief> {
  const qv = twin.vectors && Object.keys(twin.vectors).length ? await embedOne(query) : null;
  pulse("tongue", 900);
  try {
    return briefFor(twin, query, qv, k);
  } catch {
    // A corrupt stored vector must not stop drafting: fall back to word matching.
    return briefFor({ ...twin, vectors: undefined }, query, null, k);
  }
}

export type DraftResult = DraftResponse & { brief: TwinBrief };
export async function draft(twin: Twin, incoming: string, opts: { steer?: string; count?: 1 | 3; lengthHint?: number; kind?: "reply" | "answer" } = {}): Promise<DraftResult> {
  const brief = await briefWithMemory(twin, incoming, opts.kind === "answer" ? 20 : 14);
  const req: DraftRequest = { twin: brief, incoming, steer: opts.steer, count: opts.count ?? 3, lengthHint: opts.lengthHint, kind: opts.kind };
  try {
    const res = await using("mouth", post<DraftResponse>("/api/draft", req));
    return { ...res, brief };
  } catch {
    // Network or server failure: the deterministic stand-in runs in the browser.
    pulse("mouth", 900, true);
    const texts = fallbackDrafts(brief, incoming, req.count ?? 3, opts.kind ?? "reply");
    return { drafts: texts.map((text) => ({ text, likeness: likeness(text, twin.profile) })), mode: "offline", brief };
  }
}

export async function describeVoice(twin: Twin): Promise<VoiceResponse> {
  const brief = briefFor(twin, "", null, 20);
  // A spread of 40 of their own messages, so every habit the notes quote can be checked against them.
  const step = Math.max(1, Math.floor(twin.samples.length / 40));
  const samples = twin.samples.filter((x) => x.source !== "voice").filter((_, i) => i % step === 0).slice(0, 40).map((x) => x.text.slice(0, 600));
  try {
    return await using("mouth", post<VoiceResponse>("/api/voice", { twin: brief, samples }));
  } catch {
    return { notes: fallbackVoiceNotes(twin.profile, twin.name), mode: "offline" };
  }
}

export async function transcribe(file: Blob, filename: string): Promise<TranscribeResponse> {
  const fd = new FormData();
  fd.append("file", file, filename);
  return using("ear", (async () => {
    const r = await fetch("/api/transcribe", { method: "POST", body: fd });
    const data = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
    if (!r.ok) throw new ApiFail(r.status, (data as { error?: string }).error || `HTTP ${r.status}`);
    return data as TranscribeResponse;
  })());
}

export type SpeakResult = { kind: "audio"; url: string } | { kind: "offline" };

/** Speak text in a stock voice. Returns an mp3 object URL, or { kind: "offline" } when the voice box fails. */
export async function speak(text: string, voice: StockVoice): Promise<SpeakResult> {
  return using("voicebox", (async () => {
    try {
      const r = await fetch("/api/speak", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: text.slice(0, 600), voice }),
      });
      if (!r.ok) return { kind: "offline" };
      return { kind: "audio", url: URL.createObjectURL(await r.blob()) };
    } catch {
      return { kind: "offline" };
    }
  })());
}

// ---------- rooms ----------
export const rooms = {
  create: (brief: TwinBrief) => using("nerves", post<CreateRoomResponse>("/api/rooms", { twin: brief })),
  get: async (code: string, signal?: AbortSignal): Promise<RoomPublic> => {
    const r = await fetch(`/api/rooms/${code}`, { cache: "no-store", signal });
    const data = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
    if (!r.ok) throw new ApiFail(r.status, (data as { error?: string }).error || `HTTP ${r.status}`);
    return data as RoomPublic;
  },
  join: (code: string, name: string) => using("nerves", post<RoomPublic>(`/api/rooms/${code}/join`, { name })),
  ask: (code: string, asker: string, question: string, askerToken?: string) => using("nerves", post<RoomPublic>(`/api/rooms/${code}/ask`, { asker, question, askerToken })),
  answer: (code: string, hostToken: string, n: number, text: string) =>
    using("nerves", post<RoomPublic>(`/api/rooms/${code}/answer`, { hostToken, n, text })),
  guess: (code: string, n: number, guess: 0 | 1, askerToken?: string) => using("nerves", post<RoomPublic>(`/api/rooms/${code}/guess`, { n, guess, askerToken })),
};

// ---------- the seeded demo twin ----------
let demoTwin: Twin | null = null;
export function getDemoTwin(): Twin {
  if (!demoTwin) {
    demoTwin = {
      id: "demo-mara",
      name: DEMO_NAME,
      createdAt: 0,
      samples: DEMO_SAMPLES,
      profile: computeProfile(DEMO_SAMPLES),
      demo: true,
    };
  }
  return demoTwin;
}
