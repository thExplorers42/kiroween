// Deterministic stylometry: StyleProfile computation and likeness() scoring.
// Pure TypeScript, runs in the browser and in Node. No dependencies.

import type { Ranked, Sample, StyleProfile } from "./types.ts";

// ---------- shared text helpers (also used by fallback.ts / retrieve.ts) ----------

const URL_RE = /https?:\/\/\S+|www\.\S+/gi;
const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu;
const EMOJI_RE =
  /\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})*(?:‍\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})*)*/gu;
const STRETCH_RE = /(\p{L})\1\1/u;
const STANDALONE_I_RE = /(?:^|[^\p{L}\p{N}'’])([iI])(?=$|[^\p{L}\p{N}])/gu;

/** Lowercased word tokens, URLs removed, curly apostrophes normalised. */
export function tokenize(text: string): string[] {
  const clean = text.replace(URL_RE, " ");
  const out: string[] = [];
  for (const m of clean.matchAll(WORD_RE)) out.push(m[0].toLowerCase().replace(/’/g, "'"));
  return out;
}

/** Emoji graphemes found in text (ZWJ sequences and skin tones kept together). */
export function extractEmoji(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(EMOJI_RE)) {
    // ©, ®, ™ are Extended_Pictographic but read as text, not emoji.
    if (/^[©®™]$/.test(m[0])) continue;
    out.push(m[0]);
  }
  return out;
}

const LAUGH_RES = [
  /^a?(?:ha){2,}h?$/,
  /^hah?$/,
  /^(?:ah){2,}a?h?$/,
  /^(?:he){2,}h?$/,
  /^lo+l+[sz]?$/,
  /^lmf?a+o+$/,
  /^(?:ja){2,}j?$/,
  /^k{4,}$/,
  /^xd+$/,
  /^rofl$/,
];
export function isLaugh(token: string): boolean {
  return LAUGH_RES.some((re) => re.test(token));
}

export const SHORTHAND = new Set(
  (
    "u ur tbh idk rn ngl imo imho btw omg omw pls plz thx ty k kk ok okk okay gonna wanna gotta kinda sorta " +
    "ya yea yeah yep yup nah nope bc cuz coz abt w smth sth tho thru prob def obv jk fr ily idc tmr tmrw tn " +
    "bday b4 nvm wyd hbu wbu lmk fyi asap ppl msg srsly ofc hmu irl iykyk"
  ).split(" "),
);

// Roughly frequency-ordered common English (written + conversational). Rank = index + 1.
const COMMON_WORDS = `the i to and a you of it is that in my me for be on have so not this but do with
just was are what at like it's i'm can if get all your no we they he she will know about up one don't
or out there go oh yeah how good that's an now think love really then would time from want when
there's lol ok okay too her him his them our us who why where been some more see right had did got
going because by im were here as well also back much people day well make say said tell sorry thanks
thank yes something way thing things only even still need very over could should take let come
any first last into after again never always other than its which their those these new great nice
feel sure work little lot bit maybe being home today tomorrow tonight night week weekend morning
yesterday look looks better best bad long same next off down before around through actually pretty
mean probably every many most own fine life man guys guy girl friend friends hope happy fun cool
wait call talk text send told give went made gonna wanna kind sounds sound food eat dinner lunch
coffee drink school class house place year years old big small hey hi hello sleep tired hard keep
start stop try trying help find put done doing having getting coming makes made such few both each
everything nothing anything someone everyone anyone already soon later ever since though while
until without also enough else yet almost quite rather such whole sure real true wrong mean watch
play read write live leave stay move run walk open close buy pay money car phone game show movie
music song book job family mom dad sister brother kids baby dog cat party birthday weather rain
cold hot first second three two four five hour hours minutes min wow omg haha god damn shit fuck
fucking literally honestly totally definitely seriously basically exactly probably absolutely
super amazing awesome beautiful funny crazy weird cute sad glad excited busy free late early
ready able easy different important full hungry sick welcome thought thinking believe understand
remember forget forgot heard hear seen saw looking feeling sorry miss guess hate wish hope means
point problem question idea story part case fact world city town country room door bed water
office meeting plan plans trip travel stuff anyway though yet please yep nope nah sure alright
whatever though yo bro dude babe man`;

const RANK = new Map<string, number>();
COMMON_WORDS.split(/\s+/)
  .filter(Boolean)
  .forEach((w, i) => {
    if (!RANK.has(w)) RANK.set(w, i + 1);
  });

export const STOPWORDS = new Set([
  ...COMMON_WORDS.split(/\s+/).filter(Boolean).slice(0, 110),
  ..."a an the and or but if of to in on at by for with from as is am are was were be been being it its this that these those i me my mine you your yours he him his she her hers we us our they them their what which who whom whose do does did doing have has had having not no so than too very can will would should could just don't i'm it's that's i'll i've i'd you're we're they're isn't aren't wasn't didn't doesn't can't won't there".split(
    " ",
  ),
]);

function expectedShare(word: string): number {
  const r = RANK.get(word) ?? 3000;
  return 0.06 / r;
}

const round = (x: number, d = 3) => {
  const f = 10 ** d;
  return Math.round(x * f) / f;
};

function topRanked(counts: Map<string, number>, n: number, min = 1): Ranked[] {
  return [...counts.entries()]
    .filter(([, c]) => c >= min)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, n)
    .map(([term, count]) => ({ term, count }));
}

