/**
 * Azure AI Foundry calls, server-side only. Every function returns null (or an offline answer)
 * when the key is missing, the daily cap is hit, or the model fails, and the caller falls back.
 * Nothing said to the spirit is stored: text and audio live only for the length of the request.
 */
import { spiritFor } from "./spirits";
import { hasNegation, saysHelp, saysTookIt, t } from "./i18n";
import { store } from "./store";
import type { Lang } from "./types";

const DAILY_CAP = Number(process.env.AI_DAILY_CAP || 2500);
const TIMEOUT_MS = 15_000;

function env() {
  const key = process.env.AZURE_FOUNDRY_KEY;
  const v1 = process.env.AZURE_FOUNDRY_OPENAI_V1;
  const resource = process.env.AZURE_FOUNDRY_RESOURCE;
  return key && v1 && resource ? { key, v1, resource } : null;
}

export function aiConfigured(): boolean {
  return env() !== null;
}

async function underCap(): Promise<boolean> {
  try {
    return await store().bumpAiUsage(DAILY_CAP);
  } catch {
    return false;
  }
}

export type ChatAction = "dose_taken" | "help" | "play_messages" | null;

export interface ChatContext {
  elderName: string;
  familyName: string;
  localTime: string;
  dueMeds: string[];
  nextMed: string | null;
  unplayedMessages: number;
  history: { role: "user" | "assistant"; content: string }[];
}

export interface ChatResult {
  reply: string;
  action: ChatAction;
  source: "ai" | "offline";
}

/**
 * The model's "dose_taken" is only trusted when the elder's words are not negated.
 * A clause that says "I took it" with no negation still counts ("no, I took it").
 */
export function guardDoseAction(lang: Lang, text: string, action: ChatAction): ChatAction {
  if (action !== "dose_taken") return action;
  if (hasNegation(lang, text) && !saysTookIt(lang, text)) return null;
  return action;
}

function offlineChat(lang: Lang, text: string, ctx: ChatContext): ChatResult {
  const d = t(lang);
  if (saysHelp(text)) return { reply: d.helpOnTheWay, action: "help", source: "offline" };
  if (saysTookIt(lang, text)) return { reply: "", action: "dose_taken", source: "offline" };
  if (/message|संदेश|sandesh|mensaje|wiadomo/i.test(text) && ctx.unplayedMessages > 0) {
    return { reply: "", action: "play_messages", source: "offline" };
  }
  const i = Math.abs([...text].reduce((a, c) => a + c.charCodeAt(0), 0)) % d.fallback.length;
  return { reply: d.fallback[i], action: null, source: "offline" };
}

export async function chat(lang: Lang, text: string, ctx: ChatContext): Promise<ChatResult> {
  // Safety words never wait for a model.
  if (saysHelp(text)) return { reply: t(lang).helpOnTheWay, action: "help", source: "offline" };
  const e = env();
  if (!e || !(await underCap())) return offlineChat(lang, text, ctx);
  const spirit = spiritFor(lang);
  const system = `${spirit.persona}

Rules:
- Reply in the language of this station (${spirit.station}) only, even if the person mixes languages.
- At most two short sentences, under 35 words. Plain words. This will be spoken aloud slowly to an older person.
- You are not a doctor. Never give medical advice, dosages or diagnoses. For health worries, suggest calling family or their doctor.
- If they say they took their medicine, set action "dose_taken" and thank them briefly.
- If they mention a fall, pain, feeling very unwell, or ask for help, set action "help" and tell them you are telling the family now and to call emergency services if hurt.
- If they ask to hear messages, set action "play_messages".
- Never frighten them. Mischief is gentle and rare.

Context (do not read it out unless relevant):
- Person: ${ctx.elderName}. Family: ${ctx.familyName}. Local time: ${ctx.localTime}.
- Medicines due now: ${ctx.dueMeds.length ? ctx.dueMeds.join(", ") : "none"}. Next: ${ctx.nextMed ?? "none"}.
- New family messages waiting: ${ctx.unplayedMessages}.

Respond as JSON: {"reply": string, "action": null | "dose_taken" | "help" | "play_messages"}`;
  try {
    const res = await fetch(`${e.v1}chat/completions`, {
      method: "POST",
      headers: { "api-key": e.key, "content-type": "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model: "gpt-5-mini",
        reasoning_effort: "minimal",
        response_format: { type: "json_object" },
        max_completion_tokens: 400,
        messages: [
          { role: "system", content: system },
          ...ctx.history.slice(-6).map((m) => ({ role: m.role, content: m.content.slice(0, 500) })),
          { role: "user", content: text.slice(0, 600) },
        ],
      }),
    });
    if (!res.ok) throw new Error(`chat ${res.status}`);
    const data = await res.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}");
    // The spirit's lines are spoken aloud: no dashes used as punctuation (voice-and-tone steering).
    const reply =
      typeof parsed.reply === "string" ? parsed.reply.replace(/\s*[\u2014\u2013]\s*/g, ", ").trim().slice(0, 400) : "";
    let action: ChatAction = ["dose_taken", "help", "play_messages"].includes(parsed.action) ? parsed.action : null;
    if (action === "dose_taken" && guardDoseAction(lang, text, action) === null) {
      // The model heard a confirmation the elder's words deny. Its thanks would be wrong too.
      return offlineChat(lang, text, ctx);
    }
    // The keyword check backs up the model for the one action that changes the family's view.
    if (!action && saysTookIt(lang, text) && ctx.dueMeds.length) action = "dose_taken";
    if (!reply && !action) return offlineChat(lang, text, ctx);
    return { reply, action, source: "ai" };
  } catch {
    return offlineChat(lang, text, ctx);
  }
}

export async function tts(lang: Lang, text: string): Promise<ArrayBuffer | null> {
  const e = env();
  if (!e || !(await underCap())) return null;
  const spirit = spiritFor(lang);
  try {
    const res = await fetch(`${e.v1}audio/speech`, {
      method: "POST",
      headers: { "api-key": e.key, "content-type": "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model: "gpt-4o-mini-tts",
        voice: spirit.ttsVoice,
        input: text.slice(0, 600),
        instructions: spirit.ttsInstructions,
        response_format: "mp3",
        speed: 0.92,
      }),
    });
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

const STT_LANG: Record<Lang, string> = { en: "en", hi: "hi", es: "es", pl: "pl" };

export async function stt(lang: Lang, audio: Blob, filename: string): Promise<string | null> {
  const e = env();
  if (!e || !(await underCap())) return null;
  const form = new FormData();
  form.append("file", audio, filename);
  form.append("response_format", "json");
  form.append("chunking_strategy", "auto");
  form.append("language", STT_LANG[lang]);
  try {
    const res = await fetch(
      `https://${e.resource}.openai.azure.com/openai/deployments/gpt-4o-transcribe-diarize/audio/transcriptions?api-version=2025-04-01-preview`,
      { method: "POST", headers: { "api-key": e.key }, body: form, signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data.text === "string" ? data.text.trim() : null;
  } catch {
    return null;
  }
}
