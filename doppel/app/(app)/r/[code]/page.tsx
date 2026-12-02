"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import type { RoomPublic, RoundPublic } from "@/lib/types";
import { rooms, ApiFail } from "@/lib/client";
import { forgetRoom, getRooms, isDemoRoom, updateStats, useHydrated, useTwin } from "@/lib/store";
import { FRIEND_QUESTIONS } from "@/lib/seed";
import { printSummary, type PrintFeatures } from "@/lib/voiceprint";
import { Asked, BothTyping, Pair, Progress, Verdict } from "@/components/Round";
import { ShareButton } from "@/components/Share";
import { Voiceprint } from "@/components/Voiceprint";
import { plural } from "@/lib/plural";
import s from "./room.module.css";

const POLL_MS = 1500;
const COUNTED_KEY = "doppel.counted.v1";
const NAME_KEY = "doppel.friendName";

export default function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = use(params);
  const code = raw.toUpperCase();
  const ready = useHydrated();
  const { twin } = useTwin();
  const [room, setRoomRaw] = useState<RoomPublic | null>(null);
  const setRoom = useCallback((r: RoomPublic) => setRoomRaw({ ...r, hostName: r.hostName?.trim() || "your friend" }), []);
  const [gone, setGone] = useState(false);
  const [netErr, setNetErr] = useState(0);
  const hostToken = ready ? getRooms()[code] : undefined;

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const r = await rooms.get(code, signal);
      setRoom(r); setNetErr(0);
    } catch (e) {
      if (e instanceof ApiFail && e.status === 404) { setGone(true); forgetRoom(code); }
      else if (!(e instanceof DOMException)) setNetErr((n) => n + 1);
    }
  }, [code, setRoom]);

  useEffect(() => {
    if (gone) return;
    const ctl = new AbortController();
    refresh(ctl.signal);
    const id = setInterval(() => { if (document.visibilityState === "visible") refresh(ctl.signal); }, POLL_MS);
    const onVis = () => { if (document.visibilityState === "visible") refresh(ctl.signal); };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(id); ctl.abort(); document.removeEventListener("visibilitychange", onVis); };
  }, [refresh, gone]);

  if (gone) {
    return (
      <div className="page stack-lg" style={{ paddingTop: 40 }}>
        <h1 className="title">Can&rsquo;t find this game.</h1>
        <p className="lede">It may have closed (games last 24 hours, or until the host closes them), or the link is mistyped.</p>
        <div className="row wrap">
          {twin && !twin.demo ? (
            <Link href="/friends" className="btn primary lg">Open a new room</Link>
          ) : (
            <Link href="/play" className="btn primary lg">Play a round</Link>
          )}
          {twin && !twin.demo ? <Link href="/play" className="btn lg">Play a round</Link> : <Link href="/build" className="btn lg">Build my twin</Link>}
        </div>
      </div>
    );
  }
  if (!room || !ready) {
    return (
      <div className="page stack" style={{ paddingTop: 40 }}>
        <span className="typing" aria-hidden><span /><span /><span /></span>
        <p className="muted" role="status">{netErr > 2 ? "Can't reach the game. Check your connection; it will keep trying." : "Opening the game…"}</p>
      </div>
    );
  }

  const open = room.rounds.find((r) => r.status !== "revealed");
  const revealed = room.rounds.filter((r) => r.status === "revealed");
  const last = revealed[revealed.length - 1];

  return (
    <div className="page wide stack-lg">
      {netErr > 2 && <p className="notice warn" role="status" style={{ margin: 0 }}>Reconnecting…</p>}
      {hostToken ? (
        <HostView room={room} code={code} hostToken={hostToken} open={open} last={last} revealed={revealed} onChange={setRoom} onGone={() => setGone(true)} />
      ) : (
        <FriendView room={room} code={code} open={open} last={last} revealed={revealed} onChange={setRoom} />
      )}
      {revealed.length > 1 && <EarlierRounds rounds={revealed.slice(0, -1)} hostName={room.hostName} />}
    </div>
  );
}

function roomUrl(code: string) {
  return typeof window !== "undefined" ? `${window.location.origin}/r/${code}` : `/r/${code}`;
}

