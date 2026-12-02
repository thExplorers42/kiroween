#!/usr/bin/env node
/**
 * UI check run by the Kiro hook `.kiro/hooks/ui-check.json` after UI files are saved, and by `npm run ui-check`.
 * Checks the rules in .kiro/steering/design-system.md that a script can check:
 *  1. Contrast of the token pairs the UI uses for text (WCAG 2: 4.5:1 body, 3:1 large text and controls), light and dark.
 *  2. Every stylesheet with looping animation is covered by a reduced-motion rule.
 *  3. No pure #000 / #fff in the paper art and device styles (ink and cream instead).
 *  4. No flashing faster than 3 Hz (animation durations under 0.34 s with infinite iteration).
 * Prints a report; exits 1 if a hard rule fails so CI and the hook both see it.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");

function hex(h) {
  h = h.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}
function lum(h) {
  const [r, g, b] = hex(h).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

function tokens(css, selector) {
  const i = css.indexOf(selector);
  if (i < 0) return {};
  const block = css.slice(css.indexOf("{", i) + 1, css.indexOf("}", i));
  const out = {};
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)) out[m[1]] = m[2];
  return out;
}

const globals = read("app/globals.css");
const light = tokens(globals, ":root {");
const dark = { ...light, ...tokens(globals, ':root:not([data-theme="light"])') };

// [foreground, background, minimum, where]
const PAIRS = [
  ["ink", "paper", 4.5, "body text"],
  ["ink-2", "card", 4.5, "secondary text on cards"],
  ["ink-3", "card", 4.5, "muted text on cards"],
  ["ochre-ink", "paper", 4.5, "eyebrow labels"],
  ["calm", "calm-bg", 4.5, "calm status"],
  ["watch", "watch-bg", 4.5, "watch status"],
  ["alert", "alert-bg", 4.5, "alert status"],
  ["lcd", "lcd-bg", 4.5, "device LCD"],
  ["bakelite", "night", 4.5, "device text on night"],
  ["bakelite-2", "night", 4.5, "device secondary text"],
];

let failures = 0;
const lines = [];
for (const [theme, t] of [
  ["light", light],
  ["dark", dark],
]) {
  for (const [fg, bg, min, where] of PAIRS) {
    if (!t[fg] || !t[bg]) continue;
    const r = ratio(t[fg], t[bg]);
    const ok = r >= min;
    if (!ok) failures++;
    lines.push(`${ok ? "PASS" : "FAIL"}  ${theme.padEnd(5)} ${`--${fg} on --${bg}`.padEnd(30)} ${r.toFixed(2)}:1 (min ${min}, ${where})`);
  }
}
// device text on the machine body is a literal colour
for (const [fg, bg, where] of [
  ["#2b2118", light.bakelite, "caption on the machine"],
  ["#241606", "#e0a446", "Talk button label"],
  ["#04140d", "#3fbf8f", "I took it label"],
]) {
  const r = ratio(fg, bg);
  if (r < 4.5) failures++;
  lines.push(`${r >= 4.5 ? "PASS" : "FAIL"}  device ${`${fg} on ${bg}`.padEnd(30)} ${r.toFixed(2)}:1 (min 4.5, ${where})`);
}

function walk(dir, acc = []) {
  for (const f of readdirSync(join(root, dir))) {
    const p = join(dir, f);
    if (f === "node_modules" || f.startsWith(".")) continue;
    if (statSync(join(root, p)).isDirectory()) walk(p, acc);
    else if (p.endsWith(".css")) acc.push(p);
  }
  return acc;
}
const cssFiles = [...walk("app"), ...walk("components")];
const globalReduced = /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation-duration/.test(globals);
for (const f of cssFiles) {
  const css = read(f);
  const loops = [...css.matchAll(/animation:[^;]*infinite/g)].length;
  if (loops && !css.includes("prefers-reduced-motion") && !globalReduced) {
    failures++;
    lines.push(`FAIL  ${f}: ${loops} looping animation(s) with no reduced-motion rule`);
  } else if (loops) {
    lines.push(`PASS  ${f}: ${loops} looping animation(s), reduced motion covered`);
  }
  for (const m of css.matchAll(/animation:\s*[\w-]+\s+(0?\.\d+)s[^;]*infinite/g)) {
    if (parseFloat(m[1]) < 0.34) {
      failures++;
      lines.push(`FAIL  ${f}: looping animation at ${m[1]}s may flash above 3 Hz`);
    }
  }
}
for (const f of ["app/home/home.css", "components/paper/paper.css"]) {
  const css = read(f);
  const pure = [...css.matchAll(/#(000|fff|000000|ffffff)\b/gi)].length;
  lines.push(`${pure ? "WARN" : "PASS"}  ${f}: ${pure} pure black/white colour(s) (use ink and cream)`);
}

// Taste rule: no generic horror costume (design-system.md, "Taste rules").
const banned = /\b(scanlines?|glitch|chromatic|Creepster|Nosifer)\b/i;
function walkAll(dir, acc = []) {
  for (const f of readdirSync(join(root, dir))) {
    const p = join(dir, f);
    if (f === "node_modules" || f.startsWith(".")) continue;
    if (statSync(join(root, p)).isDirectory()) walkAll(p, acc);
    else if (/\.(css|tsx)$/.test(p)) acc.push(p);
  }
  return acc;
}
let costume = 0;
for (const f of [...walkAll("app"), ...walkAll("components")]) {
  read(f).split("\n").forEach((line, i) => {
    if (banned.test(line) && !/ui-check: allow/.test(line)) {
      costume++;
      lines.push(`FAIL  ${f}:${i + 1}: generic horror costume (${line.trim().slice(0, 60)})`);
    }
  });
}
if (costume) failures += costume;
else lines.push("PASS  no scanlines, glitch, chromatic split or horror display fonts");

// Taste rule: elder controls stay 64px+ on the device.
const home = read("app/home/home.css");
for (const sel of [".haunt-device .haunt-opt", ".station", ".msg-btn,", ".type-box input", ".type-box button"]) {
  const i = home.indexOf(sel + (sel.endsWith(",") ? "" : " {"));
  if (i < 0) continue;
  const block = home.slice(i, home.indexOf("}", i));
  const m = block.match(/min-height:\s*(\d+)px/);
  if (m && Number(m[1]) < 64) {
    failures++;
    lines.push(`FAIL  app/home/home.css ${sel.replace(",", "")}: min-height ${m[1]}px is below the 64px elder rule`);
  } else if (m) lines.push(`PASS  app/home/home.css ${sel.replace(",", "")}: min-height ${m[1]}px`);
}

console.log(lines.join("\n"));
console.log(failures ? `\n${failures} UI rule(s) failed.` : "\nAll UI checks passed.");
process.exit(failures ? 1 : 0);
