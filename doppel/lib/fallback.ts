// Deterministic drafts "in your voice" when no model is reachable.
// Skeleton reply per intent, restyled with the person's own numbers and phrases.

import type { StyleProfile, TwinBrief } from "./types.ts";
import { lexicalScore } from "./retrieve.ts";

type Intent = "open" | "thanks" | "sad" | "news" | "invite" | "greeting" | "yesno" | "question" | "generic";

// Optional short lead-in that does not change the question ("ok so", "hey,", "be honest,").
const LEADIN = "(?:(?:ok|okay|so|hey|yo|ooh|wait|quick question|be honest|honestly|tell me|ngl|but|and|also)[,:]?\\s+){0,3}";
const SECOND_PERSON = /\b(you|your|yours|you're|you've|you'd|you'll|u|ur)\b/;

// A personal or open-ended question addressed to the person ("describe your perfect sunday").
function isOpenQuestion(t: string): boolean {
  if (new RegExp(`^${LEADIN}(describe|rate|tell me about)\\b`).test(t)) return true;
  if (!SECOND_PERSON.test(t)) return false;
  return (
    new RegExp(`^${LEADIN}(what|which|who|where|when|how)\\b`).test(t) ||
    new RegExp(`^${LEADIN}your\\s+\\S+`).test(t) ||
    /^if you (could|had|were)\b/.test(t) ||
    /,\s*(what|which|who|where)\??$/.test(t)
  );
}

