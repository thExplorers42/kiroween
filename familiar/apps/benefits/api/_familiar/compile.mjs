// Familiar manifest compiler.
// Reads a host app's .kiro/specs/*/requirements.md + tasks.md and .kiro/steering/*.md
// and produces the tour/flow manifest the browser runtime consumes.
// Pure functions over strings so it is easy to test; fs access lives in compileDir().

import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';
import { createHash } from 'node:crypto';

export const MANIFEST_VERSION = 1;

const unquote = (v) => String(v).trim().replace(/^["']|["']$/g, '');

/**
 * Split Kiro steering front matter. Supports what Kiro documents:
 *   inclusion: always | fileMatch | manual | auto
 *   fileMatchPattern: "glob"  |  ["a", "b"]  |  a YAML list on following lines
 *   name / description (auto mode), plus any flat key we add (familiar: persona).
 */
export function parseFrontMatter(src) {
  const m = /^﻿?---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(src);
  if (!m) return { data: {}, body: src };
  const data = {};
  let listKey = null;
  for (const line of m[1].split(/\r?\n/)) {
    const item = /^\s+-\s+(.+)$/.exec(line);
    if (item && listKey) { data[listKey].push(unquote(item[1])); continue; }
    const kv = /^\s*([A-Za-z0-9_-]+)\s*:\s*(.*?)\s*$/.exec(line);
    if (!kv) continue;
    const [, key, raw] = kv;
    listKey = null;
    if (raw === '') { data[key] = []; listKey = key; continue; }
    if (/^\[.*\]$/.test(raw)) {
      data[key] = raw.slice(1, -1).split(',').map(unquote).filter(Boolean);
      continue;
    }
    data[key] = unquote(raw);
  }
  return { data, body: src.slice(m[0].length) };
}

/** Parse `key="value" key2=value2` attribute strings from a familiar comment. */
export function parseAttrs(str) {
  const out = {};
  const re = /([A-Za-z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+))/g;
  let m;
  while ((m = re.exec(str))) out[m[1]] = m[2] ?? m[3] ?? m[4];
  return out;
}

const stripMd = (s) =>
  s
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]*)\*\*/g, '$1')
    .replace(/\*([^*]*)\*/g, '$1')
    .replace(/(^|[^\w])_([^_\n]+)_(?![\w])/g, '$1$2')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .trim();