/** The host's reference print, from the twin's examples. */
function RefPrint({ room }: { room: RoomPublic }) {
  if (!room.print) return null;
  return (
    <div className={s.ref}>
      <Voiceprint features={room.print} size={64} />
      <div className="stack" style={{ gap: 2 }}>
        <span className={s.refLabel}>{room.hostName}&rsquo;s print{room.learnedFrom ? ` · ${plural(room.learnedFrom, "message")}` : ""}</span>
        <span className="muted small">{printSummary(room.print as PrintFeatures)}</span>
      </div>
    </div>
  );
}

function Score({ revealed }: { revealed: RoundPublic[] }) {
  if (!revealed.length) return null;
  const fooled = revealed.filter((r) => r.guess !== r.humanIndex).length;
  return (
    <div className={s.score}>
      <Progress results={revealed.map((r) => r.guess !== r.humanIndex)} total={Math.max(5, revealed.length + 1)} />
      <span className="label">Twin wins {fooled} of {revealed.length}</span>
    </div>
  );
}

function twinMatchOf(r: RoundPublic): number | undefined {
  if (!r.match || r.humanIndex === undefined) return undefined;
  return r.match[r.humanIndex === 0 ? 1 : 0];
}

// ---------------- host ----------------
function HostView({ room, code, hostToken, open, last, revealed, onChange, onGone }: {
  room: RoomPublic; code: string; hostToken: string; open?: RoundPublic; last?: RoundPublic; revealed: RoundPublic[];
  onChange: (r: RoomPublic) => void; onGone: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const url = roomUrl(code);
  const demo = isDemoRoom(code);
  const { twin } = useTwin();

  // Each revealed round counts once toward your stats.
  useEffect(() => {
    let counted: string[] = [];
    try { counted = JSON.parse(localStorage.getItem(COUNTED_KEY) || "[]"); } catch { /* none */ }
    const fresh = room.rounds.filter((r) => r.status === "revealed" && !counted.includes(`${code}:${r.n}`));
    if (!fresh.length || demo) return;
    const picked = fresh.filter((r) => r.guess !== r.humanIndex).length;
    updateStats((st) => ({ ...st, friendGuesses: st.friendGuesses + fresh.length, friendPickedTwin: st.friendPickedTwin + picked }));
    try { localStorage.setItem(COUNTED_KEY, JSON.stringify([...counted, ...fresh.map((r) => `${code}:${r.n}`)].slice(-500))); } catch { /* ignore */ }
  }, [room, code, demo]);

  async function submit() {
    if (!open || !text.trim()) return;
    setBusy(true); setErr(null);
    try {
      onChange(await rooms.answer(code, hostToken, open.n, text.trim()));
      setText("");
    } catch (e) {
      setErr(e instanceof ApiFail && e.status === 409 ? "That question already has your answer." : "Couldn't send. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function del() {
    try {
      await fetch(`/api/rooms/${code}`, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ hostToken }) });
    } catch { /* it closes anyway */ }
    forgetRoom(code);
    onGone();
  }

  const inviteText = demo ? `Can you tell Alex from Alex's twin? Ask anything:` : `I made a twin that texts like me. Ask me anything and guess which answer is really me:`;

  return (
    <div className="stack-lg">
      <div className={s.top}>
        <div className="stack" style={{ gap: 10 }}>
          <span className={s.live}><span className="dot live" /> Room {code}{demo ? " · hosting as Alex" : ""}</span>
          <Score revealed={revealed} />
        </div>
        <RefPrint room={room} />
      </div>

      {/* waiting for a question */}
      {!open && !last && (
        <section className={s.lobby}>
          <div className="stack">
            <h1 className="display">Send it to the <em>group chat.</em></h1>
            <p className="lede">Whoever opens the link asks you a question. You answer here, your twin answers too, and they guess.</p>
          </div>
          <div className={`card ${s.shareCard}`}>
            <ShareButton url={url} text={inviteText} />
            <p className={s.wait} role="status"><span className="typing" aria-hidden><span /><span /><span /></span>{room.guest ? `${room.guest} is in. Waiting for their question.` : "Waiting for someone to open the link."}</p>
            <p className="small muted" style={{ margin: 0 }}>Keep this page open. You&rsquo;ll see the question here.</p>
          </div>
        </section>
      )}

      {/* a question to answer */}
      {open && open.status === "waiting" && (
        <section className={`stack ${s.answerBox} rise`}>
          <Asked asker={open.asker} name={demo ? "Alex" : "you"} />
          <h1 className={s.q} dir="auto">{cap(open.question)}</h1>
          {!busy && !open.humanAnswered ? (
            <>
              <label htmlFor="host-answer" className="sr-only">Your answer</label>
              <textarea id="host-answer" className="field" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={demo ? "Answer the way Alex would text it" : "Answer the way you'd text it"} maxLength={500} autoFocus />
              <button className="btn primary lg" disabled={!text.trim()} onClick={submit}>Send my answer</button>
              <p className="small muted" style={{ margin: 0 }}>Your twin answers at the same time. It never sees what you wrote.</p>
            </>
          ) : (
            <p className={s.wait} role="status"><span className="typing" aria-hidden><span /><span /><span /></span>Your twin is answering as you…</p>
          )}
          {err && <p className="notice warn" role="alert">{err}</p>}
        </section>
      )}

      {/* the friend is deciding */}
      {open && open.status === "guessing" && open.answers && (
        <section className="stack rise">
          <Asked asker={open.asker} name={demo ? "Alex" : "you"} />
          <h1 className={s.q} dir="auto">{cap(open.question)}</h1>
          <p className={s.wait} role="status"><span className="typing" aria-hidden><span /><span /><span /></span>{open.asker} is deciding which one is you…</p>
          <Pair answers={open.answers} humanName={room.hostName} watching />
        </section>
      )}

      {/* last result */}
      {!open && last && last.answers && last.humanIndex !== undefined && last.guess !== undefined && (
        <section className="stack-lg">
          <Verdict key={last.n} fooled={last.guess !== last.humanIndex} picker={last.asker} humanName={demo ? "Alex" : "you"} twinMatch={twinMatchOf(last)} photo={demo && last.guess !== last.humanIndex} print={room.print} />
          <p className={s.qSmall}>{last.asker} asked: {last.question}</p>
          <Pair answers={last.answers} humanName={room.hostName} reveal={{ humanIndex: last.humanIndex, guess: last.guess, match: last.match }} pickedBy={`${last.asker}'s pick`} />
          <div className={`card ${s.shareCard}`}>
            <strong className={s.cardH}>Get the next friend in.</strong>
            <ShareButton url={url} text={last.guess !== last.humanIndex ? `My twin just fooled ${last.asker}. Can you tell which one is really me?` : `${last.asker} caught my twin. Can you? Ask me anything:`} />
            <p className={s.wait} role="status"><span className="typing" aria-hidden><span /><span /><span /></span>Waiting for the next question.</p>
          </div>
        </section>
      )}

      <div className={s.hostFoot}>
        {!twin && !demo ? null : demo ? <Link href="/build" className="btn sm">Build my own twin</Link> : <Link href="/twin" className="btn sm">Your twin</Link>}
        {!confirmDel ? (
          <button className="btn sm ghost" onClick={() => setConfirmDel(true)}>Close this room</button>
        ) : (
          <div className="row wrap">
            <button className="btn sm danger" onClick={del}>Yes, close and delete it</button>
            <button className="btn sm ghost" onClick={() => setConfirmDel(false)}>Keep it open</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------- friend (opened the link cold) ----------------
function FriendView({ room, code, open, last, revealed, onChange }: {
  room: RoomPublic; code: string; open?: RoundPublic; last?: RoundPublic; revealed: RoundPublic[]; onChange: (r: RoomPublic) => void;
}) {
  const host = room.hostName;
  const [name, setName] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [mine, setMine] = useState<number[]>([]);
  const [suggestions] = useState(() => FRIEND_QUESTIONS.slice().sort(() => Math.random() - 0.5).slice(0, 3));
  const [waitedLong, setWaitedLong] = useState(false);
  const joined = useRef(false);
  const url = roomUrl(code);

  useEffect(() => {
    try { const n = sessionStorage.getItem(NAME_KEY) || localStorage.getItem(NAME_KEY); if (n) setName(n); } catch { /* none */ }
    setMine(Object.keys(loadTokens(code)).map(Number));
  }, [code]);

  // If the host is slow to answer, offer a nudge.
  useEffect(() => {
    setWaitedLong(false);
    if (!open || open.status !== "waiting") return;
    const t = setTimeout(() => setWaitedLong(true), 40_000);
    return () => clearTimeout(t);
  }, [open?.n, open?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  async function ask() {
    const who = name.trim();
    if (!q.trim() || !who) return;
    setBusy(true); setErr(null);
    try {
      try { sessionStorage.setItem(NAME_KEY, who); localStorage.setItem(NAME_KEY, who); } catch { /* ignore */ }
      if (!joined.current) { joined.current = true; rooms.join(code, who).catch(() => { /* optional */ }); }
      const token = newToken();
      const r = await rooms.ask(code, who, q.trim(), token);
      const n = r.rounds[r.rounds.length - 1]?.n;
      if (n) { saveToken(code, n, token); setMine((m) => [...m, n]); }
      onChange(r); setQ("");
    } catch (e) {
      setErr(e instanceof ApiFail && e.status === 409 ? "Someone else just asked. Wait for that one to finish." : "Couldn't send that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function guess(g: 0 | 1) {
    if (!open) return;
    try { onChange(await rooms.guess(code, open.n, g, loadTokens(code)[open.n])); } catch (e) {
      setErr(e instanceof ApiFail && e.status === 409 ? "Someone already guessed this one." : e instanceof ApiFail && e.status === 403 ? `Only ${open.asker} can pick on this one.` : "Couldn't send your guess. Try again.");
    }
  }

  const mineOpen = open && mine.includes(open.n);
  const lastMine = last && mine.includes(last.n);

  return (
    <div className="stack-lg">
      {/* first visit, or ready to ask */}
      {!open && (
        <section className={s.lobby}>
          <div className="stack">
            {last && last.answers && last.humanIndex !== undefined && last.guess !== undefined ? (
              <ResultBlock room={room} r={last} you={!!lastMine} url={url} />
            ) : (
              <>
                <div className={s.invite}>
                  <Voiceprint features={room.print ?? undefined} text={room.print ? undefined : host} size={72} twin={room.print ?? null} />
                </div>
                <h1 className="display">Is it really <em>{host}?</em></h1>
                <p className="lede">{host} made a twin that texts like them. Ask {host} anything. Two answers come back. Pick the real one.</p>
              </>
            )}
          </div>
          <div className={`card ${s.askCard}`}>
            {last && <strong className={s.cardH}>{lastMine ? "Ask another" : `Your turn: ask ${host} something`}</strong>}
            <label className="stack" style={{ gap: 6 }}>
              <span className={s.fieldLabel}>Your name</span>
              <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="So they know who's asking" autoComplete="given-name" />
            </label>
            <label className="stack" style={{ gap: 6 }} htmlFor="friend-q">
              <span className={s.fieldLabel}>Your question for {host}</span>
            </label>
            <textarea id="friend-q" className="field" rows={2} value={q} onChange={(e) => setQ(e.target.value)} maxLength={280} placeholder="Something only the real one would get right" />
            <div className="chips">{suggestions.map((x) => <button key={x} className={`chip ${q === x ? "on" : ""}`} onClick={() => setQ(x)}>{x}</button>)}</div>
            <button className="btn primary lg block" disabled={!q.trim() || !name.trim() || busy} onClick={ask}>{busy ? "Sending…" : `Ask ${host}`}</button>
            {!name.trim() && q.trim() && <p className="small muted" style={{ margin: 0 }}>Add your name to send it.</p>}
            {err && <p className="notice warn" role="alert" style={{ margin: 0 }}>{err}</p>}
          </div>
        </section>
      )}

      {/* waiting for both answers */}
      {open && open.status === "waiting" && (
        <section className="stack-lg rise">
          <div className="stack">
            <Asked asker={open.asker} name={host} />
            <h1 className={s.q} dir="auto">{cap(open.question)}</h1>
          </div>
          <BothTyping name={host} note={open.humanAnswered ? `${host} has answered. The twin is finishing.` : `Waiting for ${host} to answer. The twin is ready.`} />
          {waitedLong && !open.humanAnswered && (
            <div className={`card line ${s.nudge}`}>
              <span>{host} might not be looking. Give them a nudge.</span>
              <ShareButton url={url} text={`I asked you something on Doppel 👀 answer it here:`} label={`Nudge ${host}`} className="btn dark" />
            </div>
          )}
          {!mineOpen && <p className="muted" style={{ margin: 0 }}>{open.asker} asked this one. You can guess when the answers arrive.</p>}
        </section>
      )}

      {/* someone else's question: watch them decide */}
      {open && open.status === "guessing" && open.answers && !mineOpen && (
        <section className="stack-lg rise">
          <div className="stack">
            <div className={s.head}><Asked asker={open.asker} name={host} /><Score revealed={revealed} /></div>
            <h1 className={s.q} dir="auto">{cap(open.question)}</h1>
            <p className={s.wait} role="status"><span className="typing" aria-hidden><span /><span /><span /></span>{open.asker} is deciding which one is really {host}. You get the next question.</p>
          </div>
          <Pair answers={open.answers} humanName={host} watching />
        </section>
      )}

      {/* guess */}
      {open && open.status === "guessing" && open.answers && mineOpen && (
        <section className="stack-lg rise">
          <div className="stack">
            <div className={s.head}><Asked asker={open.asker} name={host} /><Score revealed={revealed} /></div>
            <h1 className={s.q} dir="auto">{cap(open.question)}</h1>
            <p className="muted" style={{ margin: 0 }}>One is {host}. One is the twin. Which one is really {host}?</p>
          </div>
          <Pair answers={open.answers} humanName={host} onGuess={guess} />
          {err && <p className="notice warn" role="alert">{err}</p>}
        </section>
      )}
    </div>
  );
}

function ResultBlock({ room, r, you, url }: { room: RoomPublic; r: RoundPublic; you: boolean; url: string }) {
  const host = room.hostName;
  const fooled = r.guess !== r.humanIndex;
  const picker = you ? "You" : r.asker;
  const shareText = fooled
    ? `${host}'s twin fooled me. Can you tell which one is really ${host}?`
    : `I caught ${host}'s twin. Think you can? Ask ${host} anything:`;
  return (
    <div className="stack-lg">
      <Verdict key={r.n} fooled={fooled} picker={picker} humanName={host} twinMatch={twinMatchOf(r)} print={room.print} />
      <p className={s.qSmall}>{r.asker} asked: {r.question}</p>
      <Pair answers={r.answers!} humanName={host} reveal={{ humanIndex: r.humanIndex!, guess: r.guess!, match: r.match }} pickedBy={you ? "Your pick" : `${r.asker}'s pick`} />
      <div className="stack">
        <ShareButton url={url} text={shareText} />
        <Link href="/build" className="textlink">Make a twin of yourself</Link>
      </div>
    </div>
  );
}

function EarlierRounds({ rounds, hostName }: { rounds: RoundPublic[]; hostName: string }) {
  return (
    <details className={s.earlier}>
      <summary>Earlier rounds ({rounds.length})</summary>
      <ol>
        {rounds.slice().reverse().map((r) => {
          const hi = r.humanIndex ?? 0;
          const humanAns = r.answers?.[hi] ?? "";
          const twinAns = r.answers?.[hi === 0 ? 1 : 0] ?? "";
          const fooled = r.guess !== r.humanIndex;
          return (
            <li key={r.n}>
              <span className={s.eq} dir="auto">{r.asker}: {r.question}</span>
              <span className="bubble me" dir="auto">{humanAns}</span>
              <span className="bubble tw" dir="auto">{twinAns}</span>
              <span className={fooled ? s.tagFooled : s.tagFound}>{fooled ? `${r.asker} picked the twin` : `${r.asker} found ${hostName}`}</span>
            </li>
          );
        })}
      </ol>
    </details>
  );
}

// The asker's secret for each round they asked, so only they can guess it (survives a refresh).
const tokKey = (code: string) => `doppel.tokens.${code}`;
const memTokens: Record<string, Record<number, string>> = {};
function loadTokens(code: string): Record<number, string> {
  let stored: Record<number, string> = {};
  try { const v = JSON.parse(localStorage.getItem(tokKey(code)) || "{}"); if (v && typeof v === "object") stored = v; } catch { /* storage blocked */ }
  return { ...stored, ...memTokens[code] };
}
function saveToken(code: string, n: number, token: string) {
  memTokens[code] = { ...memTokens[code], [n]: token };
  try { localStorage.setItem(tokKey(code), JSON.stringify(loadTokens(code))); } catch { /* kept in memory for this visit */ }
}
function newToken(): string {
  const b = new Uint8Array(18); crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

// Capitalise; add a "?" only to a bare question ("fav film ever" stays as typed, "what's your job" gets one).
const QWORD = /^(what|what's|whats|who|who's|where|when|why|how|which|do|does|did|are|is|can|could|would|will|have|has|should|was|were)\b/i;
const cap = (q: string) => {
  const t = q.trim();
  const ended = /[?？!.…]/.test(t.slice(-4));
  return t.charAt(0).toUpperCase() + t.slice(1) + (!ended && QWORD.test(t) ? "?" : "");
};
