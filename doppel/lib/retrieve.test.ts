import { test } from "node:test";
import assert from "node:assert/strict";
import { DIMS, briefFor, cosine, dequantize, lexicalScore, quantize, topK } from "./retrieve.ts";
import { emptyProfile } from "./style.ts";
import type { Twin } from "./types.ts";

function rand(seed: number) {
  let a = seed;
  return () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
}

test("quantize/dequantize round trip keeps cosine > 0.99", () => {
  const r = rand(7);
  const v = Float32Array.from({ length: DIMS }, () => r());
  const b64 = quantize(v);
  const back = dequantize(b64);
  assert.equal(back.length, DIMS);
  assert.ok(cosine(v, back) > 0.99);
  assert.ok(Math.abs(cosine(back, back) - 1) < 1e-6);
  assert.equal(dequantize(quantize([3, 0, -4]))[0], Math.fround(76 / 127));
});

test("lexicalScore ranges 0..1 and prefers overlap", () => {
  assert.equal(lexicalScore("", "x"), 0);
  const hi = lexicalScore("are you coming to dinner tonight", "coming to dinner tonight?");
  const lo = lexicalScore("are you coming to dinner tonight", "my cat is asleep");
  assert.ok(hi > 0.5 && hi <= 1, String(hi));
  assert.ok(lo < 0.15, String(lo));
});

const twin: Twin = {
  id: "t",
  name: "Mara",
  createdAt: 0,
  profile: emptyProfile(),
  samples: [
    { id: "a", text: "lmaooo no way", source: "paste" },
    { id: "b", text: "ok omw", source: "whatsapp", context: "dinner at 8 tonight?" },
    { id: "c", text: "pizza is genuinely the best food", source: "paste" },
    { id: "d", text: "i miss u", source: "paste" },
    { id: "e", text: "wait who said that", source: "paste" },
    { id: "f", text: "lmaooo no way", source: "paste" },
    { id: "g", text: "honestly same", source: "paste" },
  ],
};

test("topK lexical uses text and context, fills distinct, deterministic", () => {
  const r = topK(twin, "want pizza for dinner tonight?", null, 4);
  assert.equal(r.length, 4);
  assert.deepEqual(new Set(r.map((s) => s.id)).size, 4);
  assert.ok(["b", "c"].includes(r[0].id) && ["b", "c"].includes(r[1].id));
  assert.equal(new Set(r.map((s) => s.text)).size, 4);
  assert.deepEqual(topK(twin, "want pizza for dinner tonight?", null, 4), r);
  assert.equal(topK(twin, "x", null, 50).length, 6); // duplicate text dropped
});

test("topK uses vectors when present", () => {
  const unit = (i: number) => quantize(Array.from({ length: DIMS }, (_, j) => (j === i ? 1 : 0)));
  const t: Twin = { ...twin, vectors: Object.fromEntries(twin.samples.map((s, i) => [s.id, unit(i)])) };
  const r = topK(t, "unrelated words", unit(3), 2);
  assert.equal(r[0].id, "d");
});

test("briefFor builds a compact brief", () => {
  const b = briefFor({ ...twin, voiceNotes: "short" }, "dinner tonight", null, 3);
  assert.equal(b.name, "Mara");
  assert.equal(b.examples.length, 3);
  assert.equal(b.examples[0].text, "ok omw");
  assert.equal(b.examples[0].context, "dinner at 8 tonight?");
  assert.equal(b.voiceNotes, "short");
});
