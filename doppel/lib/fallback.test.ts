import { test } from "node:test";
import assert from "node:assert/strict";
import { fallbackDrafts, fallbackVoiceNotes, topicOf } from "./fallback.ts";
import { computeProfile, likeness } from "./style.ts";
import { briefFor } from "./retrieve.ts";
import { DEMO_NAME, DEMO_SAMPLES, FRIEND_QUESTIONS, SOLO_ROUNDS } from "./seed.ts";
import type { Twin, TwinBrief } from "./types.ts";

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
  assert.match(notes, /rarely ends with a full stop/);
  assert.match(notes, /lmaooo/);
  assert.match(notes, /about 4 words/);
});

// ---------- open questions (spec: fallback-question-answers) ----------

const maraTwin: Twin = {
  id: "demo-mara",
  // The byte-identical baselines below were recorded when the demo twin was called "Mara";
  // the fallback seeds its RNG with the name, so the snapshot keeps that name.
  name: "Mara",
  createdAt: 0,
  samples: DEMO_SAMPLES,
  profile: computeProfile(DEMO_SAMPLES),
  demo: true,
};
const mara = (q: string, n = 3): string[] => fallbackDrafts(briefFor(maraTwin, q, null, 14), q, n);

const INVITE_REPLY = /\bdown\b|can't tonight|cant tonight|send me the details|i'm in\b|what time\?|try to make it|i'd love to|where are we going/;
const SYMPATHY_REPLY = /so much love|call me if|i'm so sorry|im so sorry|here for you|do you want to talk|want me to come over|don't deserve that|that sucks/;
const FILLER_REPLY = /yeah i get that|fair enough|we'll see|sounds good|wait really/;

function assertAnswersAsPerson(q: string, ds: string[]): void {
  for (const d of ds) {
    assert.ok(!INVITE_REPLY.test(d), `${q} -> invite reply: ${d}`);
    assert.ok(!SYMPATHY_REPLY.test(d), `${q} -> sympathy reply: ${d}`);
    assert.ok(!FILLER_REPLY.test(d), `${q} -> filler reply: ${d}`);
  }
}

const OPEN_QUESTIONS = [
  "what did you have for dinner?",
  "which coffee place do you like?",
  "what are you doing tonight?",
  "what's the worst gift you've ever gotten",
  "describe your perfect sunday",
  "what would you do with a free plane ticket",
  "you have to eat one meal forever, what",
  "ok so what's your comfort film",
  "rate my new haircut, honestly",
];

test("open questions are not answered with invite, sympathy or filler replies", () => {
  for (const q of OPEN_QUESTIONS) assertAnswersAsPerson(q, mara(q));
});

test("every friend and solo question is answered without invite or sympathy replies", () => {
  for (const q of [...FRIEND_QUESTIONS, ...SOLO_ROUNDS.map((r) => r.question)]) {
    const ds = mara(q);
    assert.equal(ds.length, 3, q);
    for (const d of ds) {
      assert.ok(!INVITE_REPLY.test(d), `${q} -> ${d}`);
      assert.ok(!SYMPATHY_REPLY.test(d), `${q} -> ${d}`);
    }
  }
});

test("an open question returns the closest overlapping example verbatim first", () => {
  const cases: [string, string][] = [
    ["describe your perfect sunday", "my perfect sunday, sleep til 2"],
    ["what would you do with a free plane ticket", "a free plane ticket? japan"],
    ["what did you have for dinner?", "what did i have for dinner, toast"],
  ];
  for (const [q, own] of cases) {
    const hand: TwinBrief = { ...brief, examples: [{ text: "the train is late again" }, { text: own }] };
    const d = fallbackDrafts(hand, q, 3);
    assert.equal(d[0], own, q);
    assert.equal(new Set(d).size, 3);
  }
  // Mara's own seed examples do not overlap these questions, so nothing unrelated is reused for them.
  for (const q of [...FRIEND_QUESTIONS, ...SOLO_ROUNDS.map((r) => r.question)]) {
    const b = briefFor(maraTwin, q, null, 14);
    const first = fallbackDrafts(b, q, 3)[0];
    assert.ok(!b.examples.some((e) => e.text === first && !e.context), `unrelated example reused for: ${q}`);
  }
});

test("open questions are deterministic with n distinct drafts for n 1 to 9", () => {
  for (const q of OPEN_QUESTIONS) {
    for (let n = 1; n <= 9; n++) {
      const a = mara(q, n);
      assert.deepEqual(a, mara(q, n));
      assert.equal(a.length, n, `${q} n=${n}`);
      assert.equal(new Set(a).size, n, `${q} n=${n}`);
    }
  }
});

