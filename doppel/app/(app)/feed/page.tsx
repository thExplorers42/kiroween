"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Sample, TranscribeResponse, Twin } from "@/lib/types";
import { looksLikeWhatsApp, newId, parseWhatsApp, samplesFromChat, samplesFromPlain, type ParsedChat } from "@/lib/parse";
import { computeProfile } from "@/lib/style";
import { firstTextFromZip } from "@/lib/unzip";
import { describeVoice, embedAll, getDemoTwin, transcribe, ApiFail } from "@/lib/client";
import { pulse } from "@/lib/organs";
import { saveTwin, useConsent, useTwin } from "@/lib/store";
import { DEMO_VOICE_TRANSCRIPT } from "@/lib/seed";
import { Recorder } from "@/components/Recorder";
import s from "./feed.module.css";

type Tab = "paste" | "chat" | "voice";
const MAX_SAMPLES = 2000;
const MAX_EMBED = 800;
const PENDING_KEY = "doppel.pending.v1";

export default function Feed() {
  const router = useRouter();
  const { ready, consent } = useConsent();
  const { twin } = useTwin();
  const [tab, setTab] = useState<Tab>("paste");
  const [name, setName] = useState("");
  const [pending, setPending] = useState<Sample[]>([]);
  const [paste, setPaste] = useState("");
  const [chat, setChat] = useState<ParsedChat | null>(null);
  const [chatErr, setChatErr] = useState<string | null>(null);
  const [voice, setVoice] = useState<(TranscribeResponse & { demo?: boolean }) | null>(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceErr, setVoiceErr] = useState<string | null>(null);
  const [building, setBuilding] = useState<string | null>(null);
  const [buildErr, setBuildErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const restored = useRef(false);

  // Collected messages survive a reload until the twin is built.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PENDING_KEY);
      if (raw) { const v = JSON.parse(raw) as { name?: string; pending?: Sample[] }; if (v.pending?.length) setPending(v.pending); if (v.name) setName(v.name); }
    } catch { /* nothing saved */ }
    restored.current = true;
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    try {
      if (pending.length || name) localStorage.setItem(PENDING_KEY, JSON.stringify({ name, pending }));
      else localStorage.removeItem(PENDING_KEY);
    } catch { /* storage full: it just won't survive a reload */ }
  }, [pending, name]);

  const existing = twin && !twin.demo ? twin : null;
  const total = (existing?.samples.length ?? 0) + pending.length;
  const preview = useMemo(() => (pending.length ? computeProfile([...(existing?.samples ?? []), ...pending]) : null), [pending, existing]);

  if (ready && !consent) {
    return (
      <div className="page stack-lg">
        <h1 className="title">Consent comes first.</h1>
        <p className="muted">Before Doppel reads anything you wrote, agree to the three rules it runs on.</p>
        <Link href="/consent" className="btn primary">Read the three rules</Link>
      </div>
    );
  }

  function add(samples: Sample[], organ: "gut" | "ear" = "gut") {
    if (!samples.length) return;
    pulse(organ, 900);
    pulse("tongue", 1200);
    setPending((p) => {
      const seen = new Set([...(existing?.samples ?? []), ...p].map((x) => x.text));
      const fresh = samples.filter((x) => !seen.has(x.text));
      return [...p, ...fresh].slice(-MAX_SAMPLES);
    });
  }

  async function onFile(f: File) {
    setChatErr(null); setChat(null);
    try {
      let raw: string | null;
      if (/\.zip$/i.test(f.name) || f.type.includes("zip")) raw = await firstTextFromZip(await f.arrayBuffer());
      else raw = await f.text();
      if (!raw) { setChatErr("Couldn't find a chat inside that file. Export the chat without media and try the .txt or .zip again."); return; }
      pulse("gut", 1200);
      if (looksLikeWhatsApp(raw)) {
        const parsed = parseWhatsApp(raw);
        if (!parsed.messages.length) { setChatErr("That looked like WhatsApp but had no messages."); return; }
        setChat(parsed);
      } else {
        add(samplesFromPlain(raw, "text"));
      }
    } catch {
      setChatErr("Couldn't read that file.");
    }
  }

  async function runTranscribe(blob: Blob, filename: string, demo = false) {
    setVoiceBusy(true); setVoiceErr(null); setVoice(null);
    try {
      setVoice({ ...(await transcribe(blob, filename)), demo });
    } catch (e) {
      if (demo) {
        // The Ear is offline: use the stored transcript of the sample note so the flow still works.
        pulse("ear", 900, true);
        setVoice({ segments: DEMO_VOICE_TRANSCRIPT, text: DEMO_VOICE_TRANSCRIPT.map((x) => x.text).join(" "), mode: "offline", demo: true });
      } else {
        setVoiceErr(e instanceof ApiFail && e.status === 429 ? "The Ear has had enough for today. Try again tomorrow, or paste text instead." : "The Ear couldn't hear that one. Try a shorter note, or paste text instead.");
      }
    } finally {
      setVoiceBusy(false);
    }
  }

  async function useSampleNote() {
    const r = await fetch("/demo/voice-note.mp3");
    await runTranscribe(await r.blob(), "voice-note.mp3", true);
  }

  async function build() {
    setBuildErr(null);
    const samples = [...(existing?.samples ?? []), ...pending];
    if (samples.length < 5) { setBuildErr("Give it at least 5 messages first."); return; }
    if (!existing && !name.trim()) { setBuildErr("Add the name your friends call you. It's how the twin introduces itself in the game."); return; }
    const t: Twin = {
      id: existing?.id ?? newId(),
      name: (name.trim() || existing?.name || "").slice(0, 30),
      createdAt: existing?.createdAt ?? Date.now(),
      samples,
      profile: computeProfile(samples),
      vectors: { ...(existing?.vectors ?? {}) },
    };
    pulse("tongue", 1600);
    // Memory: embed the most recent samples that don't have a vector yet.
    const todo = samples.filter((x) => !t.vectors![x.id]).slice(-MAX_EMBED);
    if (todo.length) {
      setBuilding(`Memory: embedding 0 of ${todo.length}`);
      const { vectors, mode } = await embedAll(todo.map((x) => x.text), (d, n) => setBuilding(`Memory: embedding ${d} of ${n}`));
      vectors.forEach((v, i) => { if (v) t.vectors![todo[i].id] = v; });
      if (mode === "offline") setBuilding("Memory is offline. Using word matching instead.");
    }
    setBuilding("Mouth: describing your voice");
    t.voiceNotes = (await describeVoice(t)).notes;
    const res = saveTwin(t);
    if (!res.ok) { setBuilding(null); setBuildErr("This browser is out of storage space. Try fewer messages."); return; }
    setBuilding(null);
    try { localStorage.removeItem(PENDING_KEY); } catch { /* fine */ }
    router.push("/anatomy?new=1");
  }

  return (
    <div className="page stack-lg">
      <div className="stack">
        <h1 className="title">{existing ? `Feed ${existing.name}'s twin more.` : "Give it your words."}</h1>
        <p className="muted" style={{ margin: 0 }}>
          The more you feed it, the closer it gets. 50 messages is a start. 300 is unsettling.
        </p>
      </div>

      {!existing && (
        <label className="stack" style={{ gap: 6 }}>
          <span className="label">What do your friends call you? (required)</span>
          <input className="field" required aria-required="true" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sam" maxLength={30} autoComplete="given-name" />
        </label>
      )}

      <div className={s.tabs} role="group" aria-label="Ways to feed it">
        {([
          ["paste", "Paste", "GUT"],
          ["chat", "Chat export", "GUT"],
          ["voice", "Voice note", "EAR"],
        ] as const).map(([id, label, organ]) => (
          <button key={id} aria-pressed={tab === id} className={`${s.tab} ${tab === id ? s.tabOn : ""}`} onClick={() => setTab(id)}>
            <span>{label}</span>
            <span className={s.organ}>{organ}</span>
          </button>
        ))}
      </div>

      {tab === "paste" && (
        <div className="stack">
          <label htmlFor="paste" className="sr-only">Your messages, one per line</label>
          <textarea
            id="paste"
            className="field"
            rows={7}
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            placeholder={"One message per line. Things you actually sent.\n\nok but did u see that\nomw, 5 min\nhonestly no idea, ask jo"}
          />
          <div className="spread">
            <span className="small muted">{paste.trim() ? `${paste.trim().split(/\n+/).length} lines` : "Tip: copy a few days of a chat and delete the other person's lines."}</span>
            <button className="btn" disabled={!paste.trim()} onClick={() => { add(samplesFromPlain(paste, "paste")); setPaste(""); }}>Add</button>
          </div>
        </div>
      )}

      {tab === "chat" && (
        <div className="stack">
          <div className="card flat">
            <p className="small" style={{ marginTop: 0 }}>
              In WhatsApp: open a chat → ⋮ or contact name → <strong>Export chat</strong> → <strong>Without media</strong>. Choose the .zip or .txt it gives you. It is read in this browser; the file never uploads.
            </p>
            <input ref={fileRef} type="file" accept=".txt,.zip,text/plain,application/zip" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
            <button className="btn block" onClick={() => fileRef.current?.click()}>Choose export file</button>
          </div>
          {chatErr && <p className="notice amber" role="alert">{chatErr}</p>}
          {chat && (
            <div className="card rise">
              <div className="card-head">
                <span className="label">Gut digested {chat.messages.length} messages</span>
              </div>
              <p style={{ margin: "0 0 10px" }}>Which one is you? Only that person&rsquo;s lines are kept. The rest become context.</p>
              <div className="stack" style={{ gap: 8, maxHeight: 360, overflowY: "auto" }}>
                {chat.senders.map((p) => (
                  <button key={p.name} className="btn block" style={{ justifyContent: "space-between" }} onClick={() => { add(samplesFromChat(chat, p.name)); if (!name) setName(p.name.split(" ")[0]); setChat(null); }}>
                    <span>{p.name}</span><span className="label">{p.count} msgs</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "voice" && (
        <div className="stack">
          <p className="small muted" style={{ margin: 0 }}>
            Talk the way you text. A voice note with a friend works too: the Ear splits the speakers and you pick yours.
          </p>
          <Recorder disabled={voiceBusy} onDone={(b, fname) => runTranscribe(b, fname)} />
          <button className="btn ghost" style={{ whiteSpace: "normal", textAlign: "center", padding: "10px 16px" }} disabled={voiceBusy} onClick={useSampleNote}>No mic? Hear how the Ear works on a sample note</button>
          {voiceBusy && <p className="whisper caret" role="status">the ear is listening</p>}
          {voiceErr && <p className="notice amber" role="alert">{voiceErr}</p>}
          {voice && <SpeakerPick voice={voice} onPick={(sp) => {
            const lines = voice.segments.filter((x) => x.speaker === sp).map((x) => x.text.trim()).filter(Boolean);
            add(lines.map((text) => ({ id: newId(), text, source: "voice" as const })), "ear");
            setVoice(null);
          }} />}
        </div>
      )}

      <section className="card" aria-live="polite">
        <div className="card-head">
          <span className="label">{existing ? "Twin" : "Collected"}</span>
          <span className="label">{total} messages</span>
        </div>
        {pending.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>
            {existing ? `It already has ${existing.samples.length} of your messages. Add more above, or go to ` : "Nothing yet. Paste, drop a chat, or record a note. Or "}
            {existing ? <Link href="/draft">Draft</Link> : <button className={s.link} onClick={() => { saveTwin(getDemoTwin()); router.push("/anatomy"); }}>borrow Mara&rsquo;s twin</button>}
            {existing ? "." : " to look around."}
          </p>
        ) : (
          <div className="stack">
            <ul className={s.preview}>
              {pending.slice(-5).reverse().map((x) => <li key={x.id} className="bubble out">{x.text}</li>)}
            </ul>
            {preview && (
              <div className="row wrap small muted" style={{ gap: 14 }}>
                <span>~{preview.avgWords.toFixed(0)} words each</span>
                <span>{Math.round(preview.lowercaseRate * 100)}% lowercase</span>
                {preview.topEmoji[0] && <span>favourite {preview.topEmoji[0].term}</span>}
                {preview.laughs[0] && <span>laughs &ldquo;{preview.laughs[0].term}&rdquo;</span>}
              </div>
            )}
            <div className="row wrap">
              <button className="btn primary" style={{ flex: 1 }} disabled={!!building || (!existing && !name.trim())} onClick={build}>
                {existing ? "Update the twin" : "Build my twin"}
              </button>
              <button className="btn ghost" disabled={!!building} onClick={() => setPending([])}>Clear</button>
            </div>
            {!existing && !name.trim() && <p className="small muted" style={{ margin: 0 }}>Add your name above to build.</p>}
            {total < 40 && <p className="small muted" style={{ margin: 0 }}>Under 40 messages the twin will be a rough sketch.</p>}
          </div>
        )}
        {building && <p className="whisper caret" role="status" style={{ marginBottom: 0 }}>{building}</p>}
        {buildErr && <p className="notice amber" role="alert">{buildErr}</p>}
      </section>
    </div>
  );
}

function SpeakerPick({ voice, onPick }: { voice: TranscribeResponse & { demo?: boolean }; onPick: (speaker: string) => void }) {
  const speakers = Array.from(new Set(voice.segments.map((x) => x.speaker)));
  return (
    <div className="card rise">
      <div className="card-head">
        <span className="label">Ear heard {speakers.length} {speakers.length === 1 ? "voice" : "voices"}</span>
        {voice.mode === "offline" && <span className="tag amber">stored transcript</span>}
      </div>
      <ol className={s.segs}>
        {voice.segments.map((x, i) => (
          <li key={i}><span className={s.spk} data-s={speakers.indexOf(x.speaker)}>{x.speaker}</span><span>{x.text}</span></li>
        ))}
      </ol>
      {voice.demo ? (
        <p className="notice" style={{ margin: "12px 0 0" }}>
          This is Mara talking to her sister, so it stays out of your twin: Doppel only learns from your own words. Record your own note to add it.
        </p>
      ) : (
        <>
          <p style={{ margin: "12px 0 8px" }}>Which voice is yours?</p>
          <div className="row wrap">
            {speakers.map((sp) => (
              <button key={sp} className="btn" onClick={() => onPick(sp)}>Speaker {sp} is me</button>
            ))}
          </div>
          <p className="small muted" style={{ margin: "8px 0 0" }}>Spoken lines teach it your words and length. Casing and punctuation come from what you type.</p>
        </>
      )}
    </div>
  );
}
