"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import type { RoomPublic, RoundPublic } from "@/lib/types";
import { rooms, ApiFail } from "@/lib/client";
import { pulse } from "@/lib/organs";
import { forgetRoom, isDemoRoom, getRooms, updateStats, useHydrated } from "@/lib/store";
import { FRIEND_QUESTIONS } from "@/lib/seed";
import { Guess } from "@/components/Guess";
import { plural } from "@/lib/plural";
import s from "./room.module.css";

const POLL_MS = 1500;
const COUNTED_KEY = "doppel.counted.v1";

export default function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = use(params);
  const code = raw.toUpperCase();
  const ready = useHydrated();
  const [room, setRoomRaw] = useState<RoomPublic | null>(null);
  // Older builds or an empty name: never print "You" as the host's name.
  const setRoom = useCallback((r: RoomPublic) => setRoomRaw({ ...r, hostName: r.hostName?.trim() || "your friend" }), []);
  const [gone, setGone] = useState(false);
  const [netErr, setNetErr] = useState(false);
  const hostToken = ready ? getRooms()[code] : undefined;

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const r = await rooms.get(code, signal);
      setRoom(r); setNetErr(false);
      pulse("nerves", 500);
    } catch (e) {
      if (e instanceof ApiFail && e.status === 404) { setGone(true); forgetRoom(code); }
      else if (!(e instanceof DOMException)) setNetErr(true);
    }
  }, [code, setRoom]);

  // Poll while the tab is visible.
  useEffect(() => {
    if (gone) return;
    const ctl = new AbortController();
    refresh(ctl.signal);
    const id = setInterval(() => { if (document.visibilityState === "visible") refresh(ctl.signal); }, POLL_MS);
    return () => { clearInterval(id); ctl.abort(); };
  }, [refresh, gone]);

  if (gone) {
    return (
      <div className="page stack-lg">
        <p className="label">Room {code}</p>
        <h1 className="title">This room is gone.</h1>
        <p className="muted" style={{ margin: 0 }}>Rooms delete themselves after 24 hours, or when the host deletes them. Nothing from it is kept.</p>
        <Link href="/play" className="btn primary">Play Who&rsquo;s real?</Link>
      </div>
    );
  }
  if (!room || !ready) return <div className="page"><p className="whisper caret">connecting to room {code}</p></div>;

  const open = room.rounds.find((r) => r.status !== "revealed");
  const last = room.rounds[room.rounds.length - 1];
  const revealed = room.rounds.filter((r) => r.status === "revealed");

  return (
    <div className="page stack-lg">
      <header className="stack">
        <div className="spread">
          <p className="label">Who&rsquo;s real? · room <span className="mono">{code}</span></p>
          <span className="row" style={{ gap: 6 }}><span className={`dot ${netErr ? "" : "live"}`} /><span className="label">{netErr ? "reconnecting" : "live"}</span></span>
        </div>
        <Scoreboard room={room} revealed={revealed.length} host={!!hostToken} />
      </header>
      {hostToken ? (
        <HostView room={room} code={code} hostToken={hostToken} open={open} last={last} onChange={setRoom} onGone={() => setGone(true)} />
      ) : (
        <FriendView room={room} code={code} open={open} last={last} onChange={setRoom} />
      )}
      {revealed.length > 1 && <EarlierRounds rounds={revealed.slice(0, -1)} hostName={room.hostName} />}
      <p className="small muted">
        The twin&rsquo;s answers are machine-made. An AI (Doppel) writes them from {`${room.hostName}'s`} past messages. This room and everything in it deletes itself {timeLeft(room.expiresAt)}.
      </p>
    </div>
  );
}

function timeLeft(at: number) {
  const h = Math.max(0, Math.round((at - Date.now()) / 3600000));
  return h <= 1 ? "within the hour" : `in ${h} hours`;
}

function Scoreboard({ room, revealed, host }: { room: RoomPublic; revealed: number; host: boolean }) {
  const title = host ? (room.guest ? `${room.guest} is in your room.` : "Your room is open.") : `Is it really ${room.hostName}?`;
  if (!revealed) return <h1 className="title">{title}</h1>;
  const told = revealed - room.fooled;
  return (
    <div className={s.score}>
      <h1 className="sr-only">{title}</h1>
      <div>
        <span className={s.big}>{room.fooled}<span>/{revealed}</span></span>
        <span className="label">{host ? "times your friend picked the twin" : "times the twin fooled you"}</span>
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        {host
          ? told >= room.fooled ? `They can still tell you apart (${told} of ${plural(revealed, "round")}).` : revealed >= 3 ? `Your twin is winning. To them, it is more you than you are.` : `Your twin got one past them. Play a few more rounds.`
          : told >= room.fooled ? `You found the real ${room.hostName} in ${told} of ${plural(revealed, "round")}.` : `You trust the twin more than ${room.hostName}.`}
      </p>
    </div>
  );
}

