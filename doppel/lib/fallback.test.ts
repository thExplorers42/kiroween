import { test } from "node:test";
import assert from "node:assert/strict";
import { fallbackDrafts, fallbackVoiceNotes } from "./fallback.ts";
import { computeProfile, likeness } from "./style.ts";
import type { TwinBrief } from "./types.ts";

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

const profile = computeProfile(CASUAL.map((text, i) => ({ id: String(i), text, source: "paste" })));
const brief: TwinBrief = { name: "Mara", profile, examples: [] };

const INCOMING = [
  "Are you coming to dinner tonight?",
  "I got the job!!",
  "My cat died today",
  "Thanks so much for yesterday",
  "Hey",
  "What do you think about the new album?",
  "The train is late again",
];

test("fallbackDrafts is deterministic and returns n distinct drafts", () => {
  for (const m of INCOMING) {
    const a = fallbackDrafts(brief, m, 3);
    assert.deepEqual(a, fallbackDrafts(brief, m, 3));
    assert.equal(a.length, 3);
    assert.equal(new Set(a).size, 3);
    for (const d of a) assert.ok(d.length > 0 && d.split(/\s+/).length <= 20, d);
  }
  assert.equal(fallbackDrafts(brief, "hey", 9).length, 9);
});

test("lowercase texter gets lowercase drafts without final periods, with their shorthand", () => {
  const all = INCOMING.flatMap((m) => fallbackDrafts(brief, m, 3));
  for (const d of all) {
    assert.equal(d, d.toLowerCase(), d);
    assert.ok(!/[^.]\.$/.test(d), d);
    assert.ok(!/\byou\b/.test(d), d);
  }
  const avg = all.reduce((a, d) => a + likeness(d, profile), 0) / all.length;
  assert.ok(avg >= 70, `avg likeness ${avg}`);
});

test("a formal writer keeps capitals and periods", () => {
  const formal = computeProfile(
    [
      "Thank you, that sounds good.",
      "I will be there at eight.",
      "Could you send me the details?",
      "That is wonderful news.",
      "I am not sure yet.",
    ].map((text, i) => ({ id: String(i), text, source: "paste" as const })),
  );
  const d = fallbackDrafts({ name: "Tom", profile: formal, examples: [] }, "are you free tomorrow for lunch?", 3);
  assert.ok(d.some((x) => /[A-Z]/.test(x)));
});

test("reuses something you actually said when the context matches", () => {
  const b: TwinBrief = {
    ...brief,
    examples: [{ text: "lmaooo only if theres pizza", context: "are you coming to dinner tonight?" }],
  };
  const d = fallbackDrafts(b, "Are you coming to dinner tonight?", 3);
  assert.equal(d[0], "lmaooo only if theres pizza");
});

test("fallbackVoiceNotes describes the voice from numbers", () => {
  const notes = fallbackVoiceNotes(profile, "Mara");
  assert.match(notes, /lowercase/);
  assert.match(notes, /rarely ends with a period/);
  assert.match(notes, /lmaooo/);
  assert.match(notes, /about 4 words/);
});
