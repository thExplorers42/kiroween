// Error rewriting shared by the build step (precompute) and the serverless endpoint (runtime).
// Contract: a rewrite is { quip, fix }. The quip makes you smile; the fix tells you what to do.
// The runtime always shows the fix in plain words, so a bad quip can never hide the action.

import { normalizeMessage, DEFAULT_QUIPS } from './compile.mjs';

export function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function matchError(manifest, message) {
  const norm = normalizeMessage(message);
  const errors = manifest?.errors || [];
  for (const e of errors) if (e.match?.exact && e.match.exact === norm) return e;
  for (const e of errors) {
    if (e.match?.regex) { try { if (new RegExp(e.match.regex, 'i').test(String(message).trim())) return e; } catch {} }
  }
  const code = /^([A-Z][A-Z0-9_-]{2,}|[a-z]+(?:_[a-z]+)+):/.exec(String(message).trim())?.[1];
  if (code) for (const e of errors) if (e.code === code) return e;
  return null;
}

const sentence = (s) => {
  const t = String(s || '').trim().replace(/\s+/g, ' ');
  if (!t) return '';
  const c = t[0].toUpperCase() + t.slice(1);
  return /[.!?]$/.test(c) ? c : c + '.';
};

/** Deterministic fix guess for errors nobody wrote a Fix line for. */
export function genericFix(message) {
  const raw = String(message);
  // Stack traces and exceptions are the system's fault: never guess a field-level fix from a class name.
  if (/exception|\bat [\w$.]+\(|\.java:\d|traceback|\bnull ?pointer|undefined is not/i.test(raw)) return 'Something went wrong on our side. Wait a moment and try again; nothing you typed is lost.';
  const m = raw.replace(/^\s*(?:error\s*)?[A-Z0-9_x-]{3,}\s*[:\-]\s*/i, '').trim();
  const l = m.toLowerCase();
  const has = (words) => new RegExp('\\b(' + words + ')\\b').test(l);
  // Signed-out sessions read as "expired" too, so they go first, before the card expiry rule.
  if (/session|unauthori[sz]ed|forbidden|logged out|csrf|token (?:expired|invalid)/i.test(raw)) return 'Sign in again, then try once more. Nothing you typed is lost.';
  if (has('required|mandatory|not populated|missing|empty|blank|cannot be blank|must be provided')) return 'Fill in this field, then continue.';
  if (has('declined?|insufficient|do not honou?r')) return 'Try a different card, or ask your bank to allow the payment.';
  if (has('expired?|expiry')) return 'Check the expiry date, or use a card that has not expired.';
  if (has('postcode|post code|zip|postal code')) return 'Enter the full postcode, like SW1A 1AA.';
  if (has('email|e-mail')) return 'Check the email address has an @ and a domain, like name@example.com.';
  if (has('too long|too many|exceeds?|maximum')) return 'Shorten it to fit the limit.';
  if (has('too short|too few|minimum|at least')) return 'Add a bit more; it is below the minimum.';
  if (has('date')) return 'Check the date, and use the DD/MM/YYYY format.';
  if (has('timeout|timed out|network|unavailable|try again|server|connection|refused|econn\\w*|socket') || /0x[0-9a-f]+/.test(l)) return 'Wait a few seconds and try again. Nothing you typed is lost.';
  if (has('invalid|format|not recogni[sz]ed|malformed|incorrect|must match|pattern|regex')) return 'Check the format of this field and try again.';
  // Never hand the raw text back when it is a code, a path or a single word: the user cannot act on it.
  if (m.split(/\s+/).length < 2 || /\d{3,}|_|[{}<>\\/]|\d+\.\d+\.\d+/.test(m)) return 'Check this field and try again.';
  return sentence(m) || 'Check this field and try again.';
}

export function fallbackRewrite({ message, entry, persona }) {
  const quips = persona?.quips?.length ? persona.quips : DEFAULT_QUIPS;
  const quip = quips[hashString(normalizeMessage(message)) % quips.length];
  return { quip, fix: entry?.fix || genericFix(message), source: 'offline' };
}

export function rewritePrompt({ message, entry, persona, app }) {
  const sys = [
    `You are ${persona?.name || 'Wisp'}, a mischievous but kind ghost who lives inside the web app "${app?.name || 'this app'}". ${app?.description || ''}`,
    'You rewrite dull or cryptic error messages so the user smiles AND knows exactly what to do next.',
    'Return strict JSON: {"quip": string, "fix": string}.',
    'quip: at most 10 words. It names what actually went wrong, playfully, by personifying the data or the form (never the user). Specific beats generic: a quip that would fit any error is a failure. No codes, no jargon, no emoji, no exclamation marks.',
    'fix: one or two short imperative sentences, at most 26 words in total, concrete and literal. Keep any format example, limit, field name or number. No jokes in the fix.',
    'If no author_fix is given, give the most likely safe next step a member of the public can take. Never ask them for internal identifiers, reference codes or system names.',
    'Examples of the style (do not reuse them):',
    '{"original":"PC-01: Postcode failed validation"} -> {"quip":"Your postcode wandered off halfway.","fix":"UK postcodes look like SW1A 1AA, with the space."}',
    '{"original":"Card declined (51)"} -> {"quip":"Your card got cold feet.","fix":"Try another card, or ask your bank to allow this payment."}',
    '{"original":"E1001: Mandatory field not populated"} -> {"quip":"This box is emptier than a haunted house.","fix":"Type your full name, as it appears on your bank account."}',
    ...(persona?.voice || []).map((v) => `Voice rule: ${v}`),
    ...(persona?.never || []).map((v) => `Never: ${v}`),
  ].join('\n');
  const user = JSON.stringify({
    original_error: message,
    known_cause: entry?.cause || undefined,
    author_fix: entry?.fix || undefined,
    field: entry?.field || undefined,
  });
  return [{ role: 'system', content: sys }, { role: 'user', content: user }];
}

export function validateRewrite(obj, fallback) {
  if (!obj || typeof obj !== 'object') return null;
  const quip = String(obj.quip || '').trim().replace(/\s+/g, ' ');
  let fix = String(obj.fix || '').trim().replace(/\s+/g, ' ');
  if (!quip || quip.length > 110) return null;
  if (!fix || fix.length > 200) fix = fallback.fix;
  // An author-written fix always wins: the ghost may joke, never change the instruction.
  if (fallback.authorFix) fix = fallback.authorFix;
  return { quip: sentence(quip), fix: sentence(fix) };
}

export async function llmRewrite({ message, entry, persona, app, baseUrl, apiKey, model = 'gpt-5.4-mini', timeoutMs = 6000, fetchImpl = fetch }) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const body = { model, messages: rewritePrompt({ message, entry, persona, app }), response_format: { type: 'json_object' } };
    if (/^gpt-5/.test(model)) body.reasoning_effort = 'minimal';
    else { body.temperature = 0.8; body.max_tokens = 160; }
    const res = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'api-key': apiKey, authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content || '';
    const parsed = JSON.parse(text.replace(/^```(?:json)?|```$/g, '').trim());
    const fb = fallbackRewrite({ message, entry, persona });
    const v = validateRewrite(parsed, { ...fb, authorFix: entry?.fix });
    if (!v) throw new Error('LLM output failed validation');
    return { ...v, source: 'llm' };
  } finally {
    clearTimeout(timer);
  }
}
