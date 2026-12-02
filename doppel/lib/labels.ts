// One source for the plate captions that name the organ behind an output, and for the copy line.
// Types only: safe to import from client, server and tests.
import type { Mode } from "./types.ts";
import type { OrganId } from "./organs.ts";

export const COPY_LINE = "drafted with Doppel";

const LABELS: Record<OrganId, Record<Mode, string>> = {
  ear: { model: "II · Ear, transcribe-diarize", offline: "II · Ear, offline, stored transcript" },
  gut: { model: "VII · Gut, chat parser", offline: "VII · Gut, chat parser" },
  memory: { model: "I · Memory, embeddings", offline: "I · Memory, word overlap" },
  tongue: { model: "III · Tongue, stylometry", offline: "III · Tongue, stylometry" },
  mouth: { model: "Written by the Mouth · gpt-5.4-mini", offline: "Written offline by the stand-in" },
  voicebox: { model: "V · Voice box, stock voice, not yours", offline: "V · Voice box, offline, system voice, not yours" },
  nerves: { model: "VI · Heart, live room", offline: "VI · Heart, live room" },
};

export function organLabel(organ: OrganId, mode: Mode = "model"): string {
  return LABELS[organ][mode];
}

/** Appends the copy line on a new line. Trailing whitespace is trimmed first so the line is always last. */
export function withCopyLine(text: string): string {
  return `${text.replace(/\s+$/, "")}\n${COPY_LINE}`;
}

/** Reveal stamps in "Who's real?". The twin is always marked machine-made. */
export function twinStamp(by?: string): string {
  return by ? `the double · ${by}` : "the double · machine-made";
}
export function sitterStamp(name: string): string {
  return `the sitter · ${name}`;
}
