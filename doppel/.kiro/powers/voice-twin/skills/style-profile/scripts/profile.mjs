#!/usr/bin/env node
// Portable stylometric summary of a file of messages, one per line. Prints numbers only.
import { readFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("usage: profile.mjs <messages.txt>");
  process.exit(1);
}
const lines = readFileSync(file, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
if (lines.length === 0) {
  console.error("no messages in file");
  process.exit(1);
}
const words = (s) => s.split(/\s+/).filter(Boolean);
const rate = (pred) => (lines.filter(pred).length / lines.length).toFixed(2);
const counts = (re) => {
  const m = new Map();
  for (const l of lines) for (const w of l.toLowerCase().match(re) ?? []) m.set(w, (m.get(w) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([k, v]) => `${k}(${v})`).join(", ") || "none";
};
const lens = lines.map((l) => words(l).length);
const avg = lens.reduce((a, b) => a + b, 0) / lens.length;
const std = Math.sqrt(lens.reduce((a, b) => a + (b - avg) ** 2, 0) / lens.length);
const SHORT = /\b(u|ur|tbh|idk|rn|ngl|imo|btw|omw|bc|pls|thx|tho|ok|k|ya|yeah)\b/g;
const LAUGH = /\b(?:a?ha(?:ha)+h?|he(?:he)+|lo+l|lmf?a+o+|rofl)\b/g;
const openers = new Map();
for (const l of lines) {
  const w = words(l.toLowerCase())[0]?.replace(/[^\p{L}\p{N}']/gu, "");
  if (w) openers.set(w, (openers.get(w) ?? 0) + 1);
}
const topOpeners = [...openers].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([k, v]) => `${k}(${v})`).join(", ");

console.log(`messages     ${lines.length}`);
console.log(`avg words    ${avg.toFixed(1)} (std ${std.toFixed(1)})`);
console.log(`lowercase    ${rate((l) => l === l.toLowerCase())}`);
console.log(`period end   ${rate((l) => /[^.]\.$/.test(l))}`);
console.log(`question     ${rate((l) => l.includes("?"))}`);
console.log(`exclaim      ${rate((l) => l.includes("!"))}`);
console.log(`emoji        ${rate((l) => /\p{Extended_Pictographic}/u.test(l))}`);
console.log(`laughs       ${counts(LAUGH)}`);
console.log(`shorthand    ${counts(SHORT)}`);
console.log(`openers      ${topOpeners}`);