/** Turn first-person user-story text into second person for the ghost to say. */
export function toSecondPerson(s) {
  return String(s || '')
    .replace(/\bthe claimant's\b/gi, 'your')
    .replace(/\bthe (claimant|customer|user|shopper)\b/gi, 'you')
    .replace(/\bI am\b/g, 'you are')
    .replace(/\bI'm\b/g, "you're")
    .replace(/\bI've\b/g, "you've")
    .replace(/\bI\b/g, 'you')
    .replace(/\bmyself\b/gi, 'yourself')
    .replace(/\bmy\b/gi, 'your')
    .replace(/\bmine\b/gi, 'yours')
    .replace(/\bme\b/gi, 'you')
    .replace(/\bwe\b/gi, 'you')
    .replace(/\bour\b/gi, 'your')
    .replace(/\bus\b/gi, 'you');
}

const sentence = (s) => {
  const t = s.trim().replace(/\s+/g, ' ');
  if (!t) return t;
  const c = t[0].toUpperCase() + t.slice(1);
  return /[.!?]$/.test(c) ? c : c + '.';
};

/** Turn an error message template with {placeholders} into a RegExp source. */
export function templateToRegex(msg) {
  const esc = msg.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  return '^' + esc.replace(/\\?\{[A-Za-z0-9_]+\\?\}/g, '.+?').replace(/\{[^}]*\}/g, '.+?') + '\\.?$';
}

export function normalizeMessage(s) {
  return String(s).toLowerCase().replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '');
}

/**
 * Pull the condition out of an EARS criterion.
 * "IF the postcode is not a UK postcode, THEN THE System SHALL ..." -> "the postcode is not a UK postcode"
 */
export function earsCondition(text) {
  const m = /^\s*(?:IF|WHEN|WHILE|WHERE)\s+(.+?),?\s+THEN\b/i.exec(text) || /^\s*(?:IF|WHEN|WHILE|WHERE)\s+(.+?),\s+THE\b/i.exec(text);
  return m ? m[1].trim() : null;
}

/** A spec glossary definition meant for the coding agent, not for users. */
export function isPrivateGlossary(definition) {
  return /<!--\s*familiar:\s*private\s*-->/i.test(definition)
    || /`/.test(definition)
    || /(^|\s)#[a-z][\w-]*/i.test(definition)
    || /\b[A-Z][a-z]+(?:_[A-Z][a-z]+)+\b/.test(definition)
    || /\b[\w-]+\/(?=[\s.,;)]|$)|\b[\w-]+\.(?:js|mjs|ts|css|html|json|md)\b/.test(definition);
}

/** Parse one requirements.md document. */
export function parseRequirements(src, specName = 'spec') {
  const { body } = parseFrontMatter(src);
  const lines = body.split(/\r?\n/);
  const spec = { name: specName, title: specName, intro: '', requirements: [], glossary: [] };
  let cur = null;
  let crit = null;
  let section = null; // 'intro' | 'criteria' | null
  const introLines = [];

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    let m;
    if ((m = /^#\s+(.+)/.exec(line)) && !cur) {
      spec.title = stripMd(m[1]).replace(/^Requirements( Document)?\s*[:-]?\s*/i, '') || specName;
      continue;
    }
    if (/^##\s+Introduction/i.test(line)) { section = 'intro'; continue; }
    if (/^##\s+Glossary/i.test(line)) { section = 'glossary'; continue; }
    if (section === 'glossary' && !cur && !/^#{2,3}\s/.test(line)) {
      const g = /^\s*[-*]\s+\*\*(.+?)\*\*\s*:?\s*(.+)$/.exec(line);
      // Kiro's spec glossary is written for the coding agent as well as for users. Only plain-language terms
      // reach users: no system components (Issue_Manager), no definitions that point at code (`public/`,
      // #ids, Snake_Case names), and nothing the author marks <!-- familiar: private -->.
      if (g && !/_/.test(g[1]) && !isPrivateGlossary(g[2])) spec.glossary.push({ term: stripMd(g[1]).replace(/:$/, ''), definition: sentence(stripMd(g[2]).replace(/^:\s*/, '')) });
      continue;
    }
    if ((m = /^###\s+Requirement\s+(\d+)\s*(?::\s*(.+))?$/i.exec(line))) {
      cur = { number: Number(m[1]), title: stripMd(m[2] || `Requirement ${m[1]}`), story: '', role: '', want: '', why: '', attrs: {}, criteria: [] };
      spec.requirements.push(cur);
      section = null; crit = null;
      continue;
    }
    if (/^##\s+/.test(line)) { section = null; continue; }
    if (section === 'intro' && !cur) { if (line.trim()) introLines.push(line.trim()); continue; }
    if (!cur) continue;

    if ((m = /<!--\s*familiar:?\s*(.*?)\s*-->/.exec(line))) {
      Object.assign(crit ? (crit.attrs ||= {}) : cur.attrs, parseAttrs(m[1]));
      continue;
    }
    if ((m = /\*\*User Story:?\*\*:?\s*(.+)/i.exec(line))) {
      cur.story = stripMd(m[1]);
      const s = /As an?\s+(.+?),\s*I want\s+(to\s+)?(.+?)(?:,?\s*so that\s+(.+?))?\.?$/i.exec(cur.story);
      if (s) { cur.role = s[1]; cur.wantVerb = Boolean(s[2]); cur.want = s[3]; cur.why = s[4] || ''; }
      continue;
    }
    if (/^####\s+Acceptance Criteria/i.test(line)) { section = 'criteria'; continue; }
    if (section !== 'criteria') continue;

    if ((m = /^\s{0,3}(\d+)\.\s+(.+)/.exec(line))) {
      crit = { id: `${cur.number}.${m[1]}`, text: stripMd(m[2]), fix: '', field: '' };
      cur.criteria.push(crit);
      continue;
    }
    if (crit && (m = /^\s+[-*]\s+(Fix|Field|Hint)\s*:\s*(.+)/i.exec(line))) {
      const key = m[1].toLowerCase();
      crit[key] = key === 'field' ? m[2].replace(/`/g, '').trim() : stripMd(m[2]);
    }
  }
  spec.intro = stripMd(introLines.join(' '));
  return spec;
}

