"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { houseChannel, patchHouse, useHouse } from "@/components/family/useHouse";
import { Lantern, type LanternMood } from "@/components/spirit/Lantern";
import { NightWindow } from "@/components/spirit/NightWindow";
import { t } from "@/lib/i18n";
import { localParts } from "@/lib/time";
import type { DoseSlot, FamilyMessage, Lang, Person } from "@/lib/types";
import { forgetPhoneCode, rememberPhoneCode } from "@/lib/client/format";
import { enablePush, getPushState, isIos, type PushState } from "@/lib/client/push";
import {
  browserRecognition,
  getMic,
  hasBrowserRecognition,
  meter,
  micProblem,
  playUrl,
  Recorder,
  releaseMic,
  speak,
  stopSpeaking,
  unlockAudio,
} from "@/lib/client/voice";
import type { ChatResponse } from "@/app/api/chat/route";
import { ConfirmSheet, GiftIcon, LangSheet, MaskIcon, MedSheet, PhoneIcon, PillIcon, TreatsSheet, type Pending } from "./Sheets";
import { TrickSheet, type TrickVerdictView } from "./TrickSheet";

type Phase = "idle" | "listening" | "thinking" | "speaking";
type Turn = { role: "user" | "assistant"; content: string };
type SheetKind = "meds" | "trick" | "treats" | "lang" | null;

const HEARTBEAT_MS = 120_000;
const MAX_CLIP_MS = 15_000;

/**
 * Her phone. One lantern to tap and talk to, three big shortcuts, and the cards the day brings: a medicine to confirm,
 * a family request, a treat. Everything she can do by voice she can also do by tapping, and the mic and notification
 * permissions each have a plain fallback.
 */
