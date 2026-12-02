import { test } from "node:test";
import assert from "node:assert/strict";
import { DICTS, saysHelp, saysTookIt } from "../lib/i18n.ts";
import { SPIRITS } from "../lib/spirits.ts";
import type { Lang } from "../lib/types.ts";

const LANGS: Lang[] = ["en", "hi", "es", "pl"];
const RELATIONS = ["daughter", "son", "granddaughter", "grandson", "niece", "nephew", "friend", "family"];

function kindOf(v: unknown): string {
  if (Array.isArray(v)) return "array";
  return typeof v;
}

test("every dictionary key exists in all languages with the same type", () => {
  const keys = Object.keys(DICTS.en) as (keyof typeof DICTS.en)[];
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(DICTS[lang]).sort(), [...keys].sort(), `key set differs in ${lang}`);
    for (const key of keys) {
      assert.equal(kindOf(DICTS[lang][key]), kindOf(DICTS.en[key]), `${lang}.${key} type`);
    }
  }
});

test("relation maps cover all 8 relations with non-empty text", () => {
  for (const lang of LANGS) {
    const rel = DICTS[lang].relation as Record<string, string>;
    assert.deepEqual(Object.keys(rel).sort(), [...RELATIONS].sort(), `${lang} relations`);
    for (const r of RELATIONS) assert.ok(rel[r].trim().length > 0, `${lang}.relation.${r}`);
  }
});

test("fallback arrays are non-empty and same length across languages", () => {
  for (const lang of LANGS) {
    assert.ok(DICTS[lang].fallback.length > 0);
    assert.equal(DICTS[lang].fallback.length, DICTS.en.fallback.length, `${lang} fallback length`);
  }
});

test("function strings return non-empty text containing their arguments", () => {
  for (const lang of LANGS) {
    const d = DICTS[lang] as unknown as Record<string, unknown>;
    for (const [key, v] of Object.entries(d)) {
      if (typeof v !== "function") continue;
      const fn = v as (...a: unknown[]) => string;
      if (key === "messagesWaiting") {
        for (const n of [1, 3]) {
          const out = fn(n);
          assert.ok(out.length > 0, `${lang}.${key}(${n})`);
          if (n > 1) assert.ok(out.includes(String(n)), `${lang}.${key}(${n}) has the number`);
        }
        continue;
      }
      const args = ["ARGA", "ARGB"].slice(0, fn.length);
      const out = fn(...args);
      assert.equal(typeof out, "string");
      assert.ok(out.trim().length > 0, `${lang}.${key} non-empty`);
      for (const a of args) assert.ok(out.includes(a), `${lang}.${key} contains ${a}`);
    }
  }
});

test("no string contains an em dash or en dash", () => {
  const dash = /[\u2013\u2014]/;
  for (const lang of LANGS) {
    const d = DICTS[lang] as unknown as Record<string, unknown>;
    for (const [key, v] of Object.entries(d)) {
      const strings: string[] = [];
      if (typeof v === "string") strings.push(v);
      else if (typeof v === "function") strings.push((v as (...a: unknown[]) => string)(...["x", "y"].slice(0, (v as Function).length)));
      else if (Array.isArray(v)) strings.push(...v);
      else if (v && typeof v === "object") strings.push(...Object.values(v as Record<string, string>));
      for (const s of strings) assert.ok(!dash.test(s), `${lang}.${key} has a dash: ${s}`);
    }
  }
  for (const lang of LANGS) {
    const s = SPIRITS[lang];
    for (const text of [s.lore, s.persona, s.ttsInstructions, s.name, s.station]) {
      assert.ok(!dash.test(text), `${lang} spirit text has a dash`);
    }
  }
});

test("saysTookIt detects confirmations", () => {
  assert.ok(saysTookIt("en", "I took it"));
  assert.ok(saysTookIt("hi", "मैंने दवा ले ली"));
  assert.ok(saysTookIt("hi", "maine dawa le li"));
  assert.ok(saysTookIt("es", "ya la tomé"));
  assert.ok(saysTookIt("pl", "wzięłam lek"));
});

test("saysTookIt ignores unrelated questions", () => {
  assert.ok(!saysTookIt("en", "what time is it"));
  assert.ok(!saysTookIt("hi", "kya time hua"));
  assert.ok(!saysTookIt("es", "qué hora es"));
  assert.ok(!saysTookIt("pl", "która godzina"));
});

test("saysHelp detects calls for help", () => {
  assert.ok(saysHelp("I fell"));
  assert.ok(saysHelp("मदद करो"));
  assert.ok(saysHelp("ayuda"));
  assert.ok(saysHelp("pomocy"));
});

