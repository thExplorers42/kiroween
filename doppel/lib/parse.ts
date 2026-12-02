// WhatsApp export and plain-text parsing. Pure TypeScript, browser + Node.

import type { Sample } from "./types.ts";

export type ParsedChat = {
  senders: { name: string; count: number }[];
  messages: { sender: string; text: string; at?: number }[];
};

// [12/03/2024, 21:14:05] Name: msg   |   12/03/2024, 21:14 - Name: msg   |   12.03.24, 9:14 PM - ...
const HEADER_RE =
  /^\[?(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([AaPp]\.?\s?[Mm]\.?)?\s*(?:\]\s*|[-–]\s+)(.*)$/;

const SYSTEM_RES = [
  /messages and calls are end-to-end encrypted/i,
  /^<media omitted>$/i,
  /^(image|video|audio|sticker|gif|document|contact card|photo) omitted$/i,
  /^<attached: .*>$/i,
  /^this message was deleted\.?$/i,
  /^you deleted this message\.?$/i,
  /^missed (voice|video|group voice|group video) call/i,
  /^(voice|video) call(, .*)?$/i,
  /^null$/i,
  /^waiting for this message/i,
  /^this message was edited$/i,
  /^location: https?:\/\//i,
  /^live location shared$/i,
  /^poll:$/i,
];

const INVISIBLE_RE = /[‎‏‪-‮⁦-⁩﻿]/g;

function clean(line: string): string {
  return line.replace(INVISIBLE_RE, "").replace(/[  ]/g, " ");
}

function isSystem(text: string): boolean {
  const t = text.trim();
  return t.length === 0 || SYSTEM_RES.some((re) => re.test(t));
}

type Header = { a: number; b: number; c: number; h: number; m: number; s: number; ampm?: string; rest: string };

function matchHeader(line: string): Header | null {
  const m = HEADER_RE.exec(line);
  if (!m) return null;
  return {
    a: +m[1],
    b: +m[2],
    c: +m[3],
    h: +m[4],
    m: +m[5],
    s: m[6] ? +m[6] : 0,
    ampm: m[7]?.replace(/[.\s]/g, "").toLowerCase(),
    rest: m[8],
  };
}

export function looksLikeWhatsApp(raw: string): boolean {
  const lines = raw.split(/\r?\n/).slice(0, 60).map(clean);
  let hits = 0;
  for (const l of lines) if (matchHeader(l)) hits++;
  return hits >= 2 || (hits >= 1 && lines.filter((l) => l.trim()).length <= 2);
}

export function parseWhatsApp(raw: string): ParsedChat {
  const lines = raw.split(/\r?\n/).map(clean);
  const entries: { h: Header; text: string[] }[] = [];
  for (const line of lines) {
    const h = matchHeader(line);
    if (h) entries.push({ h, text: [h.rest] });
    else if (entries.length) entries[entries.length - 1].text.push(line);
  }

  // Date order: year-first, else day/month vs month/day decided from the data (default day first).
  let dayFirst = true;
  const yearFirst = entries.some((e) => e.h.a > 31);
  if (!yearFirst) {
    if (entries.some((e) => e.h.b > 12)) dayFirst = false;
    if (entries.some((e) => e.h.a > 12)) dayFirst = true;
  }

  const messages: ParsedChat["messages"] = [];
  const counts = new Map<string, number>();
  for (const { h, text } of entries) {
    const full = text.join("\n");
    const idx = full.indexOf(": ");
    if (idx <= 0) continue; // system line without sender ("X created group", encryption notice)
    const sender = full.slice(0, idx).trim();
    let body = full
      .slice(idx + 2)
      .replace(/\s*<This message was edited>\s*$/i, "")
      .trim();
    if (!sender || isSystem(body)) continue;
    body = body.replace(/\n{3,}/g, "\n\n");

    let y: number, mo: number, d: number;
    if (yearFirst) [y, mo, d] = [h.a, h.b, h.c];
    else if (dayFirst) [d, mo, y] = [h.a, h.b, h.c];
    else [mo, d, y] = [h.a, h.b, h.c];
    if (y < 100) y += 2000;
    let hour = h.h;
    if (h.ampm?.startsWith("p") && hour < 12) hour += 12;
    if (h.ampm?.startsWith("a") && hour === 12) hour = 0;
    const at = new Date(y, mo - 1, d, hour, h.m, h.s).getTime();

    messages.push(Number.isFinite(at) ? { sender, text: body, at } : { sender, text: body });
    counts.set(sender, (counts.get(sender) ?? 0) + 1);
  }

  const senders = [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : 1));
  return { senders, messages };
}

/** FNV-1a 32-bit, base36. */
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

const CONTEXT_GAP_MS = 12 * 60 * 60 * 1000;
const MAX_CONTEXT = 280;

export function samplesFromChat(chat: ParsedChat, me: string): Sample[] {
  const out: Sample[] = [];
  const msgs = chat.messages;
  for (let i = 0; i < msgs.length; i++) {
    const m = msgs[i];
    if (m.sender !== me) continue;
    // Walk back over my own burst, then collect the others' block before it.
    let j = i - 1;
    let burstStart = m;
    while (j >= 0 && msgs[j].sender === me) burstStart = msgs[j--];
    const ctx: string[] = [];
    let len = 0;
    let prevAt = burstStart.at;
    while (j >= 0 && msgs[j].sender !== me) {
      const o = msgs[j];
      if (prevAt !== undefined && o.at !== undefined && prevAt - o.at > CONTEXT_GAP_MS) break;
      if (len + o.text.length > MAX_CONTEXT && ctx.length) break;
      ctx.unshift(o.text);
      len += o.text.length + 1;
      prevAt = o.at;
      j--;
    }
    let context = ctx.join("\n");
    if (context.length > MAX_CONTEXT) context = context.slice(context.length - MAX_CONTEXT);
    const s: Sample = { id: "w" + hash(m.text + "\u0000" + i), text: m.text, source: "whatsapp" };
    if (context) s.context = context;
    if (m.at !== undefined) s.at = m.at;
    out.push(s);
  }
  return out;
}

const MAX_SAMPLE = 1200;

export function samplesFromPlain(raw: string, source: Sample["source"]): Sample[] {
  const paragraphs = raw
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((p) =>
      p
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
    )
    .filter((p) => p.length);

  const texts: string[] = [];
  for (const lines of paragraphs) {
    const avgLen = lines.reduce((a, l) => a + l.length, 0) / lines.length;
    const body = lines.slice(0, -1);
    const bodyLen = body.reduce((a, l) => a + l.length, 0) / Math.max(1, body.length);
    const prose =
      lines.length > 1 &&
      bodyLen >= 45 &&
      // a wrapped paragraph: most lines do not end a sentence
      body.filter((l) => !/[.!?…:"')]$/.test(l)).length >= body.length / 2;
    const longProse = lines.length > 1 && avgLen >= 80;
    if (prose || longProse) texts.push(lines.join(" "));
    else texts.push(...lines);
  }

  const seen = new Set<string>();
  const out: Sample[] = [];
  texts.forEach((t, i) => {
    const text = t.replace(/[ \t]+/g, " ").trim().slice(0, MAX_SAMPLE).trim();
    if (!text || seen.has(text)) return;
    seen.add(text);
    out.push({ id: "p" + hash(text + "\u0000" + i), text, source });
  });
  return out;
}

export function newId(): string {
  const bytes = new Uint8Array(8);
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  const alphabet = "0123456789abcdefghijklmnopqrstuvwxyz";
  let s = "";
  for (const b of bytes) s += alphabet[b % 36];
  return s + Date.now().toString(36).slice(-3);
}