// ---------------- host ----------------
function HostView({ room, code, hostToken, open, last, onChange, onGone }: {
  room: RoomPublic; code: string; hostToken: string; open?: RoundPublic; last?: RoundPublic;
  onChange: (r: RoomPublic) => void; onGone: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const link = typeof window !== "undefined" ? `${window.location.origin}/r/${code}` : `/r/${code}`;

  // Count each revealed round once toward the replacement meter.
  useEffect(() => {
    let counted: string[] = [];
    try { counted = JSON.parse(localStorage.getItem(COUNTED_KEY) || "[]"); } catch { /* none */ }
    const fresh = room.rounds.filter((r) => r.status === "revealed" && !counted.includes(`${code}:${r.n}`));
    if (!fresh.length || isDemoRoom(code)) return;
    const picked = fresh.filter((r) => r.guess !== r.humanIndex).length;
    updateStats((st) => ({ ...st, friendGuesses: st.friendGuesses + fresh.length, friendPickedTwin: st.friendPickedTwin + picked }));
    try { localStorage.setItem(COUNTED_KEY, JSON.stringify([...counted, ...fresh.map((r) => `${code}:${r.n}`)].slice(-500))); } catch { /* ignore */ }
  }, [room, code]);

  async function share() {
    const data = { title: "Who's real?", text: `One of us is me. One is my twin. Ask a question and guess.`, url: link };
    try {
      if (navigator.share) { await navigator.share(data); return; }
    } catch { /* cancelled */ }
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  }

  async function submit() {
    if (!open || !text.trim()) return;
    setBusy(true); setErr(null);
    try {
      pulse("mouth", 1800);
      onChange(await rooms.answer(code, hostToken, open.n, text.trim()));
      setText("");
    } catch (e) {
      setErr(e instanceof ApiFail && e.status === 409 ? "That round already has your answer." : "Couldn't send. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function del() {
    try {
      await fetch(`/api/rooms/${code}`, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ hostToken }) });
    } catch { /* expires anyway */ }
    forgetRoom(code);
    onGone();
  }

  return (
    <div className="stack-lg">
      {!open && last && last.status === "revealed" && last.answers && (
        <div className="stack">
          <span className="label">Last round · {last.asker} asked</span>
          <h2 className={s.q} dir="auto">&ldquo;{last.question}&rdquo;</h2>
          <Guess answers={last.answers} humanIndex={last.humanIndex} guess={last.guess} humanName={room.hostName}
            verdict={last.guess === last.humanIndex ? `${last.asker} picked you.` : `${last.asker} picked your twin.`} pickedBy={last.asker} />
        </div>
      )}

      {(!open) && (
        <div className="card stack">
          <span className="label">{room.rounds.length ? "Waiting for the next question" : room.guest ? `${room.guest} joined` : "Send this link to a friend"}</span>
          <div className={s.link}><span className="mono small">{link.replace(/^https?:\/\//, "")}</span></div>
          <button className="btn primary block" onClick={share}>{copied ? "Link copied" : "Share the link"}</button>
          <p className="small muted" style={{ margin: 0 }}>They ask a question. You answer here. Your twin answers too. They guess which one is you.</p>
          <p className="whisper caret" style={{ margin: 0 }} role="status">{room.guest ? `${room.guest.toLowerCase()} is thinking of a question` : "waiting for someone to open the link"}</p>
        </div>
      )}

      {open && open.status === "waiting" && (
        <div className="card stack rise">
          <span className="label">{open.asker} asks</span>
          <h2 className={s.q}>&ldquo;{open.question}&rdquo;</h2>
          {!busy && !open.humanAnswered ? (
            <>
              <label htmlFor="host-answer" className="sr-only">Your answer</label>
              <textarea id="host-answer" className="field" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="answer the way you'd text it" maxLength={500} />
              <button className="btn primary block" disabled={!text.trim()} onClick={submit}>Send my answer</button>
              <p className="small muted" style={{ margin: 0 }}>Your twin never sees your answer, only how long it is.</p>
            </>
          ) : (
            <p className="whisper caret">your twin is answering as you</p>
          )}
          {err && <p className="notice amber" role="alert">{err}</p>}
        </div>
      )}

      {open && open.status === "guessing" && open.answers && (
        <div className="stack rise">
          <span className="label">{open.asker} is deciding which one is you</span>
          <h2 className={s.q}>&ldquo;{open.question}&rdquo;</h2>
          <Guess answers={open.answers} humanName={room.hostName} />
          <p className="whisper caret">they are reading both. they are hesitating</p>
        </div>
      )}

      <div className="card flat stack">
        {!confirmDel ? (
          <button className="btn danger" onClick={() => setConfirmDel(true)}>Delete this room now</button>
        ) : (
          <div className="row wrap">
            <button className="btn danger" onClick={del}>Yes, delete everything in it</button>
            <button className="btn ghost" onClick={() => setConfirmDel(false)}>Keep it</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------- friend ----------------
function FriendView({ room, code, open, last, onChange }: {
  room: RoomPublic; code: string; open?: RoundPublic; last?: RoundPublic; onChange: (r: RoomPublic) => void;
}) {
  const [name, setName] = useState("");
  const [named, setNamed] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const suggestions = useRef(FRIEND_QUESTIONS.slice().sort(() => Math.random() - 0.5).slice(0, 4)).current;

  useEffect(() => {
    try { const n = sessionStorage.getItem("doppel.friendName"); if (n) { setName(n); setNamed(true); } } catch { /* none */ }
  }, []);

  async function ask() {
    if (!q.trim()) return;
    setBusy(true); setErr(null);
    try { onChange(await rooms.ask(code, name.trim() || "a friend", q.trim())); setQ(""); }
    catch (e) { setErr(e instanceof ApiFail && e.status === 409 ? "There's already a question in play." : "Couldn't send that. Try again."); }
    finally { setBusy(false); }
  }

  async function guess(g: 0 | 1) {
    if (!open) return;
    try { onChange(await rooms.guess(code, open.n, g)); } catch { setErr("Couldn't send your guess. Try again."); }
  }

  if (!named) {
    return (
      <div className="card stack">
        <p style={{ margin: 0 }}>{room.hostName} has a twin that writes like them. Ask a question. Two answers come back. One is {room.hostName}.</p>
        <label className="stack" style={{ gap: 6 }}>
          <span className="small" style={{ color: "var(--ink-2)" }}>Your name</span>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="so they know who's asking" autoComplete="given-name" />
        </label>
        <button className="btn primary block" disabled={!name.trim()} onClick={() => {
          try { sessionStorage.setItem("doppel.friendName", name.trim()); } catch { /* ignore */ }
          rooms.join(code, name.trim()).then(onChange).catch(() => { /* presence is optional */ });
          setNamed(true);
        }}>Join the room</button>
      </div>
    );
  }

  const showAsk = !open;
  return (
    <div className="stack-lg">
      {!open && last?.status === "revealed" && last.answers && (
        <div className="stack">
          <span className="label">You asked</span>
          <h2 className={s.q} dir="auto">&ldquo;{last.question}&rdquo;</h2>
          <Guess answers={last.answers} humanIndex={last.humanIndex} guess={last.guess} humanName={room.hostName} />
          <div className="card flat stack rise" style={{ marginTop: 8 }}>
            <p style={{ margin: 0 }}>Could your friends tell you apart from your twin?</p>
            <Link href="/consent" className="btn block">Build your own twin</Link>
          </div>
        </div>
      )}

      {showAsk && (
        <div className="card stack">
          <label htmlFor="friend-q" className="label">{room.rounds.length ? "Ask another" : `Ask ${room.hostName} anything`}</label>
          <textarea id="friend-q" className="field" rows={2} value={q} onChange={(e) => setQ(e.target.value)} maxLength={280} placeholder="something only the real one would answer right" />
          <div className="chips">{suggestions.map((x) => <button key={x} className="chip" onClick={() => setQ(x)}>{x}</button>)}</div>
          <button className="btn primary block" disabled={!q.trim() || busy} onClick={ask}>{busy ? "Sending…" : "Ask"}</button>
        </div>
      )}

      {open && open.status === "waiting" && (
        <div className="card stack rise">
          <span className="label">You asked</span>
          <h2 className={s.q}>&ldquo;{open.question}&rdquo;</h2>
          <div className={s.typing}>
            <span className="label">{room.hostName}</span><span className={s.dots}><span /><span /><span /></span>
          </div>
          <div className={s.typing}>
            <span className="label">{room.hostName}?</span><span className={s.dots}><span /><span /><span /></span>
          </div>
          <p className="whisper">two of them are typing. one of them is not a person</p>
        </div>
      )}

      {open && open.status === "guessing" && open.answers && (
        <div className="stack rise">
          <span className="label">Which one is the real {room.hostName}?</span>
          <h2 className={s.q}>&ldquo;{open.question}&rdquo;</h2>
          <Guess answers={open.answers} onGuess={guess} humanName={room.hostName} />
        </div>
      )}
      {err && <p className="notice amber" role="alert">{err}</p>}
    </div>
  );
}

function EarlierRounds({ rounds, hostName }: { rounds: RoundPublic[]; hostName: string }) {
  return (
    <details className="card flat">
      <summary className="label" style={{ cursor: "pointer", minHeight: 44, display: "flex", alignItems: "center" }}>
        Earlier rounds ({rounds.length})
      </summary>
      <ol className="stack" style={{ listStyle: "none", padding: 0, margin: "8px 0 0" }}>
        {rounds.slice().reverse().map((r) => {
          const twinAns = r.answers && r.humanIndex !== undefined ? r.answers[r.humanIndex === 0 ? 1 : 0] : "";
          const humanAns = r.answers && r.humanIndex !== undefined ? r.answers[r.humanIndex] : "";
          return (
            <li key={r.n} className="stack" style={{ gap: 4, borderTop: "1px dotted var(--line-2)", paddingTop: 10 }}>
              <span dir="auto">&ldquo;{r.question}&rdquo; <span className="muted small">asked by {r.asker}</span></span>
              <span className="small" dir="auto">{hostName}: {humanAns}</span>
              <span className="small" dir="auto" style={{ color: "var(--spirit)", fontStyle: "italic" }}>Twin: {twinAns}</span>
              <span className="label">{r.guess === r.humanIndex ? "found the human" : "picked the twin"}</span>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