test("saysHelp ignores a greeting", () => {
  assert.ok(!saysHelp("hello"));
});

test("every spirit has the required fields", () => {
  for (const lang of LANGS) {
    const s = SPIRITS[lang];
    assert.equal(s.lang, lang);
    for (const f of ["name", "station", "bcp47", "ttsVoice"] as const) {
      assert.ok(typeof s[f] === "string" && s[f].trim().length > 0, `${lang}.${f}`);
    }
  }
});

test("Rakhwala persona states it is not a deity", () => {
  assert.ok(SPIRITS.hi.persona.includes("देवता नहीं"));
});

/* ---- knock check-in ---- */
import { saysFine } from "../lib/i18n.ts";

const KNOCK_KEYS = ["iAmFine", "knockHint", "knockLine", "knockThanks"] as const;

test("knock strings exist in every language and carry the relation and name", () => {
  for (const lang of LANGS) {
    const d = DICTS[lang];
    for (const key of KNOCK_KEYS) assert.ok(d[key], `${lang}.${key} missing`);
    assert.ok(d.iAmFine.trim().length > 0 && d.knockThanks.trim().length > 0);
    for (const r of ["Rel", "Rel2"]) {
      assert.ok(d.knockLine(r, "Priya").includes(r) && d.knockLine(r, "Priya").includes("Priya"), `${lang} line`);
      assert.ok(d.knockHint(r, "Priya").includes(r) && d.knockHint(r, "Priya").includes("Priya"), `${lang} hint`);
    }
  }
});

test("knock lines never mention data, servers, AI or recording, and Hindi is Devanagari", () => {
  const banned = /\b(data|server|ai|record(ing|ed)?|grabaci|nagra|dane|serwer)\b|डेटा|सर्वर|रिकॉर्ड/i;
  for (const lang of LANGS) {
    const d = DICTS[lang];
    for (const text of [d.iAmFine, d.knockHint("X", "Y"), d.knockLine("X", "Y"), d.knockThanks]) {
      assert.ok(!banned.test(text), `${lang}: ${text}`);
    }
  }
  for (const text of [DICTS.hi.iAmFine, DICTS.hi.knockLine("X", "Y"), DICTS.hi.knockThanks]) {
    assert.match(text, /[\u0900-\u097F]/);
  }
});

test("button labels match the requirement", () => {
  assert.equal(DICTS.en.iAmFine, "I am fine");
  assert.equal(DICTS.hi.iAmFine, "मैं ठीक हूँ");
  assert.equal(DICTS.es.iAmFine, "Estoy bien");
  assert.equal(DICTS.pl.iAmFine, "Wszystko w porządku");
});

test("saysFine accepts fine phrases and rejects negations", () => {
  const yes: [Lang, string][] = [
    ["en", "yes, I am fine"],
    ["en", "I'm fine"],
    ["en", "I’m alright"],
    ["en", "I am OK thank you"],
    ["en", "don't worry, I am fine"],
    ["es", "estoy bien"],
    ["es", "sí, estoy bien"],
    ["es", "todo bien"],
    ["hi", "मैं ठीक हूँ"],
    ["hi", "ठीक हूं"],
    ["hi", "theek hoon"],
    ["pl", "wszystko w porządku"],
    ["pl", "wszystko dobrze"],
    ["pl", "dobrze się czuję"],
    ["pl", "jestem cała i zdrowa"],
    ["es", "I am fine"],
    ["pl", "I am fine"],
  ];
  for (const [lang, text] of yes) assert.equal(saysFine(lang, text), true, `${lang}: ${text}`);
  const no: [Lang, string][] = [
    ["en", "I'm not fine"],
    ["en", "I am not feeling fine"],
    ["en", "I haven't been alright"],
    ["en", "what time is it"],
    ["es", "no estoy bien"],
    ["es", "estoy mal"],
    ["hi", "ठीक नहीं हूँ"],
    ["hi", "मैं ठीक नहीं हूं"],
    ["hi", "theek nahi hoon"],
    ["pl", "nie czuję się dobrze"],
    ["pl", "nie jest dobrze"],
    ["pl", "nie jestem zdrowa"],
    ["pl", "dzień dobry"],
  ];
  for (const [lang, text] of no) assert.equal(saysFine(lang, text), false, `${lang}: ${text}`);
});

test("a help phrase is still reported by saysHelp next to a fine phrase", () => {
  const text = "I am fine but I fell";
  assert.equal(saysFine("en", text), true);
  assert.equal(saysHelp(text), true);
  // The device only answers a knock when saysHelp is false.
  assert.equal(saysFine("en", text) && !saysHelp(text), false);
});
