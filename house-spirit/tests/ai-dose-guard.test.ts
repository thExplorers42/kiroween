import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

for (const k of ["AZURE_FOUNDRY_KEY", "AZURE_FOUNDRY_OPENAI_V1", "AZURE_FOUNDRY_RESOURCE", "DATABASE_URL", "POSTGRES_URL"]) {
  delete process.env[k];
}
register("./route-hooks.mjs", import.meta.url);

const { chat, guardDoseAction } = await import("../lib/ai.ts");
const { parseIntent } = await import("../lib/intent.ts");
const { EMPTY_MEMORY } = await import("../lib/types.ts");

const ctx = {
  elderName: "Asha",
  familyName: "Priya",
  localTime: "09:00",
  dueMeds: ["Metformin"],
  nextMed: null,
  unplayedMessages: 0,
  history: [],
  todayMeds: ["Metformin at 09:00"],
  people: [],
  places: [],
  notes: [],
};

const NEG = [
  ["en", "I didn't take it"],
  ["en", "I have not taken it"],
  ["es", "no la tomé"],
  ["es", "todavía no la he tomado"],
  ["hi", "maine dawa nahi li"],
  ["hi", "मैंने दवा नहीं ली"],
  ["hi", "abhi nahi li"],
] as const;

const POS = [
  ["en", "no, I took it"],
  ["es", "sí, ya la tomé"],
  ["hi", "haan, le li"],
] as const;

test("offline chat never records a dose for a negated sentence", async () => {
  for (const [lang, text] of NEG) {
    const r = await chat(lang, text, ctx);
    assert.equal(r.source, "offline");
    assert.notEqual(r.action, "dose_taken", `${lang}: ${text}`);
  }
});

test("a positive answer is recognised before any model is asked, and a negated one never is", () => {
  for (const [lang, text] of POS) assert.equal(parseIntent(lang, text, EMPTY_MEMORY).type, "took_it", `${lang}: ${text}`);
  for (const [lang, text] of NEG) assert.notEqual(parseIntent(lang, text, EMPTY_MEMORY).type, "took_it", `${lang}: ${text}`);
});

test("guardDoseAction drops the model's dose_taken when the words deny it", () => {
  for (const [lang, text] of NEG) assert.equal(guardDoseAction(lang, text, "dose_taken"), null, `${lang}: ${text}`);
});

test("guardDoseAction keeps dose_taken for positive and neutral words and passes other actions", () => {
  for (const [lang, text] of POS) assert.equal(guardDoseAction(lang, text, "dose_taken"), "dose_taken");
  assert.equal(guardDoseAction("en", "all done with breakfast", "dose_taken"), "dose_taken");
  assert.equal(guardDoseAction("en", "I have not heard", "help"), "help");
  assert.equal(guardDoseAction("en", "hello", null), null);
});
