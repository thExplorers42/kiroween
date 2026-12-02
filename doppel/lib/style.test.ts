import { test } from "node:test";
import assert from "node:assert/strict";
import { computeProfile, emptyProfile, extractEmoji, likeness, likenessBreakdown } from "./style.ts";
import type { Sample } from "./types.ts";

const CASUAL = [
  "lmaooo no way",
  "ok wait thats genuinely so funny",
  "i cant tonight tbh im dead 🫠",
  "u coming saturday?",
  "honestly same",
  "lmaooo stop",
  "ok but did u see what she posted",
  "idk man i think its fine",
  "wait who said that",
  "genuinely the best pasta ive ever had 😭",
  "im so tired rn",
  "ok omw",
  "noooo why",
  "that's actually wild lmaooo",
  "i love u sm",
  "ngl i kinda wanna go",
  "wait are u serious",
  "ok bet",
  "lol fair",
  "sooo good",
  "i genuinely cannot do mornings",
  "u free tmrw?",
  "honestly no clue what hes doing 🫠",
  "lmaooo i cant",
  "ok but why is this so true",
  "nah im good",
  "thats so cute omg 😭",
  "wait what time is it",
  "i miss u",
  "she genuinely said that to my face",
];

const toSamples = (xs: string[]): Sample[] => xs.map((text, i) => ({ id: String(i), text, source: "paste" }));

test("emptyProfile has every field zeroed", () => {
  const p = emptyProfile();
  assert.equal(p.version, 1);
  assert.equal(p.sampleCount, 0);
  assert.deepEqual(p.lengthBuckets, [0, 0, 0, 0, 0]);
  assert.deepEqual(computeProfile([]), p);
});

test("emoji extraction keeps ZWJ sequences and skin tones together", () => {
  assert.deepEqual(extractEmoji("hi 👍🏽 and 👩‍💻 ok ❤️ 🇬🇧 ©"), ["👍🏽", "👩‍💻", "❤️", "🇬🇧"]);
});

test("profile numbers on a small fixed corpus", () => {
  const p = computeProfile(
    toSamples([
      "Hello there.",
      "haha ok",
      "i think so lol",
      "What?! No way 😂😂",
      "sooo good...",
      "I am here.",
    ]),
  );
  assert.equal(p.sampleCount, 6);
  assert.equal(p.wordCount, 2 + 2 + 4 + 3 + 2 + 3);
  assert.equal(p.avgWords, 2.67);
  assert.deepEqual(p.lengthBuckets, [5, 1, 0, 0, 0]);
  assert.equal(p.lowercaseRate, 0.5);
  assert.equal(p.periodEndRate, 0.333); // "sooo good..." is an ellipsis, not a period
  assert.equal(p.exclaimRate, 0.167);
  assert.equal(p.questionRate, 0.167);
  assert.equal(p.ellipsisRate, 0.167);
  assert.equal(p.emojiRate, 0.167);
  assert.deepEqual(p.topEmoji, [{ term: "😂", count: 2 }]);
  assert.deepEqual(
    p.laughs.map((l) => l.term),
    ["haha", "lol"],
  );
  assert.ok(p.shorthand.some((s) => s.term === "ok"));
  assert.equal(p.lowercaseIRate, 0.5);
  assert.equal(p.stretchRate, 0.0625); // 1 of 16 words
});

test("signature words, phrases, laughs, shorthand, openers on the casual corpus", () => {
  const p = computeProfile(toSamples(CASUAL));
  assert.equal(p.lowercaseRate, 1);
  assert.equal(p.periodEndRate, 0);
  assert.equal(p.lowercaseIRate, 1);
  assert.equal(p.signatureWords[0].term, "genuinely");
  assert.ok(!p.signatureWords.some((w) => ["the", "i", "so", "lmaooo", "u"].includes(w.term)));
  assert.deepEqual(p.laughs[0], { term: "lmaooo", count: 4 });
  assert.equal(p.shorthand[0].term, "u");
  assert.equal(p.openers[0].term, "ok");
  assert.ok(p.signaturePhrases.some((x) => x.term === "i cant"));
  assert.ok(p.topEmoji.some((e) => e.term === "🫠"));
});

test("trigram subsumes bigram with the same count", () => {
  const p = computeProfile(toSamples(["see you later alligator", "ok see you later alligator", "fine"]));
  const terms = p.signaturePhrases.map((x) => x.term);
  assert.ok(terms.includes("you later alligator"));
  assert.ok(!terms.includes("later alligator"));
});

test("likeness calibration: own corpus high, formal low, caricature near the top", () => {
  const p = computeProfile(toSamples(CASUAL));
  const own = CASUAL.map((t) => likeness(t, p));
  const ownAvg = own.reduce((a, b) => a + b, 0) / own.length;
  assert.ok(ownAvg >= 70 && ownAvg <= 95, `own avg ${ownAvg}`);
  const formal = [
    "Dear Sarah, thank you for your message. I would like to confirm that I will be available on Saturday. Kind regards, Tom.",
    "Hello. I hope this email finds you well. Please find the attached document.",
    "Thank you for reaching out. Unfortunately, I am not able to attend the meeting tomorrow.",
    "I don't know what you mean. Could you please clarify?",
  ].map((t) => likeness(t, p));
  for (const f of formal) assert.ok(f < 40, `formal ${f}`);
  assert.ok(ownAvg - Math.max(...formal) > 30);
  const caricature = "lmaooo ok wait genuinely so funny u coming tmrw ngl i kinda wanna go 🫠😭 noooo";
  // 30 samples is a small corpus, so even a caricature stays just under the top band.
  assert.ok(likeness(caricature, p) >= 90, `caricature ${likeness(caricature, p)}`);
  assert.ok(Math.max(...own) < 100, "nothing scores a perfect 100");
  for (const x of [...own, ...formal]) assert.ok(Number.isInteger(x) && x >= 0 && x <= 100);
});

test("likeness is deterministic and short texts are stable", () => {
  const p = computeProfile(toSamples(CASUAL));
  assert.equal(likeness("ok bet", p), likeness("ok bet", p));
  const a = likeness("k", p);
  const b = likeness("ok", p);
  assert.ok(Math.abs(a - b) < 25);
  assert.equal(likeness("anything", emptyProfile()), 50);
});

test("likenessBreakdown lists labelled parts", () => {
  const p = computeProfile(toSamples(CASUAL));
  const parts = likenessBreakdown("lmaooo wait 😭", p);
  const labels = parts.map((x) => x.label);
  for (const l of ["length", "casing", "punctuation", "emoji", "vocabulary", "laugh"]) assert.ok(labels.includes(l), l);
  for (const x of parts) assert.ok(x.score >= 0 && x.score <= 100 && typeof x.note === "string");
});

test("voice-note transcripts don't change casing or punctuation habits", () => {
  const typed = ["ok but wait", "lol no", "omw now", "sure thing", "haha fair"].map((text, i) => ({ id: "t" + i, text, source: "paste" as const }));
  const voice = ["Okay, so this week was a lot.", "I fixed the radio."].map((text, i) => ({ id: "v" + i, text, source: "voice" as const }));
  const p = computeProfile([...typed, ...voice]);
  assert.equal(p.lowercaseRate, 1);
  assert.equal(p.periodEndRate, 0);
  assert.equal(p.sampleCount, 7);
});