/**
 * Parse a Kiro bugfix spec (bugfix.md). Expected-behaviour bullets that name an error message
 * become known errors, so a bug fixed in the spec is fixed in the ghost too:
 *   **Expected Behavior (Correct)**
 *   - WHEN the card is declined THEN the system SHALL show "Card declined (51)"
 *     - Fix: Try another card, or ask your bank to allow the payment.
 */
export function parseBugfix(src, specName = 'bugfix') {
  const { body } = parseFrontMatter(src);
  const out = { name: specName, title: specName, kind: 'bugfix', requirements: [], glossary: [], expected: [] };
  let section = '';
  let cur = null;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    let m;
    if ((m = /^#\s+(.+)/.exec(line))) { out.title = stripMd(m[1]).replace(/^Bugfix( Requirements)?( Document)?\s*[:-]?\s*/i, '') || specName; continue; }
    if (/^(#+\s*|\*\*)\s*Expected Behaviou?r/i.test(line)) { section = 'expected'; continue; }
    if (/^(#+\s*|\*\*)\s*(Current|Unchanged) Behaviou?r/i.test(line)) { section = 'other'; continue; }
    if (/^#+\s/.test(line)) { section = ''; continue; }
    if (section !== 'expected') continue;
    if ((m = /^\s{0,3}(?:[-*]|\d+\.)\s+(.+)/.exec(line)) && /SHALL/.test(m[1])) {
      cur = { id: `bug.${out.expected.length + 1}`, text: stripMd(m[1]), fix: '', field: '', hint: '' };
      out.expected.push(cur);
      continue;
    }
    if (cur && (m = /^\s+[-*]\s+(Fix|Field|Hint)\s*:\s*(.+)/i.exec(line))) {
      const key = m[1].toLowerCase();
      cur[key] = key === 'field' ? m[2].replace(/`/g, '').trim() : stripMd(m[2]);
    }
  }
  return out;
}

/** Read Kiro agent hooks: v1 JSON (`.kiro/hooks/*.json`) and legacy `.kiro.hook` files. */
export function parseHooks(files) {
  const hooks = [];
  for (const { name, src } of files) {
    let j;
    try { j = JSON.parse(src); } catch { continue; }
    const list = Array.isArray(j.hooks) ? j.hooks : [j];
    for (const h of list) {
      const trigger = h.trigger || h.when?.type || '';
      const action = h.action?.command || h.action?.prompt || h.then?.command || h.then?.prompt || '';
      hooks.push({
        file: name,
        name: h.name || name,
        trigger,
        matcher: h.matcher || (h.when?.patterns || []).join(', '),
        type: h.action?.type || h.then?.type || '',
        enabled: h.enabled !== false,
        legacy: !Array.isArray(j.hooks),
        regeneratesGhost: /familiar(\.mjs)?\s+build|npm run(?:\s+-s)?\s+familiar\b|familiar_build/.test(action),
      });
    }
  }
  return hooks;
}

/** Parse a tasks.md: which requirement numbers are covered by completed tasks. */
export function parseTasks(src) {
  const tasks = [];
  let cur = null;
  for (const line of src.split(/\r?\n/)) {
    let m;
    if ((m = /^(\s*)-\s+\[([ xX~-])\]\*?\s+(?:(\d+(?:\.\d+)*)\.?\s+)?(.+)/.exec(line))) {
      cur = { indent: m[1].length, done: m[2].toLowerCase() === 'x', id: m[3] || '', title: stripMd(m[4]), requirements: [] };
      tasks.push(cur);
      continue;
    }
    if (cur && (m = /_?Requirements?:\s*([0-9.,\s]+)_?/i.exec(line))) {
      cur.requirements.push(...m[1].split(/[,\s]+/).filter(Boolean));
    }
  }
  const shipped = new Set();
  const planned = new Set();
  for (const t of tasks) {
    for (const r of t.requirements) {
      const major = Number(String(r).split('.')[0]);
      if (!Number.isFinite(major)) continue;
      (t.done ? shipped : planned).add(major);
    }
  }
  return { tasks, shipped, planned, total: tasks.length, done: tasks.filter((t) => t.done).length };
}

/** Parse steering files: persona (familiar steering), app identity, glossary. */
export function parseSteering(files) {
  const out = { app: { name: '', description: '' }, persona: {}, voice: [], never: [], quips: [], glossary: [], tourOrder: [], files: [] };
  for (const { name, src } of files) {
    const { data, body } = parseFrontMatter(src);
    out.files.push({ name, inclusion: data.inclusion || 'always' });
    const isPersona = data.familiar === 'persona' || /^(familiar|ghost)/i.test(basename(name));
    let section = '';
    let firstPara = '';
    let h1 = '';
    for (const raw of body.split(/\r?\n/)) {
      const line = raw.trim();
      let m;
      if ((m = /^#\s+(.+)/.exec(line))) { h1 ||= stripMd(m[1]); continue; }
      if ((m = /^##+\s+(.+)/.exec(line))) { section = m[1].toLowerCase(); continue; }
      if (!section && line && !firstPara && !line.startsWith('-')) firstPara = stripMd(line);
      const bullet = /^[-*]\s+(.+)/.exec(line)?.[1];
      if (!bullet) continue;
      if (/glossary|terms/.test(section)) {
        const g = /^\*\*(.+?)\*\*\s*[:\-]?\s*(.+)$/.exec(bullet) || /^([^:]+):\s*(.+)$/.exec(bullet);
        if (g) out.glossary.push({ term: stripMd(g[1]).replace(/:$/, ''), definition: sentence(stripMd(g[2])) });
        continue;
      }
      if (!isPersona) continue;
      if (/persona|identity/.test(section)) {
        const kv = /^\*{0,2}([A-Za-z ]+?)\*{0,2}\s*:\s*(.+)$/.exec(bullet);
        if (kv) out.persona[kv[1].trim().toLowerCase()] = stripMd(kv[2]);
      } else if (/voice|tone/.test(section)) out.voice.push(stripMd(bullet));
      else if (/never|avoid|don't/.test(section)) out.never.push(stripMd(bullet));
      else if (/\b(quips?|lines|greetings?)\b/.test(section)) out.quips.push(stripMd(bullet).replace(/^"|"$/g, ''));
      else if (/tour order|order/.test(section)) out.tourOrder.push(stripMd(bullet).replace(/`/g, ''));
    }
    if (/^product/i.test(basename(name))) {
      out.app.name ||= data.app || h1.replace(/^Product\s*[:-]?\s*/i, '');
      out.app.description ||= data.description || firstPara;
    }
  }
  return out;
}

const ERROR_RE = /SHALL\s+(?:show|display|return|raise)\s+(?:the\s+|an?\s+)?(?:inline\s+)?(?:error|message|warning)?\s*(?:message\s+)?["“]([^"”]+)["”]/i;
const REVEAL_RE = /^\s*(?:WHEN|IF|WHERE)\s+(.+?),\s+THE\s+.+?\s+SHALL\s+reveal\s+(?:the\s+)?(.+?)\.?$/i;

/** Build the final manifest from parsed parts. */
export function buildManifest({ specs, tasksBySpec = {}, steering, includeUnshipped = false, sources = [], hooks = [] }) {
  const persona = {
    name: steering.persona.name || 'Wisp',
    pronoun: steering.persona.pronoun || 'it',
    tagline: steering.persona.tagline || 'Your mischievous guide',
    voice: steering.voice,
    never: steering.never,
    quips: steering.quips.length ? steering.quips : DEFAULT_QUIPS,
    greeting: steering.persona.greeting || '',
  };

  const order = steering.tourOrder;
  const sortedSpecs = [...specs].sort((a, b) => {
    const ia = order.indexOf(a.name), ib = order.indexOf(b.name);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 1e9 : ia) - (ib === -1 ? 1e9 : ib);
    return a.name.localeCompare(b.name);
  });

  const steps = [];
  const errors = [];
  const warnings = [];
  const pending = [];

  const errorFrom = (spec, c, step) => {
    const em = ERROR_RE.exec(c.text);
    if (!em) return null;
    const message = em[1].trim();
    const cause = earsCondition(c.text) || '';
    if (!c.fix) warnings.push(`${spec.name} ${c.id}: error "${message}" has no "- Fix:" line; the ghost will guess.`);
    return {
      id: `${spec.name}:${c.id}`,
      step,
      message,
      match: /\{[^}]+\}/.test(message) ? { regex: templateToRegex(message) } : { exact: normalizeMessage(message) },
      code: /^([A-Z][A-Z0-9_-]{2,}|[a-z]+(?:_[a-z]+)+):/.exec(message)?.[1] || '',
      cause: cause ? sentence(toSecondPerson(cause)) : '',
      fix: c.fix ? sentence(c.fix) : '',
      field: c.field || c.attrs?.field || '',
      ...(spec.kind === 'bugfix' ? { bugfix: spec.name } : {}),
    };
  };

  for (const spec of sortedSpecs) {
    const t = tasksBySpec[spec.name];
    for (const c of spec.expected || []) {
      const e = errorFrom(spec, c, null);
      if (!e) continue;
      // A bugfix spec's expected behaviour replaces whatever a feature spec said about the same message.
      const i = errors.findIndex((x) => x.message === e.message || (e.code && x.code === e.code));
      if (i >= 0) errors.splice(i, 1, { ...errors[i], ...e, step: errors[i].step, fix: e.fix || errors[i].fix, field: e.field || errors[i].field });
      else errors.push(e);
    }
    for (const req of spec.requirements) {
      const shipped = !t || t.shipped.has(req.number);
      const id = `${spec.name}#${req.number}`;
      const anchor = req.attrs.anchor || '';
      const tips = [];
      let condition = req.attrs.when || '';
      for (const c of req.criteria) {
        const e = errorFrom(spec, c, id);
        if (e) {
          if (!errors.some((x) => x.bugfix && (x.message === e.message || (e.code && x.code === e.code)))) errors.push(e);
          continue;
        }
        const rv = REVEAL_RE.exec(c.text);
        if (rv && !condition) condition = toSecondPerson(rv[1]);
        if (c.hint) tips.push(sentence(c.hint));
      }
      if (!anchor && shipped) warnings.push(`${id} "${req.title}" has no familiar anchor; it will be skipped in the tour.`);
      if (!anchor) continue;
      if (!shipped && !includeUnshipped) { pending.push(id); continue; }
      steps.push({
        id,
        spec: spec.name,
        requirement: req.number,
        title: req.attrs.title || req.title,
        anchor,
        body: req.attrs.say ? sentence(req.attrs.say) : req.want ? sentence(`Here you ${req.wantVerb ? 'can ' : 'get '}${toSecondPerson(req.want)}`) : '',
        why: req.why ? sentence(`So ${toSecondPerson(req.why)}`) : '',
        tips,
        condition: condition ? sentence(`This part only appears ${condition.match(/^(the|a|an)\b/i) ? 'when ' : 'if '}${condition}`) : '',
        shipped,
        tour: req.attrs.tour !== 'off',
        order: req.attrs.order ? Number(req.attrs.order) : undefined,
      });
    }
  }
  steps.sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9));

  const glossary = [...steering.glossary];
  for (const spec of specs) for (const g of spec.glossary || []) if (!glossary.some((x) => x.term.toLowerCase() === g.term.toLowerCase())) glossary.push(g);
  if (sources.length && !hooks.some((h) => h.regeneratesGhost && h.enabled)) warnings.push('No Kiro hook regenerates the manifest. Add one in .kiro/hooks/ so the ghost never goes stale (see the Familiar README).');

  const progress = Object.fromEntries(Object.entries(tasksBySpec).map(([k, v]) => [k, { done: v.done, total: v.total }]));
  const hash = createHash('sha256').update(sources.map((s) => s.src).join('\n')).digest('hex').slice(0, 12);

  return {
    familiar: MANIFEST_VERSION,
    app: { name: steering.app.name || 'This app', description: steering.app.description || '' },
    persona,
    steps,
    errors,
    glossary,
    progress,
    source: {
      hash,
      files: sources.map((s) => s.name),
      steering: steering.files,
      pending,
      hooks: hooks.map(({ name, trigger, regeneratesGhost }) => ({ name, trigger, regeneratesGhost })),
    },
    warnings,
  };
}

export const DEFAULT_QUIPS = [
  'Boo. Small problem.',
  'Even ghosts misfill forms.',
  'I rattled my chains at this one too.',
  'A tiny haunting in this field.',
  'Spooky, but fixable.',
  'The form gremlins struck again.',
];

const readIf = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null);

/** Compile a host app's .kiro directory into a manifest object. */
export function compileDir(kiroDir, { includeUnshipped = false } = {}) {
  const sources = [];
  const specs = [];
  const tasksBySpec = {};
  const specsDir = join(kiroDir, 'specs');
  if (existsSync(specsDir)) {
    for (const name of readdirSync(specsDir).sort()) {
      const dir = join(specsDir, name);
      if (!statSync(dir).isDirectory()) continue;
      const req = readIf(join(dir, 'requirements.md'));
      const bug = readIf(join(dir, 'bugfix.md'));
      if (req) {
        sources.push({ name: `specs/${name}/requirements.md`, src: req });
        specs.push(parseRequirements(req, name));
      } else if (bug) {
        sources.push({ name: `specs/${name}/bugfix.md`, src: bug });
        specs.push(parseBugfix(bug, name));
      } else continue;
      const tasks = readIf(join(dir, 'tasks.md'));
      if (tasks && req) {
        sources.push({ name: `specs/${name}/tasks.md`, src: tasks });
        tasksBySpec[name] = parseTasks(tasks);
      }
    }
  }
  const steeringFiles = [];
  const steeringDir = join(kiroDir, 'steering');
  if (existsSync(steeringDir)) {
    for (const name of readdirSync(steeringDir).sort()) {
      if (!name.endsWith('.md')) continue;
      const src = readFileSync(join(steeringDir, name), 'utf8');
      sources.push({ name: `steering/${name}`, src });
      steeringFiles.push({ name, src });
    }
  }
  const hookFiles = [];
  const hooksDir = join(kiroDir, 'hooks');
  if (existsSync(hooksDir)) {
    for (const name of readdirSync(hooksDir).sort()) {
      if (!/\.(json|kiro\.hook)$/.test(name)) continue;
      hookFiles.push({ name, src: readFileSync(join(hooksDir, name), 'utf8') });
    }
  }
  const steering = parseSteering(steeringFiles);
  return buildManifest({ specs, tasksBySpec, steering, includeUnshipped, sources, hooks: parseHooks(hookFiles) });
}
