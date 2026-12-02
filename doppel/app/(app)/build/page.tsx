"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Sample, TranscribeResponse, Twin } from "@/lib/types";
import { looksLikeWhatsApp, newId, parseWhatsApp, samplesFromChat, samplesFromPlain, type ParsedChat } from "@/lib/parse";
import { computeProfile } from "@/lib/style";
import { firstTextFromZip } from "@/lib/unzip";
import { averageFeatures, printSummary } from "@/lib/voiceprint";
import { describeVoice, embedAll, transcribe, ApiFail } from "@/lib/client";
import { saveTwin, useTwin } from "@/lib/store";
import { Recorder } from "@/components/Recorder";
import { Voiceprint } from "@/components/Voiceprint";
import s from "./build.module.css";

type Tab = "paste" | "chat" | "voice";
const MAX_SAMPLES = 2000;
const MAX_EMBED = 800;
const MIN = 5;
const PENDING_KEY = "doppel.pending.v1";

export default function Build() {
  const router = useRouter();
  const { twin } = useTwin();
  const [tab, setTab] = useState<Tab>("paste");
  const [name, setName] = useState("");
  const [pending, setPending] = useState<Sample[]>([]);
  const [paste, setPaste] = useState("");
  const [chat, setChat] = useState<ParsedChat | null>(null);
  const [chatErr, setChatErr] = useState<string | null>(null);
  const [voice, setVoice] = useState<TranscribeResponse | null>(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceErr, setVoiceErr] = useState<string | null>(null);
  const [building, setBuilding] = useState<string | null>(null);
  const [buildErr, setBuildErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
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
  const all = useMemo(() => [...(existing?.samples ?? []), ...pending], [existing, pending]);
  const total = all.length;
  const print = useMemo(() => (total ? averageFeatures(all.map((x) => x.text)) : null), [all, total]);
  const pasteLines = paste.split(/\n+/).map((l) => l.trim()).filter(Boolean).length;
  const needName = !existing && !name.trim();

  function add(samples: Sample[]) {
    if (!samples.length) return;
    setPending((p) => {
      const seen = new Set([...(existing?.samples ?? []), ...p].map((x) => x.text));
      const fresh = samples.filter((x) => !seen.has(x.text));
      return [...p, ...fresh].slice(-MAX_SAMPLES);
    });
  }

  async function onFile(f: File) {
    setChatErr(null); setChat(null);
    const notChat = "That isn't a chat file. In WhatsApp, export the chat without media and pick the .zip or .txt it makes.";
    if (!/\.(zip|txt)$/i.test(f.name) && !/^text\/|zip/.test(f.type)) { setChatErr(notChat); return; }
    try {
      let raw: string | null;
      if (/\.zip$/i.test(f.name) || f.type.includes("zip")) raw = await firstTextFromZip(await f.arrayBuffer());
      else raw = await f.text();
      if (!raw) { setChatErr("Couldn't find a chat in that file. In WhatsApp, export the chat without media and pick the .zip or .txt."); return; }
      if (looksBinary(raw)) { setChatErr(notChat); return; }
      if (looksLikeWhatsApp(raw)) {
        const parsed = parseWhatsApp(raw);
        if (!parsed.messages.length) { setChatErr("That looks like a WhatsApp chat, but it has no messages."); return; }
        setChat(parsed);
      } else {
        add(samplesFromPlain(raw, "text"));
      }
    } catch {
      setChatErr("Couldn't read that file.");
    }
  }

  async function runTranscribe(blob: Blob, filename: string) {
    setVoiceBusy(true); setVoiceErr(null); setVoice(null);
    try {
      const v = await transcribe(blob, filename);
      if (!v.segments.length) setVoiceErr("Didn't catch any words. Try again a little closer to the mic, or paste text instead.");
      else setVoice(v);
    } catch (e) {
      setVoiceErr(e instanceof ApiFail && e.status === 429 ? "Voice notes are busy right now. Paste your messages instead." : "Couldn't hear that one. Try a shorter note, or paste your messages instead.");
    } finally {
      setVoiceBusy(false);
    }
  }

  async function build() {
    setBuildErr(null);
    if (total < MIN) { setBuildErr(`Add at least ${MIN} messages first.`); return; }
    if (needName) { setBuildErr("Add your name first. Friends will see it in the game."); return; }
    const t: Twin = {
      id: existing?.id ?? newId(),
      name: (name.trim() || existing?.name || "").slice(0, 30),
      createdAt: existing?.createdAt ?? Date.now(),
      samples: all,
      profile: computeProfile(all),
      vectors: { ...(existing?.vectors ?? {}) },
    };
    const todo = all.filter((x) => !t.vectors![x.id]).slice(-MAX_EMBED);
    if (todo.length) {
      setBuilding(`Reading your messages…`);
      const { vectors } = await embedAll(todo.map((x) => x.text), (d, n) => setBuilding(`Reading your messages… ${d} of ${n}`));
      vectors.forEach((v, i) => { if (v) t.vectors![todo[i].id] = v; });
    }
    setBuilding("Learning how you write…");
    t.voiceNotes = (await describeVoice(t)).notes;
    const res = saveTwin(t);
    if (!res.ok) { setBuilding(null); setBuildErr("This browser is out of space. Try with fewer messages."); return; }
    try { localStorage.removeItem(PENDING_KEY); } catch { /* fine */ }
    router.push("/twin?new=1");
  }

  return (
    <div className="page wide">
      <div className={s.grid}>
        <div className="stack-lg">
          <div className="stack">
            <h1 className="title">{existing ? <>Feed <em>{existing.name}&rsquo;s</em> twin more.</> : <>Build your <em>twin.</em></>}</h1>
            <p className="lede">Give it messages you&rsquo;ve sent. The more it reads, the harder you are to tell apart.</p>
          </div>

          {!existing && (
            <label className="stack" style={{ gap: 6 }}>
              <span className={s.lbl}>Your name</span>
              <input ref={nameRef} className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="What your friends call you" maxLength={30} autoComplete="given-name" />
            </label>
          )}

          <div className="stack">
            <div className={s.tabs} role="tablist" aria-label="Ways to add messages">
              {([["paste", "Paste"], ["chat", "WhatsApp chat"], ["voice", "Voice note"]] as const).map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} className={`${s.tab} ${tab === id ? s.tabOn : ""}`} onClick={() => setTab(id)}>{label}</button>
              ))}
            </div>

            {tab === "paste" && (
              <div className="stack">
                <label htmlFor="paste" className="sr-only">Your messages, one per line</label>
                <textarea id="paste" className="field" rows={7} value={paste} onChange={(e) => setPaste(e.target.value)}
                  placeholder={"One message per line, the way you sent them.\n\nok but did u see that\nomw, 5 min\nhonestly no idea, ask jo"} />
                <div className="spread">
                  <span className="small muted">{pasteLines ? `${pasteLines} ${pasteLines === 1 ? "message" : "messages"}` : "Copy a chat, keep only your lines."}</span>
                  <button className="btn dark" disabled={!pasteLines} onClick={() => { add(samplesFromPlain(paste, "paste")); setPaste(""); }}>Add</button>
                </div>
              </div>
            )}

            {tab === "chat" && (
              <div className="stack">
                <ol className={s.how}>
                  <li>Open a chat in WhatsApp</li>
                  <li>Tap the name, then <strong>Export chat</strong>, <strong>Without media</strong></li>
                  <li>Pick the file here. Only your lines are kept.</li>
                </ol>
                <input ref={fileRef} type="file" accept=".txt,.zip,text/plain,application/zip" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
                <button className="btn dark" onClick={() => fileRef.current?.click()}>Choose the chat file</button>
                {chatErr && <p className="notice warn" role="alert" style={{ margin: 0 }}>{chatErr}</p>}
                {chat && (
                  <div className="card rise stack">
                    <strong>Which one is you?</strong>
                    <div className="stack" style={{ gap: 8, maxHeight: 320, overflowY: "auto" }}>
                      {chat.senders.map((p) => (
                        <button key={p.name} className="btn block" style={{ justifyContent: "space-between" }} onClick={() => { add(samplesFromChat(chat, p.name)); if (!name) setName(p.name.split(" ")[0]); setChat(null); }}>
                          <span>{p.name}</span><span className="muted">{p.count} messages</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === "voice" && (
              <div className="stack">
                <Recorder disabled={voiceBusy} onDone={(b, fname) => runTranscribe(b, fname)} />
                {voiceBusy && <p className="muted" role="status" style={{ margin: 0 }}>Listening…</p>}
                {voiceErr && <p className="notice warn" role="alert" style={{ margin: 0 }}>{voiceErr}</p>}
                {voice && <SpeakerPick voice={voice} onPick={(sp) => {
                  const lines = voice.segments.filter((x) => x.speaker === sp).map((x) => x.text.trim()).filter(Boolean);
                  add(lines.map((text) => ({ id: newId(), text, source: "voice" as const })));
                  setVoice(null);
                }} />}
              </div>
            )}
          </div>
          <p className="small muted" style={{ margin: 0 }}>{tab === "voice" ? "Only your own voice." : "Only messages you wrote."} Your twin is saved in this browser.</p>
        </div>

        <aside className={`card ${s.side}`} aria-live="polite">
          <div className={s.printBox}>
            {print ? <Voiceprint features={print} size={150} weight={1} /> : <div className={s.printEmpty} aria-hidden />}
          </div>
          <div className="stack" style={{ gap: 4, textAlign: "center" }}>
            <strong className={s.count}>{total} {total === 1 ? "message" : "messages"}</strong>
            <span className="muted small">{print && total >= MIN ? printSummary(print) : total ? `${MIN - total > 0 ? `${MIN - total} more to go` : ""}` : "Your print appears as you add messages."}</span>
          </div>
          {pending.length > 0 && (
            <ul className={s.preview}>
              {pending.slice(-3).reverse().map((x) => <li key={x.id} className="bubble me">{x.text}</li>)}
            </ul>
          )}
          <button className="btn primary lg block" disabled={!!building || total < MIN || needName || (!!existing && !pending.length)} onClick={build}>
            {building ?? (existing ? "Update my twin" : "Build my twin")}
          </button>
          {!building && total >= MIN && needName && <button className="textlink" style={{ alignSelf: "center" }} onClick={() => { nameRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); nameRef.current?.focus({ preventScroll: true }); }}>Add your name first</button>}
          {!building && total > 0 && total < 40 && <p className="small muted" style={{ margin: 0 }}>Works from {MIN}. Gets uncanny past 100.</p>}
          {pending.length > 0 && !building && <button className="textlink" style={{ alignSelf: "center" }} onClick={() => setPending([])}>Clear what I added</button>}
          {buildErr && <p className="notice warn" role="alert" style={{ margin: 0 }}>{buildErr}</p>}
          {!existing && <Link href="/play" className={s.alt}>Not now. Play with Alex&rsquo;s twin</Link>}
        </aside>
      </div>
    </div>
  );
}

/** Images, PDFs and other binaries decode to control characters and U+FFFD. Chats don't. */
function looksBinary(t: string): boolean {
  const head = t.slice(0, 4000);
  if (!head) return false;
  const bad = (head.match(/[\u0000-\u0008\u000E-\u001F\uFFFD]/g) ?? []).length;
  return bad / head.length > 0.01;
}

function SpeakerPick({ voice, onPick }: { voice: TranscribeResponse; onPick: (speaker: string) => void }) {
  const speakers = Array.from(new Set(voice.segments.map((x) => x.speaker)));
  if (speakers.length === 1) {
    return (
      <div className="card rise stack">
        <strong>Heard you.</strong>
        <ol className={s.segs}>{voice.segments.map((x, i) => <li key={i}>{x.text}</li>)}</ol>
        <button className="btn dark" onClick={() => onPick(speakers[0])}>Add these lines</button>
      </div>
    );
  }
  return (
    <div className="card rise stack">
      <strong>Heard {speakers.length} voices. Which one is you?</strong>
      <ol className={s.segs}>
        {voice.segments.map((x, i) => (
          <li key={i}><span className={s.spk}>{x.speaker}</span> {x.text}</li>
        ))}
      </ol>
      <div className="row wrap">
        {speakers.map((sp) => <button key={sp} className="btn" onClick={() => onPick(sp)}>I&rsquo;m {sp}</button>)}
      </div>
    </div>
  );
}