function bump(m: Map<string, number>, k: string, by = 1) {
  m.set(k, (m.get(k) ?? 0) + by);
}

/** Per-text features shared by computeProfile and likeness. */
type Features = {
  tokens: string[];
  words: number;
  lowercase: boolean;
  hasLetters: boolean;
  endsPeriod: boolean;
  exclaim: boolean;
  question: boolean;
  ellipsis: boolean;
  emoji: string[];
  laughs: string[];
  shorthand: string[];
  stretched: number;
  /** true = lowercase standalone i dominates, false = uppercase, null = none present. */
  iLower: boolean | null;
};

function features(text: string): Features {
  const tokens = tokenize(text);
  const hasLetters = /\p{L}/u.test(text);
  let lowerI = 0;
  let upperI = 0;
  for (const m of text.matchAll(STANDALONE_I_RE)) {
    if (m[1] === "i") lowerI++;
    else upperI++;
  }
  const stripped = text
    .replace(EMOJI_RE, "")
    .replace(/[\s"'’)\]]+$/u, "")
    .trimEnd();
  return {
    tokens,
    words: tokens.length,
    lowercase: !/\p{Lu}/u.test(text),
    hasLetters,
    endsPeriod: /[^.]\.$/.test(stripped) || stripped === ".",
    exclaim: text.includes("!"),
    question: text.includes("?"),
    ellipsis: /\.\.\.|…/.test(text),
    emoji: extractEmoji(text),
    laughs: tokens.filter(isLaugh),
    shorthand: tokens.filter((t) => SHORTHAND.has(t)),
    stretched: tokens.filter((t) => STRETCH_RE.test(t) && !/^\d+$/.test(t)).length,
    iLower: lowerI + upperI === 0 ? null : lowerI >= upperI,
  };
}

/** Clauses of lowercased tokens, for n-grams (do not cross sentence punctuation). */
function clauses(text: string): string[][] {
  return text
    .replace(URL_RE, " ")
    .split(/[.!?\n,;:()…]+/)
    .map(tokenize)
    .filter((c) => c.length > 0);
}

export function emptyProfile(): StyleProfile {
  return {
    version: 1,
    sampleCount: 0,
    wordCount: 0,
    avgWords: 0,
    stdWords: 0,
    lengthBuckets: [0, 0, 0, 0, 0],
    lowercaseRate: 0,
    periodEndRate: 0,
    exclaimRate: 0,
    questionRate: 0,
    ellipsisRate: 0,
    emojiRate: 0,
    topEmoji: [],
    signatureWords: [],
    signaturePhrases: [],
    laughs: [],
    shorthand: [],
    openers: [],
    lowercaseIRate: 0,
    stretchRate: 0,
  };
}

function bucketOf(words: number): number {
  if (words <= 3) return 0;
  if (words <= 7) return 1;
  if (words <= 15) return 2;
  if (words <= 30) return 3;
  return 4;
}

export function computeProfile(samples: Sample[]): StyleProfile {
  const items = samples.map((s) => ({ text: s.text.trim(), voice: s.source === "voice" })).filter((x) => x.text.length > 0);
  const texts = items.map((x) => x.text);
  const p = emptyProfile();
  if (texts.length === 0) return p;
  const n = texts.length;
  // Transcribed speech has the transcriber's casing and punctuation, not yours.
  // Surface habits come from typed messages only (unless there are none).
  const surfaceFromAll = items.every((x) => x.voice);
  let ns = 0;

  const wordCounts: number[] = [];
  let lower = 0,
    period = 0,
    excl = 0,
    ques = 0,
    ell = 0,
    emo = 0,
    iMsgs = 0,
    iLowerMsgs = 0,
    stretched = 0,
    letterWords = 0;
  const emojiC = new Map<string, number>();
  const wordC = new Map<string, number>();
  const laughC = new Map<string, number>();
  const shortC = new Map<string, number>();
  const openC = new Map<string, number>();
  const gramC = new Map<string, number>();

  for (const { text, voice } of items) {
    const f = features(text);
    wordCounts.push(f.words);
    p.lengthBuckets[bucketOf(f.words)]++;
    for (const t of f.tokens) bump(wordC, t);
    if (voice && !surfaceFromAll) continue;
    ns++;
    if (f.lowercase) lower++;
    if (f.endsPeriod) period++;
    if (f.exclaim) excl++;
    if (f.question) ques++;
    if (f.ellipsis) ell++;
    if (f.emoji.length) emo++;
    for (const e of f.emoji) bump(emojiC, e);
    if (f.iLower !== null) {
      iMsgs++;
      if (f.iLower) iLowerMsgs++;
    }
    stretched += f.stretched;
    letterWords += f.tokens.filter((t) => /\p{L}/u.test(t)).length;
    for (const l of f.laughs) bump(laughC, l);
    for (const s of f.shorthand) bump(shortC, s);
    if (f.tokens.length) bump(openC, f.tokens[0]);
    for (const c of clauses(text)) {
      for (const len of [2, 3]) {
        for (let i = 0; i + len <= c.length; i++) {
          const g = c.slice(i, i + len);
          if (g.every((w) => STOPWORDS.has(w))) continue;
          if (g.some((w) => /^\d+$/.test(w))) continue;
          if (new Set(g).size === 1) continue;
          bump(gramC, g.join(" "));
        }
      }
    }
  }

  const total = wordCounts.reduce((a, b) => a + b, 0);
  const avg = total / n;
  const variance = wordCounts.reduce((a, b) => a + (b - avg) ** 2, 0) / n;

  // Signature words: overuse relative to expected English frequency.
  const scored: { term: string; count: number; score: number }[] = [];
  for (const [w, c] of wordC) {
    if (c < 2 || w.length < 2) continue;
    if (STOPWORDS.has(w) || /\d/.test(w) || isLaugh(w) || SHORTHAND.has(w)) continue;
    const expected = expectedShare(w) * total;
    const score = c * Math.log(c / (expected + 0.5));
    if (score > 0) scored.push({ term: w, count: c, score });
  }
  scored.sort((a, b) => b.score - a.score || (a.term < b.term ? -1 : 1));

  // Signature phrases: drop a bigram when a trigram containing it has the same count.
  const grams = [...gramC.entries()].filter(([, c]) => c >= 2);
  const tris = grams.filter(([g]) => g.split(" ").length === 3);
  const phrases = grams.filter(([g, c]) => {
    if (g.split(" ").length === 3) return true;
    return !tris.some(([t, tc]) => tc === c && ` ${t} `.includes(` ${g} `));
  });
  phrases.sort(
    (a, b) => b[1] - a[1] || b[0].split(" ").length - a[0].split(" ").length || (a[0] < b[0] ? -1 : 1),
  );

  p.sampleCount = n;
  p.wordCount = total;
  p.avgWords = round(avg, 2);
  p.stdWords = round(Math.sqrt(variance), 2);
  const m = Math.max(1, ns);
  p.lowercaseRate = round(lower / m);
  p.periodEndRate = round(period / m);
  p.exclaimRate = round(excl / m);
  p.questionRate = round(ques / m);
  p.ellipsisRate = round(ell / m);
  p.emojiRate = round(emo / m);
  p.topEmoji = topRanked(emojiC, 8);
  p.signatureWords = scored.slice(0, 12).map(({ term, count }) => ({ term, count }));
  p.signaturePhrases = phrases.slice(0, 10).map(([term, count]) => ({ term, count }));
  p.laughs = topRanked(laughC, 6);
  p.shorthand = topRanked(shortC, 12);
  p.openers = topRanked(openC, 8, n >= 12 ? 2 : 1);
  p.lowercaseIRate = iMsgs ? round(iLowerMsgs / iMsgs) : 0;
  p.stretchRate = letterWords ? round(stretched / letterWords, 4) : 0;
  return p;
}

// ---------- likeness ----------

/** Score of observing `x` for a binary trait the person shows with rate p; the likelier outcome scores 1. */
function binScore(x: boolean, p: number): number {
  const q = Math.min(0.98, Math.max(0.02, p));
  const s = x ? q : 1 - q;
  return Math.pow(s / Math.max(q, 1 - q), 0.6);
}

const EXPANSIONS: [string, RegExp][] = [
  ["u", /\byou\b/i],
  ["ur", /\b(your|you're)\b/i],
  ["idk", /\bi (don't|do not) know\b/i],
  ["rn", /\bright now\b/i],
  ["gonna", /\bgoing to\b/i],
  ["wanna", /\bwant to\b/i],
  ["pls", /\bplease\b/i],
  ["plz", /\bplease\b/i],
  ["thx", /\bthank(s| you)\b/i],
  ["bc", /\bbecause\b/i],
  ["cuz", /\bbecause\b/i],
  ["tbh", /\bto be honest\b/i],
  ["btw", /\bby the way\b/i],
  ["omg", /\boh my god\b/i],
];

const FORMAL_RE =
  /\b(dear|regards|sincerely|furthermore|moreover|therefore|however|kindly|hereby|attached|i hope this (message|email) finds you|please find|thank you for your|best wishes|i would like to|at your earliest convenience|do not hesitate)\b/gi;

export type LikenessPart = { label: string; score: number; note: string };

type Part = LikenessPart & { weight: number; raw: number };

function parts(text: string, p: StyleProfile): { parts: Part[]; hits: number; words: number } {
  const f = features(text);
  const out: Part[] = [];
  const pct = (x: number) => Math.round(x * 100);
  const add = (label: string, weight: number, raw: number, note: string) =>
    out.push({ label, weight, raw, score: pct(raw), note });

  // length
  const spread = Math.max(p.stdWords, 1.5, p.avgWords * 0.3);
  const z = (f.words - p.avgWords) / spread;
  add(
    "length",
    18,
    Math.max(z > 0 ? 0.1 : 0, Math.exp(-(z * z) / 4)),
    `${f.words} words vs usual ${Math.round(p.avgWords)} ± ${Math.round(p.stdWords)}`,
  );

  // casing
  if (f.hasLetters) {
    let c = binScore(f.lowercase, p.lowercaseRate);
    let note = f.lowercase
      ? `all lowercase (you do this ${pct(p.lowercaseRate)}% of the time)`
      : `uses capitals (you write all-lowercase ${pct(p.lowercaseRate)}% of the time)`;
    if (f.iLower !== null) {
      c = 0.7 * c + 0.3 * binScore(f.iLower, p.lowercaseIRate);
      note += f.iLower ? `, lowercase "i"` : `, capital "I"`;
    }
    add("casing", 22, c, note);
  }

  // punctuation
  // Sentence-internal periods ("Sure. See you then") read as formal for non-period users too.
  const anyPeriod = f.endsPeriod || /[^.\s]\.\s+\S/u.test(text.replace(URL_RE, " "));
  const punct =
    0.5 * binScore(anyPeriod, p.periodEndRate) +
    0.2 * binScore(f.exclaim, p.exclaimRate) +
    0.15 * binScore(f.ellipsis, p.ellipsisRate) +
    0.15 * binScore(f.question, p.questionRate);
  const pnotes: string[] = [];
  pnotes.push(
    f.endsPeriod
      ? `ends with a period (${pct(p.periodEndRate)}% of yours do)`
      : anyPeriod
        ? `full stops mid-message (${pct(p.periodEndRate)}% of yours end with one)`
        : "no final period",
  );
  if (f.exclaim) pnotes.push(`"!" (in ${pct(p.exclaimRate)}% of yours)`);
  if (f.ellipsis) pnotes.push(`"..." (in ${pct(p.ellipsisRate)}% of yours)`);
  add("punctuation", 22, punct, pnotes.join(", "));

  // emoji
  let e = binScore(f.emoji.length > 0, p.emojiRate);
  let enote = f.emoji.length ? `emoji ${f.emoji.slice(0, 3).join(" ")}` : "no emoji";
  if (f.emoji.length && p.topEmoji.length) {
    const top = new Set(p.topEmoji.map((r) => r.term));
    const frac = f.emoji.filter((x) => top.has(x)).length / f.emoji.length;
    e *= 0.4 + 0.6 * frac;
    enote += frac > 0 ? " (yours)" : " (not ones you use)";
  }
  add("emoji", 14, e, `${enote}; you use emoji in ${pct(p.emojiRate)}% of messages`);

  // vocabulary
  const toks = new Set(f.tokens);
  const lowerText = ` ${f.tokens.join(" ")} `;
  const hitsList: string[] = [];
  for (const w of p.signatureWords) if (toks.has(w.term)) hitsList.push(w.term);
  let hits = hitsList.length;
  for (const ph of p.signaturePhrases) {
    if (lowerText.includes(` ${ph.term} `)) {
      hits += 1.5;
      hitsList.push(ph.term);
    }
  }
  const theirShort = new Set(p.shorthand.map((s) => s.term));
  let misses = 0;
  for (const s of new Set(f.shorthand)) {
    if (theirShort.has(s)) {
      hits += 1;
      hitsList.push(s);
    } else if (p.sampleCount >= 10) misses += 0.5;
  }
  const strongShort = new Set(p.shorthand.filter((s) => s.count >= 2).map((s) => s.term));
  const missList: string[] = [];
  for (const [short, re] of EXPANSIONS) {
    if (strongShort.has(short) && re.test(text)) {
      misses += 1;
      missList.push(`"${text.match(re)![0]}" where you write "${short}"`);
    }
  }
  const formal = text.match(FORMAL_RE);
  if (formal) {
    misses += Math.min(2, formal.length);
    missList.push(`formal "${formal[0]}"`);
  }
  if (f.tokens.length && p.openers.slice(0, 5).some((o) => o.term === f.tokens[0])) {
    hits += 0.75;
    hitsList.push(`opens with "${f.tokens[0]}"`);
  }
  const vocab = Math.max(0, Math.min(1, 0.5 + 0.22 * hits - 0.3 * misses));
  add(
    "vocabulary",
    20,
    vocab,
    [hitsList.length ? `yours: ${hitsList.slice(0, 5).join(", ")}` : "no signature words", ...missList]
      .join("; "),
  );

  // laugh
  const laughRate = Math.min(0.95, p.laughs.reduce((a, l) => a + l.count, 0) / Math.max(1, p.sampleCount));
  if (f.laughs.length) {
    const known = new Set(p.laughs.map((l) => l.term));
    const own = f.laughs.some((l) => known.has(l));
    add(
      "laugh",
      10,
      own ? 1 : p.laughs.length ? 0.45 : 0.25,
      own
        ? `laughs like you ("${f.laughs[0]}")`
        : p.laughs.length
          ? `"${f.laughs[0]}" but you write "${p.laughs[0].term}"`
          : `"${f.laughs[0]}" but you rarely laugh in text`,
    );
  } else if (laughRate > 0.15) {
    add("laugh", 10 * laughRate, binScore(false, laughRate), `no laugh (you laugh in ~${pct(laughRate)}% of messages)`);
  }

  // stretch
  const pStretch = 1 - Math.pow(1 - p.stretchRate, Math.max(1, f.words));
  if (f.stretched > 0 || pStretch > 0.25) {
    add(
      "stretch",
      f.stretched > 0 ? 6 : 6 * pStretch,
      binScore(f.stretched > 0, pStretch),
      f.stretched > 0 ? "stretched letters" : "no stretched letters",
    );
  }

  return { parts: out, hits, words: f.words };
}

export function likenessBreakdown(text: string, profile: StyleProfile): LikenessPart[] {
  if (!profile.sampleCount || !text.trim()) return [];
  return parts(text, profile).parts.map(({ label, score, note }) => ({ label, score, note }));
}

export function likeness(text: string, profile: StyleProfile): number {
  if (!text.trim()) return 0;
  if (!profile.sampleCount) return 50;
  const { parts: ps, hits, words } = parts(text, profile);
  const wsum = ps.reduce((a, x) => a + x.weight, 0);
  let s = (ps.reduce((a, x) => a + x.weight * x.raw, 0) / wsum) * 100;
  // Caricature bonus: stuffed with signature items.
  if (hits > 2) s += Math.min(20, (hits - 2) * 4);
  // Two strong surface mismatches at once (capitals and full stops from a lowercase,
  // no-period texter) is the signature of someone else's register. Penalise hard.
  const get = (l: string) => ps.find((x) => x.label === l)?.raw;
  const cas = get("casing"), pun = get("punctuation");
  if (cas !== undefined && pun !== undefined && cas < 0.3 && pun < 0.6) s *= 0.72;
  // Short texts carry little evidence: shrink toward a neutral prior.
  const conf = Math.min(1, 0.55 + words / 8);
  s = 60 + (s - 60) * conf;
  // A small corpus is weak evidence for a match (but a mismatch is still a mismatch).
  if (s > 60) s = 60 + (s - 60) * Math.min(1, 0.7 + profile.sampleCount / 100);
  // Soft ceiling: the top of the scale is reserved for uncanny matches. Nothing scores 100.
  if (s > 85) s = 85 + (s - 85) * 0.6;
  return Math.max(0, Math.min(99, Math.round(s)));
}