test("the album question with no examples gets 3 distinct lowercase non-invite drafts", () => {
  const d = fallbackDrafts(brief, "What do you think about the new album?", 3);
  assert.equal(d.length, 3);
  assert.equal(new Set(d).size, 3);
  for (const x of d) {
    assert.equal(x, x.toLowerCase());
    assert.ok(!INVITE_REPLY.test(x), x);
    assert.ok(!FILLER_REPLY.test(x), x);
  }
});

// ---------- concrete answers (spec: fallback-concrete-answers) ----------

const HEDGE_REPLY = /give me a sec|let me think|hard one|ask me again|i need a minute|changes a lot|depends on the day|have to think|good one|not sure/;

test("open questions lead with a concrete answer, not a hedge", () => {
  const qs = [...FRIEND_QUESTIONS, ...SOLO_ROUNDS.map((r) => r.question)];
  for (const q of qs) {
    const withMara = mara(q, 3);
    assert.ok(!HEDGE_REPLY.test(withMara[0]), `mara: ${q} -> ${withMara[0]}`);
    const bare = fallbackDrafts(brief, q, 3);
    assert.ok(!HEDGE_REPLY.test(bare[0]), `bare: ${q} -> ${bare[0]}`);
    assertAnswersAsPerson(q, [...withMara, ...bare]);
  }
});

test("topicOf picks a topic from the question's keywords", () => {
  const table: [string, string][] = [
    ["what did you have for dinner last night, be honest", "food"],
    ["which coffee place do you like?", "food"],
    ["what did you have for breakfast", "food"],
    ["you have to eat one meal forever, what", "food"],
    ["what's your comfort film", "film"],
    ["what's your go-to karaoke song", "music"],
    ["What do you think about the new album?", "music"],
    ["if you could live anywhere, where would it be", "place"],
    ["what would you do with a free plane ticket", "place"],
    ["describe your perfect sunday", "plans"],
    ["what are you doing tonight?", "plans"],
    ["what are you avoiding doing right now", "avoiding"],
    ["what's your toxic trait", "habit"],
    ["what would your friends say is your most annoying habit", "habit"],
    ["who was the last person you texted and why", "texting"],
    ["what time did you go to bed last night", "sleep"],
    ["what was your first job", "work"],
    ["what's the worst gift you've ever gotten", "gift"],
    ["what's the most useless thing you own but won't throw away", "gift"],
    ["what's the last thing that made you laugh out loud", "laugh"],
    ["what's the last thing that made you cry", "cry"],
    ["what's a small thing that ruined your day recently", "ruined"],
    ["what's your hottest take", "opinion"],
    ["what's a hill you'd die on", "opinion"],
    ["what's something you changed your mind about this year", "mind"],
    ["what would you name a boat", "names"],
    ["what's something you're weirdly good at", "skill"],
    ["rate my new haircut, honestly", "rating"],
    ["rate my pasta", "rating"],
    ["what's the best thing that happened to you this week", "recent"],
    ["what's your favourite colour", "catchall"],
  ];
  for (const [q, topic] of table) assert.equal(topicOf(q), topic, q);
});

test("the catch-all topic still commits to an answer", () => {
  const d = fallbackDrafts(brief, "what's your favourite colour", 3);
  assert.equal(d.length, 3);
  assert.ok(!HEDGE_REPLY.test(d[0]), d[0]);
});

// ---------- preservation: output recorded from the code before the fix ----------