export function ElderApp({ code, embedded = false }: { code: string; embedded?: boolean }) {
  const { load, refresh, replace } = useHouse(code);
  const data = load.kind === "ready" ? load.data : null;
  const house = data?.house;
  const [langOverride, setLangOverride] = useState<Lang | null>(null);
  const lang: Lang = langOverride ?? house?.lang ?? "en";
  const d = t(lang);

  const [phase, setPhase] = useState<Phase>("idle");
  const [level, setLevel] = useState(0);
  const [caption, setCaption] = useState<{ you?: string; spirit?: string }>({});
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [trickFlash, setTrickFlash] = useState(0);
  const [happyAt, setHappyAt] = useState(0);
  const [micIssue, setMicIssue] = useState<"denied" | "unsupported" | null>(null);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [playingId, setPlayingId] = useState<number | null>(null);
  const [trickInit, setTrickInit] = useState<{ text: string; via: "share" | "voice" | null }>({ text: "", via: null });
  const [push, setPush] = useState<PushState | "loading">("loading");
  const [pushHidden, setPushHidden] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [citation, setCitation] = useState<{ name: string; url: string } | null>(null);
  const [puzzled, setPuzzled] = useState(false);

  const history = useRef<Turn[]>([]);
  const rec = useRef<Recorder | null>(null);
  const stopMeter = useRef<() => void>(() => {});
  const asked = useRef(new Set<string>());
  const handledTask = useRef<number | null>(null);
  const reportedPush = useRef<string | null>(null);

  const announce = useCallback(() => {
    try {
      const ch = new BroadcastChannel(houseChannel(code));
      ch.postMessage("changed");
      ch.close();
    } catch {}
  }, [code]);

  const post = useCallback(
    async (body: Record<string, unknown>) => {
      const res = await fetch(`/api/household/${code}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const out = await res.json().catch(() => null);
      if (out?.state) replace(out.state);
      announce();
      return out;
    },
    [code, replace, announce],
  );

  /* ------------------------------------------------------------ remember this phone, heartbeat, clock */
  useEffect(() => {
    if (!house) return;
    if (!house.isDemo) rememberPhoneCode(code);
    try {
      const key = `hs:woke:${code}`;
      const today = localParts(new Date(), house.tz).dateKey;
      if (localStorage.getItem(key) !== today) {
        localStorage.setItem(key, today);
        void post({ kind: "wake" });
      }
    } catch {}
  }, [house?.id, code]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (load.kind === "missing") forgetPhoneCode(code);
  }, [load.kind, code]);
  useEffect(() => {
    const beat = () => document.visibilityState === "visible" && void post({ kind: "heartbeat" }).catch(() => {});
    const id = setInterval(beat, HEARTBEAT_MS);
    const tick = setInterval(() => setNow(Date.now()), 15_000);
    return () => {
      clearInterval(id);
      clearInterval(tick);
    };
  }, [post]);

  /* ------------------------------------------------------------ reminders permission */
  useEffect(() => {
    if (embedded) return;
    void getPushState(code).then(setPush);
  }, [code, embedded]);
  useEffect(() => {
    if (!data || embedded || push === "loading" || !data.features.push) return;
    const st = push === "on" ? "on" : push === "denied" ? "denied" : push === "unsupported" || push === "ios-install" ? "unsupported" : null;
    if (st && reportedPush.current !== st && data.status.reminders !== st) {
      reportedPush.current = st;
      void post({ kind: "reminders", state: st }).catch(() => {});
    }
  }, [push, data, embedded, post]);
  const turnOnReminders = async () => {
    if (!data?.features.vapidPublicKey) return;
    try {
      setPush(await enablePush(code, data.features.vapidPublicKey));
    } catch {
      setPush("off");
    }
  };

  /* ------------------------------------------------------------ what the day asks of her */
  const snoozed = new Set(data?.snoozed ?? []);
  const dueSlots: DoseSlot[] = (data?.status.slots ?? []).filter(
    (s) => (s.state === "due" || s.state === "missed") && !snoozed.has(`${s.medId}:${s.slot}`),
  );
  const dueKey = dueSlots.map((s) => `${s.medId}:${s.slot}:${s.date}`).join("|");
  const task = data?.status.task ?? null;
  const knock = data?.status.knock && (data.status.knock.state === "waiting" || data.status.knock.state === "unanswered") ? data.status.knock : null;
  const unplayed = (data?.messages ?? []).filter((m) => !m.playedAt);

  // A dose comes due: open its card once per slot, and say it if her phone may speak.
  useEffect(() => {
    if (!house || !dueKey || asked.current.has(dueKey) || sheet === "trick" || pending) return;
    asked.current.add(dueKey);
    setSheet("meds");
    void say(d.sayRemind(house.elderName, [...new Set(dueSlots.map((s) => s.medName))].join(", ")));
  }, [dueKey, house?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // The family asked her to take her medicine now: the same card, with their name.
  useEffect(() => {
    if (!task || handledTask.current === task.id || !house) return;
    handledTask.current = task.id;
    const who = task.fromName || house.familyName;
    if (task.type === "remind") {
      setSheet("meds");
      void say(d.remindFrom(who));
      void post({ kind: "task_done", taskId: task.id, how: "shown" }).catch(() => {});
    } else {
      void say(d.sayCallMe(who));
    }
  }, [task?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (knock) void say(d.sayKnock(knock.fromName || house?.familyName || ""));
  }, [knock?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ------------------------------------------------------------ a message shared into the app (/share) */
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const shared = q.get("check");
    if (shared) {
      setTrickInit({ text: shared.slice(0, 2000), via: "share" });
      setSheet("trick");
      const url = new URL(window.location.href);
      url.searchParams.delete("check");
      window.history.replaceState(window.history.state, "", url.toString());
    }
  }, []);

  /* ------------------------------------------------------------ voice */
  async function say(text: string) {
    if (!text) return;
    setCaption((c) => ({ ...c, spirit: text }));
    setPhase("speaking");
    await speak(text, lang, { allowServer: Boolean(data?.features.ai) });
    setPhase((p) => (p === "speaking" ? "idle" : p));
  }

  const listenOnce = useCallback(async (): Promise<string | null> => {
    unlockAudio();
    stopSpeaking();
    // With a server voice model: record a clip and transcribe it. Without: the browser's own recognition.
    if (data?.features.ai && Recorder.supported()) {
      const r = new Recorder();
      rec.current = r;
      const started = await r.start(MAX_CLIP_MS, () => void finishListening());
      if (!started) {
        setMicIssue(micProblem ?? "denied");
        return null;
      }
      setMicIssue(null);
      const stream = await getMic();
      if (stream) stopMeter.current = meter(stream, setLevel);
      setPhase("listening");
      return new Promise<string | null>((resolve) => {
        resolveListen.current = resolve;
      });
    }
    if (hasBrowserRecognition()) {
      const stream = await getMic();
      if (!stream) {
        setMicIssue(micProblem ?? "denied");
        return null;
      }
      setMicIssue(null);
      stopMeter.current = meter(stream, setLevel);
      setPhase("listening");
      const words = await browserRecognition(lang);
      stopMeter.current();
      setLevel(0);
      releaseMic();
      return words;
    }
    setMicIssue("unsupported");
    return null;
  }, [data?.features.ai, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const resolveListen = useRef<((v: string | null) => void) | null>(null);
  async function finishListening() {
    const r = rec.current;
    rec.current = null;
    stopMeter.current();
    setLevel(0);
    if (!r) return;
    setPhase("thinking");
    const blob = await r.stop();
    releaseMic();
    let text: string | null = null;
    if (blob) {
      try {
        const form = new FormData();
        form.append("audio", blob, "clip");
        form.append("lang", lang);
        const res = await fetch("/api/stt", { method: "POST", body: form });
        if (res.ok) text = ((await res.json()) as { text?: string }).text ?? null;
      } catch {}
    }
    resolveListen.current?.(text);
    resolveListen.current = null;
  }

  const send = async (text: string) => {
    const words = text.trim();
    if (!words || !house) return;
    setCaption({ you: words });
    setPhase("thinking");
    let out: ChatResponse | null = null;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, text: words, lang, history: history.current.slice(-6) }),
      });
      out = res.ok ? ((await res.json()) as ChatResponse) : null;
    } catch {}
    if (!out) {
      setPhase("idle");
      setCitation(null);
      setPuzzled(true);
      setCaption({ you: words, spirit: d.offline });
      return;
    }
    history.current.push({ role: "user", content: words });
    if (out.reply) history.current.push({ role: "assistant", content: out.reply });
    announce();
    if (out.action === "trick") setTrickFlash(Date.now());
    if (out.action === "dose_taken" && out.confirmed.length) setHappyAt(Date.now());
    if (out.action === "play_messages") {
      setSheet("treats");
      setPhase("idle");
      void refresh();
      return;
    }
    if (out.action === "call" && out.target && "person" in out.target) setPending({ kind: "call", person: out.target.person });
    if (out.action === "music" && out.target && "query" in out.target) setPending({ kind: "music", query: out.target.query });
    if (out.action === "directions" && out.target && "place" in out.target) setPending({ kind: "directions", place: out.target.place });
    setCitation(out.citation);
    setPuzzled(out.source === "offline" && !out.action);
    void refresh();
    await say(out.reply || d.sayCouldNotHear);
  };

  const onLantern = async () => {
    unlockAudio();
    if (phase === "speaking") {
      stopSpeaking();
      setPhase("idle");
      return;
    }
    if (phase === "listening") {
      if (rec.current) void finishListening();
      return;
    }
    if (phase === "thinking") return;
    const words = await listenOnce();
    if (words === null) {
      setPhase("idle");
      if (micProblem || micIssue) {
        setTyping(true);
      } else {
        setCaption({ spirit: d.sayCouldNotHear });
      }
      return;
    }
    if (!words.trim()) {
      setPhase("idle");
      setCaption({ spirit: d.sayCouldNotHear });
      return;
    }
    await send(words);
  };

  /* ------------------------------------------------------------ doses */
  const took = async () => {
    setBusy(true);
    unlockAudio();
    try {
      const out = await post({ kind: "dose_taken", via: "button" });
      const names: string[] = [...new Set<string>((out?.confirm?.confirmed ?? []).map((s: DoseSlot) => s.medName))];
      setSheet(null);
      setHappyAt(Date.now());
      void say(names.length ? (out?.confirm?.late ? d.sayTookLate(names.join(", ")) : d.sayTook(names.join(", "))) : d.sayNothingDueAll);
    } catch {
      setCaption({ spirit: d.offline });
    } finally {
      setBusy(false);
    }
  };
  const later = async () => {
    setBusy(true);
    try {
      for (const s of dueSlots) await post({ kind: "snooze", medId: s.medId, slot: s.slot });
      asked.current.delete(dueKey);
      setSheet(null);
      void say(d.sayLater);
    } catch {
      setCaption({ spirit: d.offline });
    } finally {
      setBusy(false);
    }
  };

  /* ------------------------------------------------------------ tricks */
  const checkTrick = async (text: string, via: "paste" | "share" | "voice" | "type"): Promise<TrickVerdictView> => {
    const res = await fetch("/api/trick", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, text, via }),
    });
    const out = await res.json().catch(() => null);
    if (!res.ok || !out) throw new Error(out?.error || d.offline);
    announce();
    void refresh();
    return out as TrickVerdictView;
  };
  const onVerdict = (v: TrickVerdictView) => {
    if (v.verdict === "trick") {
      setTrickFlash(Date.now());
      void say(`${d.sayTrick(d.reason[v.kind ?? "other"])} ${d.sayFamilyTold(house?.familyName ?? "")}`);
    } else void say(v.verdict === "careful" ? d.sayCareful : d.saySafe);
  };

  /* ------------------------------------------------------------ treats */
  const playTreat = async (m: FamilyMessage) => {
    unlockAudio();
    setPlayingId(m.id);
    const rel = relationOf(m);
    if (m.hasAudio) {
      await speak(d.sayTreat(rel, m.fromName), lang, { allowServer: Boolean(data?.features.ai) });
      await playUrl(`/api/household/${code}/messages/${m.id}/audio`);
    } else {
      await speak(`${d.sayTreat(rel, m.fromName)} ${d.sayTreatText} ${m.text}`, lang, { allowServer: Boolean(data?.features.ai) });
    }
    setPlayingId(null);
    if (!m.playedAt) {
      await fetch(`/api/household/${code}/messages/${m.id}/played`, { method: "POST" }).catch(() => {});
      announce();
      void refresh();
    }
  };
  const relationOf = (m: FamilyMessage) => d.relation[m.relation] ?? d.relation.family;

  /* ------------------------------------------------------------ language */
  const pickLang = async (l: Lang) => {
    setLangOverride(l);
    setSheet(null);
    try {
      replace(await patchHouse(code, { lang: l }));
    } catch {}
  };

  /* ------------------------------------------------------------ render */
  const first: Person | null = house?.memory.people[0] ?? null;
  const lp = house ? localParts(new Date(data!.status.now), house.tz) : null;
  const hour = lp?.hh ?? 12;
  const night = hour >= 19 || hour < 6;
  const asleep = data ? !data.status.awake && phase === "idle" : false;
  const flashing = now - trickFlash < 1800 || Date.now() - trickFlash < 1800;
  useEffect(() => {
    if (!trickFlash) return;
    const id = setTimeout(() => setNow(Date.now()), 1900);
    return () => clearTimeout(id);
  }, [trickFlash]);
  useEffect(() => {
    if (!happyAt) return;
    const id = setTimeout(() => setNow(Date.now()), 4100);
    return () => clearTimeout(id);
  }, [happyAt]);
  const happy = Date.now() - happyAt < 4000;
  const mood: LanternMood = flashing
    ? "fierce"
    : phase === "listening"
      ? "listening"
      : phase === "thinking"
        ? "thinking"
        : phase === "speaking"
          ? "speaking"
          : happy
            ? "happy"
            : dueSlots.some((s) => s.state === "missed")
              ? "worried"
              : asleep
                ? "asleep"
                : "idle";
  const greet = !house ? "" : hour < 12 ? d.greetMorning(house.elderName) : hour < 17 ? d.greetAfternoon(house.elderName) : hour < 21 ? d.greetEvening(house.elderName) : d.greetNight(house.elderName);
  const status = phase === "listening" ? d.listening : phase === "thinking" ? d.thinking : phase === "speaking" ? d.speaking : d.tapToTalk;

  if (load.kind === "loading") {
    return (
      <main className="elder is-loading" data-embedded={embedded ? "1" : "0"}>
        <div className="elder-window">
          <NightWindow />
          <div className="elder-lantern">
            <Lantern mood="asleep" />
          </div>
        </div>
      </main>
    );
  }
  if (load.kind === "missing" || load.kind === "error") {
    return (
      <main className="elder elder-gone" data-embedded={embedded ? "1" : "0"}>
        <div className="elder-gone-card card">
          <h1>{load.kind === "missing" ? "This phone is not connected to a house." : "Could not reach the house spirit."}</h1>
          <p>{load.kind === "missing" ? "Ask your family for the 8-number code, then connect again." : "Check the internet and try again."}</p>
          {load.kind === "missing" ? (
            <a className="btn btn-ember btn-lg btn-block" href="/pair">
              Connect this phone
            </a>
          ) : (
            <button className="btn btn-ember btn-lg btn-block" onClick={() => void refresh()}>
              Try again
            </button>
          )}
        </div>
      </main>
    );
  }
  if (!house || !data) return null;

  const showReminders =
    !embedded && !pushHidden && data.features.push && !!data.features.vapidPublicKey && push !== "loading" && push !== "on";

  return (
    <main className={`elder${night ? " is-night" : ""}`} data-embedded={embedded ? "1" : "0"} lang={lang}>
      <header className="elder-head">
        <div>
          <h1 className="elder-greet">{greet}</h1>
          <p className="elder-sees">
            <span className="dot" aria-hidden="true" /> {d.familySees(house.familyName)}
          </p>
        </div>
        <button type="button" className="elder-lang" onClick={() => setSheet("lang")} aria-label={d.language}>
          {lang.toUpperCase()}
        </button>
      </header>

      <section className="elder-window" aria-label={d.spirit}>
        <NightWindow trick={flashing} night={night} />
        <button
          type="button"
          className={`elder-lantern is-${phase}`}
          onClick={() => void onLantern()}
          aria-label={phase === "listening" ? d.listening : phase === "speaking" ? d.speaking : d.tapToTalk}
        >
          <Lantern mood={mood} level={level} />
        </button>
      </section>
      <p className="elder-status" aria-live="polite">
        {status}
      </p>

      <section className="elder-body">
        {load.offline ? <p className="elder-banner is-offline">{d.offline}</p> : null}

        {micIssue ? (
          <div className="elder-banner is-mic" role="status">
            <b>{micIssue === "denied" ? d.micDenied : d.noMic}</b>
            {micIssue === "denied" ? <span>{d.micFix}</span> : null}
          </div>
        ) : null}

        {caption.you || caption.spirit ? (
          <div className="caption" aria-live="polite">
            {caption.you ? (
              <p className="cap-you">
                <span>{d.you}</span>“{caption.you}”
              </p>
            ) : null}
            {caption.spirit ? (
              <p className="cap-spirit">
                <span>{d.spirit}</span>
                {caption.spirit}
              </p>
            ) : null}
            {citation ? (
              <p className="cap-source">
                Source:{" "}
                <a href={citation.url} target="_blank" rel="noopener noreferrer">
                  {citation.name}
                </a>
              </p>
            ) : null}
          </div>
        ) : (
          <div className="caption">
            <p className="cap-spirit">
              <span>{d.spirit}</span>
              {d.sayHello(house.elderName)}
            </p>
          </div>
        )}

        {knock ? (
          <div className="ask-card">
            <p>{d.knockAsk(knock.fromName || house.familyName)}</p>
            <button
              type="button"
              className="btn btn-safe btn-lg btn-block"
              onClick={async () => {
                unlockAudio();
                await post({ kind: "knock_answered", via: "button" });
                void say(d.sayKnockThanks);
              }}
            >
              {d.iAmFine}
            </button>
          </div>
        ) : null}

        {task && task.type === "ride" ? (
          <div className="ask-card">
            <p>{d.rideAsk(task.fromName || house.familyName, task.place || d.sayNoPlace)}</p>
            {task.place ? (
              <a
                className="btn btn-ember btn-lg btn-block"
                href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                  house.memory.places.find((p) => p.name.toLowerCase() === task.place.toLowerCase())?.address || task.place,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  void post({ kind: "task_done", taskId: task.id, how: "opened" });
                  void post({ kind: "opened", what: "directions", label: task.place });
                }}
              >
                {d.yes}
              </a>
            ) : (
              <button type="button" className="btn btn-ember btn-lg btn-block" onClick={() => setTyping(true)}>
                {d.typeToMe}
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={() => void post({ kind: "task_done", taskId: task.id, how: "later" })}>
              {d.no}
            </button>
          </div>
        ) : null}

        {task && task.type === "call_me" ? (
          <div className="ask-card">
            <p>{d.callMeAsk(task.fromName || house.familyName)}</p>
            {(() => {
              const p = house.memory.people.find((x) => x.name === task.fromName) ?? first;
              return p?.phone ? (
                <a
                  className="btn btn-ember btn-lg btn-block"
                  href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}
                  onClick={() => {
                    void post({ kind: "task_done", taskId: task.id, how: "called" });
                    void post({ kind: "opened", what: "call", label: p.name });
                  }}
                >
                  <PhoneIcon /> {d.callNow}
                </a>
              ) : null;
            })()}
            <button type="button" className="btn btn-link btn-block" onClick={() => void post({ kind: "task_done", taskId: task.id, how: "later" })}>
              {d.later}
            </button>
          </div>
        ) : null}

        <nav className="shortcuts" aria-label={d.spirit}>
          {first?.phone ? (
            <button type="button" className="btn btn-ember btn-lg btn-block shortcut" onClick={() => setPending({ kind: "call", person: first })}>
              <PhoneIcon /> {d.callPerson(first.name)}
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-night btn-lg btn-block shortcut"
            onClick={() => {
              setTrickInit({ text: "", via: null });
              setSheet("trick");
            }}
          >
            <MaskIcon /> {d.isThisTrick}
          </button>
          <button type="button" className={`btn btn-lg btn-block shortcut ${dueSlots.length ? "btn-safe" : "btn-night"}`} onClick={() => setSheet("meds")}>
            <PillIcon /> {dueSlots.length ? d.medTime : d.myMedicines}
          </button>
          {unplayed.length ? (
            <button type="button" className="btn btn-night btn-lg btn-block shortcut is-treat" onClick={() => setSheet("treats")}>
              <GiftIcon /> {d.treatsWaiting(unplayed.length)}
            </button>
          ) : null}
        </nav>

        {typing ? (
          <form
            className="type-box"
            onSubmit={(e) => {
              e.preventDefault();
              const v = typed;
              setTyped("");
              void send(v);
            }}
          >
            <label htmlFor="type-to-me" className="sr-only">
              {d.typeToMe}
            </label>
            <input id="type-to-me" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={d.typePlaceholder} autoComplete="off" />
            <button type="submit" className="btn btn-ember" disabled={!typed.trim() || phase === "thinking"}>
              {d.send}
            </button>
          </form>
        ) : (
          <button type="button" className={`btn btn-block type-toggle ${micIssue || puzzled ? "btn-ember btn-lg" : "btn-link"}`} onClick={() => setTyping(true)}>
            {d.typeToMe}
          </button>
        )}

        {showReminders ? (
          <div className="remind-card">
            {push === "denied" ? (
              <p>{d.remindersDenied(house.familyName)}</p>
            ) : push === "ios-install" ? (
              <>
                <b>{d.remindersTitle}</b>
                <p>{d.remindersIos}</p>
              </>
            ) : push === "unsupported" ? (
              <p>{d.remindersDenied(house.familyName)}</p>
            ) : (
              <>
                <b>{d.remindersTitle}</b>
                <p>{d.remindersHint}</p>
                <div className="remind-actions">
                  <button type="button" className="btn btn-ember" onClick={() => void turnOnReminders()}>
                    {d.remindersTitle}
                  </button>
                  <button type="button" className="btn btn-link" onClick={() => setPushHidden(true)}>
                    {d.notNow}
                  </button>
                </div>
              </>
            )}
            {push === "denied" || push === "unsupported" || push === "ios-install" ? (
              <button type="button" className="btn btn-link" onClick={() => setPushHidden(true)}>
                {d.ok}
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      <MedSheet
        open={sheet === "meds"}
        d={d}
        slots={data.status.slots}
        due={dueSlots}
        takenAt={(iso) => {
          const p = localParts(new Date(iso), house.tz);
          return `${String(p.hh).padStart(2, "0")}:${String(p.mm).padStart(2, "0")}`;
        }}
        busy={busy}
        onTook={() => void took()}
        onLater={() => void later()}
        onClose={() => setSheet(null)}
      />
      <TrickSheet
        open={sheet === "trick"}
        d={d}
        familyName={house.familyName}
        initialText={trickInit.text}
        initialVia={trickInit.via}
        onClose={() => setSheet(null)}
        onCheck={checkTrick}
        onVerdict={onVerdict}
        onListen={async () => {
          const words = await listenOnce();
          setPhase("idle");
          return words;
        }}
      />
      <TreatsSheet
        open={sheet === "treats"}
        d={d}
        messages={data.messages}
        playingId={playingId}
        onPlay={(m) => void playTreat(m)}
        onClose={() => {
          stopSpeaking();
          setPlayingId(null);
          setSheet(null);
        }}
        relationOf={relationOf}
      />
      <LangSheet open={sheet === "lang"} d={d} lang={lang} onPick={(l) => void pickLang(l)} onClose={() => setSheet(null)} />
      <ConfirmSheet
        pending={pending}
        d={d}
        onYes={(p) => {
          setPending(null);
          const label = p.kind === "call" ? p.person.name : p.kind === "music" ? p.query : p.place.name;
          void post({ kind: "opened", what: p.kind, label });
          setCaption((c) => ({ ...c, spirit: p.kind === "call" ? d.sayCalling(p.person.name) : d.sayOpening(label) }));
        }}
        onNo={() => {
          setPending(null);
          void say(d.sayDeclined);
        }}
      />
    </main>
  );
}

export const IOS = isIos;
