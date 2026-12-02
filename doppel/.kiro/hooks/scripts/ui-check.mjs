// UI check for Doppel, run by .kiro/hooks/ui-check.json after a UI file save.
// 1. WCAG AA contrast of the token pairs in app/globals.css.
// 2. Every @keyframes / animation is neutralised under prefers-reduced-motion and html[data-haunt="off"].
// 3. No em or en dashes in the saved file's UI strings.
// Usage: node .kiro/hooks/scripts/ui-check.mjs [savedFile]. Exit 1 with findings on stderr.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("../../../", import.meta.url).pathname;
const findings = [];
const notes = [];

// ---------- 1. contrast ----------
const css = readFileSync(join(root, "app/globals.css"), "utf8");
const rootBlock = css.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
const tokens = Object.fromEntries([...rootBlock.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [m[1], m[2]]));
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
// Spirit photography palette: sepia inks, cyanotype spirit and oxblood on albumen paper and card.
const pairs = ["ink", "ink-2", "dim", "spirit", "blood"].flatMap((fg) => [[fg, "bg"], [fg, "panel"]]);
for (const [fg, bg] of pairs) {
  if (!tokens[fg] || !tokens[bg]) { findings.push(`contrast: token --${fg} or --${bg} missing from :root`); continue; }
  const r = ratio(tokens[fg], tokens[bg]);
  const line = `--${fg} on --${bg}: ${r.toFixed(2)}:1`;
  if (r < 4.5) findings.push(`contrast below WCAG AA 4.5:1, ${line}`);
  else notes.push(line);
}

// ---------- 2. motion ----------
const reducedCatchAll = /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*\*[^{]*\{[^}]*animation-duration:\s*0\.001ms/.test(css);
const offCatchAll = /html\[data-haunt="off"\]\s*\*[^{]*\{[^}]*animation-duration:\s*0\.001ms/.test(css);
if (!reducedCatchAll) findings.push('motion: app/globals.css has no catch-all that stops animations under @media (prefers-reduced-motion: reduce)');
if (!offCatchAll) findings.push('motion: app/globals.css has no catch-all that stops animations under html[data-haunt="off"]');
const cssFiles = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith(".css")) cssFiles.push(p);
  }
};
walk(join(root, "app"));
walk(join(root, "components"));
let animated = 0;
for (const f of cssFiles) {
  const src = readFileSync(f, "utf8");
  const uses = (src.match(/(^|[;{\s])animation(-name)?\s*:/g) ?? []).length;
  if (!uses) continue;
  animated++;
  const ownReduced = /prefers-reduced-motion/.test(src);
  const ownOff = /data-haunt="off"/.test(src);
  if (!reducedCatchAll && !ownReduced) findings.push(`motion: ${relative(root, f)} animates but has no prefers-reduced-motion rule`);
  if (!offCatchAll && !ownOff) findings.push(`motion: ${relative(root, f)} animates but has no html[data-haunt="off"] rule`);
  if (/steps\(1\)[^;]*infinite/.test(src) && /animation:[^;]*\b(0?\.[0-2]\d*s|[1-2]\d{0,2}ms)\b[^;]*infinite/.test(src)) {
    findings.push(`motion: ${relative(root, f)} may flash faster than 3 Hz`);
  }
}
notes.push(`motion: ${animated} animated CSS files, global catch-alls reduced=${reducedCatchAll} off=${offCatchAll}`);

// ---------- 3. dashes in the saved file ----------
const saved = process.argv[2];
if (saved && /\.(tsx|css)$/.test(saved)) {
  try {
    const lines = readFileSync(saved, "utf8").split("\n");
    lines.forEach((l, i) => {
      if (/[—–]/.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l)) findings.push(`copy: em or en dash at ${relative(root, saved)}:${i + 1}: ${l.trim().slice(0, 100)}`);
    });
  } catch {}
}

if (findings.length) {
  console.error(`ui-check found ${findings.length} issue(s):\n- ${findings.join("\n- ")}`);
  process.exit(1);
}
console.log(`ui-check: clean\n${notes.join("\n")}`);