const BASELINE: { message: string; n: number; drafts: string[] }[] = [
  {"message":"wanna get dinner tonight?","n":1,"drafts":["going to try to make it i'll text u"]},
  {"message":"wanna get dinner tonight?","n":3,"drafts":["going to try to make it i'll text u","yeah i'm in\nwhat time?","ok ooh i'd love to\nwhere are we going?"]},
  {"message":"wanna get dinner tonight?","n":9,"drafts":["going to try to make it i'll text u","yeah i'm in\nwhat time?","ok ooh i'd love to\nwhere are we going?","yeah i'm genuinely down\nsend me the details","can't tonight i'm so tired\nanother day?","no maybe let me see how i feel later","oh nice tell me more","ok\nsounds good","wait really?"]},
  {"message":"are you around this weekend?","n":1,"drafts":["no i'll be asleep but tomorrow evening yes?"]},
  {"message":"are you around this weekend?","n":3,"drafts":["no i'll be asleep but tomorrow evening yes?","ok maybe\nlet me see how i feel later","going to try to make it i'll text u"]},
  {"message":"are you around this weekend?","n":9,"drafts":["no i'll be asleep but tomorrow evening yes?","ok maybe\nlet me see how i feel later","going to try to make it i'll text u","yeah i'm in what time? 😭","ooh i'd love to where are we going?","i'm genuinely down\nsend me the details","can't tonight i'm so tired another day?","fair enough\nwe'll see","ok oh nice\ntell me more"]},
  {"message":"let's get coffee","n":1,"drafts":["no i'm genuinely down send me the details"]},
  {"message":"let's get coffee","n":3,"drafts":["no i'm genuinely down send me the details","ok can't tonight i'm so tired\nanother day?","yeah maybe let me see how i feel later"]},
  {"message":"let's get coffee","n":9,"drafts":["no i'm genuinely down send me the details","ok can't tonight i'm so tired\nanother day?","yeah maybe let me see how i feel later","going to try to make it i'll text u","yeah i'm in\nwhat time?","ooh i'd love to where are we going?","hahahah that's genuinely funny","yeah i get that","yeah fair enough we'll see 🫠"]},
  {"message":"what time are we meeting for dinner?","n":1,"drafts":["yeah can't tonight\ni'm so tired another day?"]},
  {"message":"what time are we meeting for dinner?","n":3,"drafts":["yeah can't tonight\ni'm so tired another day?","maybe let me see how i feel later","going to try to make it\ni'll text u"]},
  {"message":"what time are we meeting for dinner?","n":9,"drafts":["yeah can't tonight\ni'm so tired another day?","maybe let me see how i feel later","going to try to make it\ni'll text u","ok yeah i'm in what time? 😭","yeah ooh i'd love to where are we going?","no i'm genuinely down send me the details","yeah i get that","ok fair enough\nwe'll see","yeah oh nice tell me more"]},
  {"message":"where should we eat tonight?","n":1,"drafts":["ok can't tonight\ni'm so tired\nanother day?"]},
  {"message":"where should we eat tonight?","n":3,"drafts":["ok can't tonight\ni'm so tired\nanother day?","maybe\nlet me see how i feel later","no going to try to make it\ni'll text u"]},
  {"message":"where should we eat tonight?","n":9,"drafts":["ok can't tonight\ni'm so tired\nanother day?","maybe\nlet me see how i feel later","no going to try to make it\ni'll text u","yeah i'm in what time?","yeah ooh i'd love to\nwhere are we going?","ok i'm genuinely down\nsend me the details","yeah i get that 🫠","fair enough we'll see","ok oh nice tell me more"]},
  {"message":"my cat died today","n":1,"drafts":["ugh i'm sorry\nwant me to come over?"]},
  {"message":"my cat died today","n":3,"drafts":["ugh i'm sorry\nwant me to come over?","that sucks u don't deserve that","oh no i'm so sorry\ndo u want to talk?"]},
  {"message":"my cat died today","n":9,"drafts":["ugh i'm sorry\nwant me to come over?","that sucks u don't deserve that","oh no i'm so sorry\ndo u want to talk?","that's genuinely awful\ni'm here for u","sending u so much love call me if u want","yeah i get that 😭","fair enough we'll see","oh nice\ntell me more","ok sounds good"]},
  {"message":"i'm so tired and stressed","n":1,"drafts":["same tbh. want to be tired together at the café on wed?"]},
  {"message":"i'm so tired and stressed","n":3,"drafts":["same tbh. want to be tired together at the café on wed?","ugh i'm sorry want me to come over?","that sucks\nu don't deserve that"]},
  {"message":"i'm so tired and stressed","n":9,"drafts":["same tbh. want to be tired together at the café on wed?","ugh i'm sorry want me to come over?","that sucks\nu don't deserve that","oh no i'm so sorry\ndo u want to talk?","that's genuinely awful i'm here for u","sending u so much love\ncall me if u want","yeah i get that","fair enough we'll see","oh nice tell me more"]},
  {"message":"so me and alex broke up","n":1,"drafts":["oh no i'm so sorry do u want to talk? 😭"]},
  {"message":"so me and alex broke up","n":3,"drafts":["oh no i'm so sorry do u want to talk? 😭","that's genuinely awful\ni'm here for u","sending u so much love call me if u want"]},
  {"message":"so me and alex broke up","n":9,"drafts":["oh no i'm so sorry do u want to talk? 😭","that's genuinely awful\ni'm here for u","sending u so much love call me if u want","ugh i'm sorry\nwant me to come over?","that sucks u don't deserve that","ok sounds good","wait really?","hahahah that's genuinely funny","yeah i get that"]},
  {"message":"Thanks so much for yesterday","n":1,"drafts":["happy to help seriously"]},
  {"message":"Thanks so much for yesterday","n":3,"drafts":["happy to help seriously","always\nu'd do the same for me","ok of course any time"]},
  {"message":"Thanks so much for yesterday","n":9,"drafts":["happy to help seriously","always\nu'd do the same for me","ok of course any time","ok no worries at all","hahahah that's genuinely funny","yeah i get that","ok fair enough we'll see","yeah oh nice tell me more hahahah","ok\nsounds good"]},
  {"message":"Hey","n":1,"drafts":["HEY oh my god it's been ages, how are u??"]},
  {"message":"Hey","n":3,"drafts":["HEY oh my god it's been ages, how are u??","hey how are u?","hiii what's up?"]},
  {"message":"Hey","n":9,"drafts":["HEY oh my god it's been ages, how are u??","hey how are u?","hiii what's up?","hey u\nwhat are u up to?","hello\nhow's ur day going?","ok\nsounds good","wait really?","yeah hahahah that's genuinely funny","yeah i get that"]},
  {"message":"I got the job!!","n":1,"drafts":["noooo stoppp that's huge!! when do u move??"]},
  {"message":"I got the job!!","n":3,"drafts":["noooo stoppp that's huge!! when do u move??","yeah no way\ncongrats!!","omg i'm so happy for u 😭"]},
  {"message":"I got the job!!","n":9,"drafts":["noooo stoppp that's huge!! when do u move??","yeah no way\ncongrats!!","omg i'm so happy for u 😭","stop that's huge\ntell me everything 🫠","yay u deserve it so much","yeah wait what that's genuinely amazing","no wait really?","hahahah that's genuinely funny","yeah i get that"]},
  {"message":"Are you coming to dinner tonight?","n":1,"drafts":["ok going to try to make it i'll text u"]},
  {"message":"Are you coming to dinner tonight?","n":3,"drafts":["ok going to try to make it i'll text u","yeah i'm in\nwhat time?","ooh i'd love to where are we going?"]},
  {"message":"Are you coming to dinner tonight?","n":9,"drafts":["ok going to try to make it i'll text u","yeah i'm in\nwhat time?","ooh i'd love to where are we going?","i'm genuinely down\nsend me the details","can't tonight i'm so tired\nanother day?","maybe\nlet me see how i feel later","no oh nice tell me more","ok\nsounds good","ok wait really?"]},
  {"message":"can you cover for me tomorrow?","n":1,"drafts":["yeah should be fine, is it the morning or the night one?"]},
  {"message":"can you cover for me tomorrow?","n":3,"drafts":["yeah should be fine, is it the morning or the night one?","yeah\ni think so","ok yeah for sure why? 🪴"]},
  {"message":"can you cover for me tomorrow?","n":9,"drafts":["yeah should be fine, is it the morning or the night one?","yeah\ni think so","ok yeah for sure why? 🪴","hmm maybe let me check and get back to u","yeah honestly no\nnot this time hahahah","no i don't know yet\ni'll tell u later","probably yes\ni'm genuinely sure","ok sounds good","wait really?"]},
  {"message":"can you bring your charger?","n":1,"drafts":["yeah for sure\nwhy?"]},
  {"message":"can you bring your charger?","n":3,"drafts":["yeah for sure\nwhy?","hmm maybe\nlet me check and get back to u","no honestly no\nnot this time"]},
  {"message":"can you bring your charger?","n":9,"drafts":["yeah for sure\nwhy?","hmm maybe\nlet me check and get back to u","no honestly no\nnot this time","i don't know yet\ni'll tell u later","ok probably yes\ni'm genuinely sure","yeah i think so","wait really?","hahahah that's genuinely funny","yeah i get that 🫠"]},
  {"message":"lmaooo only if theres pizza","n":1,"drafts":["ok\nsounds good"]},
  {"message":"lmaooo only if theres pizza","n":3,"drafts":["ok\nsounds good","wait really?","hahahah that's genuinely funny"]},
  {"message":"lmaooo only if theres pizza","n":9,"drafts":["ok\nsounds good","wait really?","hahahah that's genuinely funny","yeah i get that","ok fair enough\nwe'll see","oh nice\ntell me more","fair enough we'll see","ok wait really?","yeah ok sounds good 🫠"]},
  {"message":"the train is late again","n":1,"drafts":["yeah i get that"]},
  {"message":"the train is late again","n":3,"drafts":["yeah i get that","fair enough\nwe'll see 🪴","no oh nice\ntell me more 🫠"]},
  {"message":"the train is late again","n":9,"drafts":["yeah i get that","fair enough\nwe'll see 🪴","no oh nice\ntell me more 🫠","hahahah ok sounds good","wait really?","ok hahahah that's genuinely funny","hahahah that's genuinely funny","ok\nsounds good 🪴","wait really?, do u"]},
  {"message":"i just finished the book","n":1,"drafts":["ok and??? the ending??? i need to know ur thoughts"]},
  {"message":"i just finished the book","n":3,"drafts":["ok and??? the ending??? i need to know ur thoughts","fair enough\nwe'll see, do u","oh nice tell me more, do u"]},
  {"message":"i just finished the book","n":9,"drafts":["ok and??? the ending??? i need to know ur thoughts","fair enough\nwe'll see, do u","oh nice tell me more, do u","ok\nsounds good","wait really?, do u 🫠","hahahah that's genuinely funny","no yeah i get that 🪴","fair enough we'll see","ok sounds good hahahah"]},
  {"message":"it's raining so hard","n":1,"drafts":["oh nice tell me more"]},
  {"message":"it's raining so hard","n":3,"drafts":["oh nice tell me more","ok\nsounds good","wait really?"]},
  {"message":"it's raining so hard","n":9,"drafts":["oh nice tell me more","ok\nsounds good","wait really?","hahahah that's genuinely funny","yeah i get that, do u","yeah fair enough we'll see","yeah wait really?","ok oh nice\ntell me more, do u 😭","ok yeah i get that"]},
];