function proposesJointPlan(t: string): boolean {
  return (
    /\b(wanna|want to|down to|down for|let's|lets|come over|join us|hang out|are (you|u) around|you free|free (tonight|tomorrow|later|this))\b/.test(t) ||
    /\b(we|us|our)\b/.test(t)
  );
}

// Lowest lexicalScore(incoming, example.text) at which an example counts as an answer to an open question.
// Calibrated on Mara's seed corpus: question words ("what", "did", "time") alone push unrelated examples up to
// 0.43 against FRIEND_QUESTIONS and SOLO_ROUNDS, while real topical overlap scores 0.51 to 0.82. 0.45 is the
// same bar as context reuse, leaves a 0.02 margin over the noise, and reuses nothing unrelated for Mara.
const OPEN_REUSE_MIN = 0.45;

function classify(raw: string): Intent {
  const t = raw.toLowerCase().trim();
  const q = t.includes("?");
  if (/\b(thanks|thank you|thx|ty|tysm|appreciate it|appreciate you)\b/.test(t)) return "thanks";
  if (isOpenQuestion(t) && !proposesJointPlan(t)) return "open";
  if (
    /\b(sad|miss (you|u|him|her|them)|tired|exhausted|stressed|anxious|upset|crying|cried|rough|bad day|awful|terrible|sick|broke up|breakup|lonely|depressed|died|passed away|lost my|hurts|hate my|worst)\b/.test(
      t,
    )
  )
    return "sad";
  if (
    /\b(wanna|want to|down to|down for|free (tonight|tomorrow|later|this|on)|dinner|drinks|lunch|coffee|brunch|come over|join us|hang out|hangout|plans|are (you|u) around|this weekend|tonight|movie night|party)\b/.test(
      t,
    ) &&
    (q || /\b(let's|lets|wanna|come)\b/.test(t))
  )
    return "invite";
  if (/\b(guess what|got the job|engaged|promoted|promotion|passed|we did it|finally|news|i got|got in|accepted|won)\b/.test(t) || /!{2,}/.test(t))
    return "news";
  if (/^(hi+|hey+|hello|yo+|sup|hiya|good morning|morning|gm|heyy+)\b/.test(t) && t.split(/\s+/).length <= 5)
    return "greeting";
  if (q && /^(are|is|do|does|did|can|could|will|would|have|has|should|shall|were|was|u|you|r u|ru)\b/.test(t))
    return "yesno";
  if (q) return "question";
  return "generic";
}

// Clauses, kept in order until the reply is near the person's usual length.
const BANK: Record<Intent, string[][]> = {
  open: [
    ["Honestly", "it depends on the day"],
    ["Hmm hard one", "give me a sec"],
    ["Ok I don't know", "ask me again later"],
    ["Honestly I'd have to think", "too many options"],
    ["Ooh good one", "let me think"],
    ["Hmm", "I'd say it changes a lot"],
    ["Not sure honestly", "I need a minute"],
    ["Wait", "that's a hard one"],
  ],
  yesno: [
    ["Yes", "I think so"],
    ["Yeah for sure", "why?"],
    ["Hmm maybe", "let me check and get back to you"],
    ["Honestly no", "not this time"],
    ["I don't know yet", "I'll tell you later"],
    ["Probably yes", "I'm {adv} sure"],
  ],
  invite: [
    ["Yes I'm in", "what time?"],
    ["Ooh I'd love to", "where are we going?"],
    ["I'm {adv} down", "send me the details"],
    ["Can't tonight", "I'm so tired", "another day?"],
    ["Maybe", "let me see how I feel later"],
    ["Going to try to make it", "I'll text you"],
  ],
  sad: [
    ["Oh no", "I'm so sorry", "do you want to talk?"],
    ["That's {adv} awful", "I'm here for you"],
    ["Sending you so much love", "call me if you want"],
    ["Ugh I'm sorry", "want me to come over?"],
    ["That sucks", "you don't deserve that"],
  ],
  news: [
    ["Wait what", "that's {adv} amazing"],
    ["No way", "congrats!!"],
    ["Omg", "I'm so happy for you"],
    ["Stop that's huge", "tell me everything"],
    ["Yay", "you deserve it so much"],
  ],
  thanks: [
    ["Of course", "any time"],
    ["No worries at all"],
    ["Happy to help", "seriously"],
    ["Always", "you'd do the same for me"],
  ],
  greeting: [
    ["Hey", "how are you?"],
    ["Hiii", "what's up?"],
    ["Hey you", "what are you up to?"],
    ["Hello", "how's your day going?"],
  ],
  question: [
    ["Good question", "I'm not sure"],
    ["Honestly I don't know", "what do you think?"],
    ["Let me think about it", "I'll tell you later"],
    ["Hmm", "depends on the day"],
  ],
  generic: [
    ["Okay", "sounds good"],
    ["Wait really?"],
    ["Haha that's {adv} funny"],
    ["Yeah I get that"],
    ["Fair enough", "we'll see"],
    ["Oh nice", "tell me more"],
  ],
};

function fnv(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const INTERJECTIONS = new Set(
  "ok okay okk k kk wait omg yeah yea ya yes no nah oh ah aw aww ugh hmm honestly ngl tbh literally so well also yo hey sure bro dude babe girl damn wow ooh oop lowkey fr idk".split(
    " ",
  ),
);
const ADVERBS = /^(?:\w+ly|lowkey|highkey|deadass|fr|so|super|kinda)$/;

function has(p: StyleProfile, term: string): boolean {
  return p.shorthand.some((s) => s.term === term);
}

function words(s: string): number {
  return (s.match(/[\p{L}\p{N}']+/gu) ?? []).length;
}

function assemble(clauses: string[], target: number): string {
  let out = "";
  let n = 0;
  for (const c of clauses) {
    if (out && n >= target * 0.85) break;
    if (out) out += /[?!.]$/.test(out) ? " " : ". ";
    out += c;
    n += words(c);
  }
  return /[?!.]$/.test(out) ? out : out + ".";
}

function restyle(text: string, p: StyleProfile, intent: Intent, rng: () => number): string {
  let s = text;

  // intensifier slot
  const adv = p.signatureWords.find((w) => ADVERBS.test(w.term))?.term ?? "so";
  s = s.replace(/\{adv\}/g, adv);

  // shorthand swaps
  const yesWord = ["yeah", "yea", "ya", "yep", "yup"].find((w) => has(p, w));
  const swaps: [RegExp, string, boolean][] = [
    [/\bI don't know\b/gi, "idk", has(p, "idk")],
    [/\bgoing to\b/gi, "gonna", has(p, "gonna")],
    [/\bwant to\b/gi, "wanna", has(p, "wanna")],
    [/\bright now\b/gi, "rn", has(p, "rn")],
    [/\bplease\b/gi, has(p, "plz") ? "plz" : "pls", has(p, "pls") || has(p, "plz")],
    [/\bthanks\b/gi, "thx", has(p, "thx")],
    [/\bbecause\b/gi, has(p, "cuz") ? "cuz" : "bc", has(p, "bc") || has(p, "cuz")],
    [/\bkind of\b/gi, "kinda", has(p, "kinda")],
    [/\babout\b/gi, "abt", has(p, "abt")],
    [/\bsomething\b/gi, "smth", has(p, "smth")],
    [/\bOmg\b/g, "omg", has(p, "omg")],
    [/\b(your|you're)\b/gi, "ur", has(p, "ur")],
    [/\byou\b/gi, "u", has(p, "u")],
    [/\bOkay\b/gi, has(p, "k") && !has(p, "ok") ? "k" : "ok", has(p, "ok") || has(p, "k")],
    [/\b(Yeah|Yes)\b/g, yesWord ? yesWord[0].toUpperCase() + yesWord.slice(1) : "$1", !!yesWord],
    [/\b(Honestly) no\b/g, "Nah", has(p, "nah")],
  ];
  for (const [re, to, on] of swaps) if (on) s = s.replace(re, to);

  // laugh
  const laugh = p.laughs[0]?.term;
  const laughRate = Math.min(0.85, p.laughs.reduce((a, l) => a + l.count, 0) / Math.max(1, p.sampleCount));
  if (laugh) s = s.replace(/\bhaha\b/gi, laugh);
  else s = s.replace(/\bhaha\s*/gi, "");
  if (laugh && intent !== "sad" && !s.toLowerCase().includes(laugh) && rng() < laughRate * 0.8) {
    s = rng() < 0.5 ? `${laugh} ${s}` : s.replace(/[.]?$/, "") + ` ${laugh}`;
  }

  // opener
  const openers = p.openers.map((o) => o.term).filter((o) => INTERJECTIONS.has(o) || p.laughs.some((l) => l.term === o));
  if (openers.length && intent !== "sad" && rng() < 0.3) {
    const o = openers[Math.floor(rng() * Math.min(3, openers.length))];
    if (!s.toLowerCase().startsWith(o)) s = `${o} ${s[0].toLowerCase()}${s.slice(1)}`;
  }

  // signature phrase, occasionally, as a closing clause
  const phrase = p.signaturePhrases.find((x) => x.count >= 3)?.term;
  if (phrase && (intent === "generic" || intent === "news") && rng() < 0.15 && !s.toLowerCase().includes(phrase)) {
    s = s.replace(/[.]?$/, "") + `, ${phrase}`;
  }

  // stretched letters
  if (p.stretchRate > 0.02 && rng() < Math.min(0.6, p.stretchRate * 7)) {
    s = s.replace(/\b(so|no|yes|omg|love|yay|oh|ugh|ok|hi|hey|wait|stop|okay)\b/i, (w) => w + w[w.length - 1].repeat(2));
  }

  // punctuation
  if (p.exclaimRate < 0.08) s = s.replace(/!+/g, "");
  else if (p.exclaimRate > 0.4 && intent !== "sad" && !s.includes("!")) s = s.replace(/[.]?$/, "!");
  if (p.questionRate < 0.05) s = s.replace(/\?+/g, "");
  if (p.periodEndRate < 0.3) s = s.replace(/\.(\s+)/g, (_m, sp: string) => (rng() < 0.5 ? "\n" : sp.length ? " " : ""));
  if (rng() >= p.periodEndRate) s = s.replace(/\.\s*$/, "");
  if (p.ellipsisRate > 0.25 && rng() < p.ellipsisRate) s = s.replace(/[.]?$/, "...");

  // emoji
  if (p.topEmoji.length && rng() < p.emojiRate) {
    const e = p.topEmoji[Math.floor(rng() * Math.min(3, p.topEmoji.length))].term;
    s = s.trimEnd() + " " + e;
  }

  // casing
  if (p.lowercaseRate > 0.6) s = s.toLowerCase();
  else if (p.lowercaseIRate > 0.6) s = s.replace(/\bI\b/g, "i");

  return s
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\s+([,?!])/g, "$1")
    .trim();
}

export function fallbackDrafts(brief: TwinBrief, incoming: string, n: number): string[] {
  const p = brief.profile;
  const intent = classify(incoming);
  const rng = mulberry32(fnv(incoming.trim().toLowerCase() + "\u0000" + brief.name));
  const target = Math.max(2, Math.min(25, p.avgWords || 7));
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (t: string) => {
    const key = t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    if (!t || seen.has(key) || out.length >= n) return;
    seen.add(key);
    out.push(t);
  };

  // "Something you actually said": a past reply whose context is close to this message.
  const reuse = brief.examples
    .filter((e) => e.context && e.text.length <= 240)
    .map((e) => ({ e, s: lexicalScore(incoming, e.context!) }))
    .filter((x) => x.s >= 0.45)
    .sort((a, b) => b.s - a.s);
  if (reuse.length) push(reuse[0].e.text.trim());

  // Open question: the closest thing the person already said about it, verbatim.
  if (intent === "open") {
    const own = brief.examples
      .filter((e) => e.text.length <= 240)
      .map((e) => ({ e, s: lexicalScore(incoming, e.text) }))
      .filter((x) => x.s >= OPEN_REUSE_MIN)
      .sort((a, b) => b.s - a.s || (a.e.text < b.e.text ? -1 : a.e.text > b.e.text ? 1 : 0));
    if (own.length) push(own[0].e.text.trim());
  }

  const banks = intent === "open" ? [BANK.open] : [BANK[intent], ...(intent === "generic" ? [] : [BANK.generic])];
  const start = Math.floor(rng() * BANK[intent].length);
  let tries = 0;
  for (const bank of banks) {
    for (let i = 0; i < bank.length && out.length < n; i++) {
      const sk = bank[(start + i) % bank.length];
      push(restyle(assemble(sk, target), p, intent, rng));
      tries++;
    }
  }
  // Pathological n: vary the restyle until distinct.
  while (out.length < n && tries < 200) {
    const bank = banks[tries % banks.length];
    const sk = bank[Math.floor(rng() * bank.length)];
    push(restyle(assemble(sk, target + (tries % 7)), p, intent, rng));
    tries++;
  }
  return out;
}

export function fallbackVoiceNotes(profile: StyleProfile, name: string): string {
  const p = profile;
  if (!p.sampleCount) return "Not enough writing yet to describe a voice.";
  const who = name.trim() || "They";
  const s: string[] = [];

  const casing =
    p.lowercaseRate > 0.7
      ? "writes almost entirely in lowercase"
      : p.lowercaseRate > 0.35
        ? "mixes lowercase with normal capitals"
        : "uses normal capitalisation";
  const period =
    p.periodEndRate < 0.15
      ? "rarely ends with a period"
      : p.periodEndRate > 0.5
        ? "usually ends with a period"
        : "sometimes ends with a period";
  s.push(`${who} ${casing} and ${period}.`);

  const avg = Math.round(p.avgWords);
  const len =
    p.avgWords < 9
      ? `Short bursts, about ${avg} words`
      : p.avgWords < 20
        ? `Medium-length messages, about ${avg} words`
        : `Long messages, about ${avg} words`;
  const extras: string[] = [];
  if (p.exclaimRate > 0.3) extras.push("lots of exclamation marks");
  if (p.questionRate > 0.35) extras.push("asks a lot of questions");
  if (p.ellipsisRate > 0.2) extras.push("trails off with ...");
  if (p.stretchRate > 0.02) extras.push("stretches words");
  s.push(`${len}${extras.length ? ", " + extras.join(", ") : ""}.`);

  const bits: string[] = [];
  if (p.laughs[0]) bits.push(`laughs with '${p.laughs[0].term}'`);
  const lean = [
    ...p.topEmoji.slice(0, 2).map((e) => e.term),
    ...p.signatureWords.slice(0, 2).map((w) => `'${w.term}'`),
  ];
  if (lean.length) bits.push(`leans on ${lean.slice(0, -1).join(", ")}${lean.length > 1 ? " and " : ""}${lean[lean.length - 1]}`);
  const sh = p.shorthand.filter((x) => x.count >= 2 && !["ok", "yeah", "okay"].includes(x.term)).slice(0, 3);
  if (sh.length) bits.push(`shorthand like ${sh.map((x) => `'${x.term}'`).join(", ")}`);
  if (bits.length) {
    const t = bits.join(", ");
    s.push(t[0].toUpperCase() + t.slice(1) + ".");
  }
  return s.join(" ");
}
