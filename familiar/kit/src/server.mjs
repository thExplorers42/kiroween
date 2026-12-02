// Serverless rewrite endpoint (Vercel / any Node (req, res) host).
// Order of answers: precompiled rewrite in the manifest -> in-memory cache -> LLM -> offline fallback.
// Guard rails: per-IP rate limit, per-instance hard cap, input length cap, short LLM timeout.

import { matchError, fallbackRewrite, llmRewrite } from './rewrite.mjs';
import { normalizeMessage } from './compile.mjs';

export function createRewriteHandler({ manifest, env = process.env, perMinute = 12, hardCap = 300, fetchImpl } = {}) {
  const cache = new Map();
  const hits = new Map();
  let llmCalls = 0;
  const baseUrl = env.FAMILIAR_LLM_BASE_URL || env.AZURE_FOUNDRY_OPENAI_V1 || '';
  const apiKey = env.FAMILIAR_LLM_KEY || env.AZURE_FOUNDRY_KEY || '';
  const model = env.FAMILIAR_LLM_MODEL || 'gpt-5.4-mini';
  const cap = Number(env.FAMILIAR_LLM_HARD_CAP || hardCap);

  function limited(ip) {
    const now = Date.now();
    const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
    list.push(now);
    hits.set(ip, list);
    if (hits.size > 5000) hits.clear();
    return list.length > perMinute;
  }

  return async function handler(req, res) {
    res.setHeader('cache-control', 'no-store');
    if (req.method === 'GET') return res.status(200).json({ ok: true, llm: Boolean(baseUrl && apiKey), app: manifest?.app?.name });
    if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
    const message = String(body?.message || '').slice(0, 400).trim();
    if (!message) return res.status(400).json({ error: 'message required' });

    const entry = matchError(manifest, message);
    if (entry?.rewrite) return res.status(200).json({ ...entry.rewrite, source: 'manifest', id: entry.id });

    const key = normalizeMessage(message);
    if (cache.has(key)) return res.status(200).json({ ...cache.get(key), source: 'cache' });

    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anon').split(',')[0].trim();
    const fb = fallbackRewrite({ message, entry, persona: manifest?.persona });
    if (!baseUrl || !apiKey) return res.status(200).json({ ...fb, reason: 'no-llm' });
    if (limited(ip)) return res.status(200).json({ ...fb, reason: 'rate-limited' });
    if (llmCalls >= cap) return res.status(200).json({ ...fb, reason: 'cap' });

    llmCalls++;
    try {
      const out = await llmRewrite({ message, entry, persona: manifest?.persona, app: manifest?.app, baseUrl, apiKey, model, fetchImpl });
      if (cache.size > 500) cache.clear();
      cache.set(key, { quip: out.quip, fix: out.fix });
      return res.status(200).json(out);
    } catch (e) {
      return res.status(200).json({ ...fb, reason: 'llm-error' });
    }
  };
}