test("non-open messages give byte-identical drafts to the pre-fix baseline", () => {
  for (const e of BASELINE) assert.deepEqual(mara(e.message, e.n), e.drafts, `${e.message} n=${e.n}`);
});

const BASE3 = (m: string): string[] => BASELINE.find((e) => e.message === m && e.n === 3)!.drafts;

test("named preservation checks", () => {
  for (const m of ["wanna get dinner tonight?", "are you around this weekend?", "let's get coffee", "what time are we meeting for dinner?"]) {
    assert.ok(mara(m).some((d) => INVITE_REPLY.test(d)), `invite: ${m}`);
  }
  for (const m of ["my cat died today", "i'm so tired and stressed", "so me and alex broke up"]) {
    assert.ok(mara(m).some((d) => SYMPATHY_REPLY.test(d)), `sad: ${m}`);
  }
  for (const m of ["Thanks so much for yesterday", "Hey", "I got the job!!", "Are you coming to dinner tonight?", "can you cover for me tomorrow?", "can you bring your charger?"]) {
    assert.deepEqual(mara(m), BASE3(m), m);
  }
  const b: TwinBrief = {
    ...brief,
    examples: [{ text: "lmaooo only if theres pizza", context: "are you coming to dinner tonight?" }],
  };
  assert.equal(fallbackDrafts(b, "Are you coming to dinner tonight?", 3)[0], "lmaooo only if theres pizza");
});

test("non-open generated messages stay deterministic with n distinct drafts", () => {
  const stems = ["wanna get dinner", "let's get coffee", "are you around this weekend", "can you cover for me", "is the train late"];
  const tails = ["", "?", " tonight?", " tomorrow", "!!"];
  const extra = ["my dog died", "i got the job!!", "the train is late again", "i'm so tired"];
  const msgs = [...stems.flatMap((s) => tails.map((t) => s + t)), ...extra];
  for (const m of msgs) {
    for (const n of [1, 3, 9]) {
      const a = mara(m, n);
      assert.deepEqual(a, mara(m, n));
      assert.equal(new Set(a).size, n, `${m} n=${n}`);
    }
  }
});

test("answer mode turns free-form game questions into answers, not filler", () => {
  for (const q of ["fav film ever", "where should we go friday", "best holiday you've had", "who's your celebrity crush"]) {
    const d = fallbackDrafts(brief, q, 3, "answer");
    assert.equal(d.length, 3, q);
    for (const x of d) assert.ok(!FILLER_REPLY.test(x), `${q} -> ${x}`);
  }
  // Reply mode is unchanged.
  assert.deepEqual(fallbackDrafts(brief, "Hey", 3), fallbackDrafts(brief, "Hey", 3, "reply"));
});
