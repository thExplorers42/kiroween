"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HouseState } from "@/lib/house";
import { saysFine, saysHelp, t } from "@/lib/i18n";
import { doseLine } from "@/lib/lines";
import { spiritFor } from "@/lib/spirits";
import { localParts } from "@/lib/time";
import type { FamilyMessage, Lang } from "@/lib/types";
import {
  Recorder,
  VoiceActivity,
  browserRecognition,
  hasBrowserRecognition,
  playUrl,
  speak,
  stopSpeaking,
  unlockAudio,
} from "@/lib/client/voice";
import { Machine, type Phase } from "./Machine";
import { SpiritCut } from "@/components/paper/SpiritCut";
import { HauntToggle } from "@/components/HauntToggle";
import { houseChannel } from "@/components/family/useHouse";
import { KitchenScene } from "@/components/stage/KitchenScene";
import { TAKEN_HOLD_MS, stageView } from "@/lib/stage";

const POLL_MS = 20_000;
const HEARTBEAT_MS = 120_000;
const REMIND_EVERY_MS = 15 * 60_000;
const MAX_REMINDERS = 3;
const KNOCK_REPEAT_MS = 2 * 60_000;
const MAX_KNOCK_LINES = 3;

type Turn = { role: "user" | "assistant"; content: string };

function lsGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function lsSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

async function postEvent(code: string, body: Record<string, unknown>) {
  const res = await fetch(`/api/household/${code}/events`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

export function Device({ code, embedded }: { code: string; embedded: boolean }) {
  const [state, setState] = useState<HouseState | null>(null);
  const [loadError, setLoadError] = useState<"missing" | "network" | null>(null);
  const [online, setOnline] = useState(true);
  const [phase, setPhase] = useState<Phase>("asleep");
  const [caption, setCaption] = useState("");
  const [captionLabel, setCaptionLabel] = useState<string | undefined>();
  const [clock, setClock] = useState("--:--");
  const [micOn, setMicOn] = useState(false);
  const [room, setRoom] = useState({ level: 0, active: false });
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  // Painted kitchen: the wake transition, the greeting, the "taken" beat and message playback drive the scene.
  const [waking, setWaking] = useState(false);
  const [greetingOn, setGreetingOn] = useState(false);
  const [takenAt, setTakenAt] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [wide, setWide] = useState(false);

  const offsetRef = useRef(0);
  const phaseRef = useRef<Phase>("asleep");
  const stateRef = useRef<HouseState | null>(null);
  const historyRef = useRef<Turn[]>([]);
  const recorderRef = useRef<Recorder | null>(null);
  const vadRef = useRef<VoiceActivity | null>(null);
  const sttBrokenRef = useRef(false);
  const busyRef = useRef(false);
  const stopGenRef = useRef(0);
  const playingMessagesRef = useRef(false);
  const quietTurnRef = useRef(false);

  const lang: Lang = state?.house.lang ?? "en";
  const d = t(lang);
  const spirit = spiritFor(lang);

  phaseRef.current = phase;
  stateRef.current = state;

  const setPhaseBoth = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
    if (vadRef.current) vadRef.current.muted = p === "speaking" || p === "listening";
  };

  /* -------------------------------------------------------------- data */

  const applyState = useCallback((s: HouseState) => {
    offsetRef.current = Date.parse(s.status.now) - Date.now();
    stateRef.current = s;
    setState(s);
    setLoadError(null);
    setOnline(true);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/household/${code}`, { cache: "no-store" });
      if (res.status === 404) return setLoadError("missing");
      if (!res.ok) throw new Error(String(res.status));
      applyState(await res.json());
    } catch {
      setOnline(false);
      if (!stateRef.current) setLoadError("network");
    }
  }, [code, applyState]);

  useEffect(() => {
    void refresh();
    const id = setInterval(() => document.visibilityState === "visible" && refresh(), POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  // Clock on the LCD runs on the household clock (which a demo may move ahead).
  useEffect(() => {
    const tick = () => {
      const s = stateRef.current;
      if (!s) return;
      const lp = localParts(new Date(Date.now() + offsetRef.current), s.house.tz);
      setClock(`${String(lp.hh).padStart(2, "0")}:${String(lp.mm).padStart(2, "0")}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [state?.house.tz]);

  // Panel beside the machine on landscape screens 1280px and wider; a band above it otherwise. On any landscape
  // screen the wake card sits to the right of the painted machine; on a phone it sits below it.
  const [narrow, setNarrow] = useState(true);
  const [landscape, setLandscape] = useState(false);
  useEffect(() => {
    const qs = {
      wide: window.matchMedia("(min-width: 1280px) and (orientation: landscape)"),
      narrow: window.matchMedia("(max-width: 819px)"),
      landscape: window.matchMedia("(min-width: 820px) and (orientation: landscape)"),
    };
    const on = () => {
      setWide(qs.wide.matches);
      setNarrow(qs.narrow.matches);
      setLandscape(qs.landscape.matches);
    };
    on();
    for (const q of Object.values(qs)) q.addEventListener("change", on);
    return () => {
      for (const q of Object.values(qs)) q.removeEventListener("change", on);
    };
  }, []);

  // Tell a family view open in this browser that something changed, so it refreshes at once instead of on its next
  // poll (the launch review saw the machine say "taken" while the family phone still said "missed").
  const announce = useCallback(() => {
    const dc = stateRef.current?.house.id;
    if (!dc || typeof BroadcastChannel === "undefined") return;
    try {
      const ch = new BroadcastChannel(houseChannel(dc));
      ch.postMessage({ at: Date.now() });
      ch.close();
    } catch {}
  }, []);

  // The "taken" beat holds for a few seconds, then the scene goes back to idle.
  useEffect(() => {
    if (takenAt === null) return;
    const id = setTimeout(() => setTakenAt(null), TAKEN_HOLD_MS + 50);
    return () => clearTimeout(id);
  }, [takenAt]);

  /* -------------------------------------------------------------- voice out */

  const say = useCallback(
    async (text: string, label?: string) => {
      const s = stateRef.current;
      setCaption(text);
      setCaptionLabel(label);
      setPhaseBoth("speaking");
      await speak(text, s?.house.lang ?? "en", { allowServer: s?.features.ai !== false });
      if (phaseRef.current === "speaking") setPhaseBoth("idle");
    },
    [],
  );

  /* -------------------------------------------------------------- medicines */

  const dueSlots = useMemo(
    () => (state?.status.slots ?? []).filter((s) => s.state === "due" || s.state === "missed"),
    [state],
  );
  const nextSlot = useMemo(() => (state?.status.slots ?? []).find((s) => s.state === "upcoming") ?? null, [state]);
  const dueLabel = dueSlots.length ? d.dueNow([...new Set(dueSlots.map((s) => s.medName))].join(", ")) : null;
  const nextLabel = !state
    ? ""
    : state.meds.length === 0
      ? d.noMeds
      : nextSlot
        ? d.nextDose(nextSlot.medName, nextSlot.slot)
        : d.allDone;

  const knock = state?.status.knock ?? null;
  const knocking = knock !== null && (knock.state === "waiting" || knock.state === "unanswered");
  const knockRel = knock ? relWord(d, knock.relation) : "";
  const knockHint = knock ? tidy(d.knockHint(knockRel, knock.fromName)) : "";
  const knockLine = knock ? tidy(d.knockLine(knockRel, knock.fromName)) : "";

  const answerKnock = useCallback(
    async (via: "button" | "voice") => {
      if (busyRef.current) return;
      busyRef.current = true;
      setPhaseBoth("thinking");
      try {
        const r = await postEvent(code, { kind: "knock_answered", via });
        applyState(r.state);
        announce();
        if (r.answered) await say(t(stateRef.current?.house.lang ?? "en").knockThanks);
        else setPhaseBoth("idle");
      } catch {
        // The knock stays pending and the button stays "I am fine", so the elder can tap again.
        setOnline(false);
        await say(t(stateRef.current?.house.lang ?? "en").offline);
      } finally {
        busyRef.current = false;
      }
    },
    [code, applyState, say, announce],
  );

  const tookIt = useCallback(
    async (via: "button" | "voice") => {
      if (busyRef.current) return;
      busyRef.current = true;
      tick();
      setPhaseBoth("thinking");
      try {
        const r = await postEvent(code, { kind: "dose_taken", via });
        applyState(r.state);
        announce();
        // The scene celebrates only what the server recorded, so the machine and the family view always agree.
        if (r.confirm?.confirmed?.length) setTakenAt(Date.now());
        await say(doseLine(stateRef.current?.house.lang ?? "en", r.confirm));
      } catch {
        setOnline(false);
        await say(t(stateRef.current?.house.lang ?? "en").offline);
      } finally {
        busyRef.current = false;
      }
    },
    [code, applyState, say, announce],
  );

  // Speak a reminder when a slot comes due; repeat every 15 minutes, at most 3 times.
  useEffect(() => {
    if (!state || phase !== "idle") return;
    const s = state;
    const check = () => {
      if (phaseRef.current !== "idle" || busyRef.current) return;
      const due = s.status.slots.filter((x) => x.state === "due" || (x.state === "missed" && Date.parse(s.status.now) - Date.parse(x.dueAt) < 3 * 3600_000));
      if (!due.length) return;
      const key = `hs:remind:${code}:${due[0].date}:${due.map((x) => `${x.medId}@${x.slot}`).join(",")}`;
      const rec = JSON.parse(lsGet(key) || '{"n":0,"at":0}') as { n: number; at: number };
      if (rec.n >= MAX_REMINDERS || Date.now() - rec.at < REMIND_EVERY_MS) return;
      lsSet(key, JSON.stringify({ n: rec.n + 1, at: Date.now() }));
      const names = [...new Set(due.map((x) => x.medName))].join(", ");
      void say(t(s.house.lang).remind(s.house.elderName, names));
    };
    const first = setTimeout(check, 1500);
    const id = setInterval(check, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [state, phase, code, say]);

  /* -------------------------------------------------------------- messages */

  const playMessages = useCallback(async () => {
    const s = stateRef.current;
    if (!s || busyRef.current) return;
    const dd = t(s.house.lang);
    const waiting = s.messages.filter((m) => !m.playedAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (!waiting.length) {
      await say(dd.noMessages);
      return;
    }
    busyRef.current = true;
    playingMessagesRef.current = true;
    setPlaying(true);
    const gen = stopGenRef.current;
    const stopped = () => stopGenRef.current !== gen;
    try {
      for (const m of waiting as FamilyMessage[]) {
        const rel = relWord(dd, m.relation);
        const intro = m.fromName ? tidy(dd.messageIntro(rel, m.fromName)) : dd.messageIntroNoName(dd.relation[m.relation] ?? dd.relation.family);
        await say(intro);
        if (stopped()) break;
        if (m.hasAudio) {
          setCaption(m.text || "♪");
          setCaptionLabel(m.fromName || rel);
          setPhaseBoth("speaking");
          await playUrl(`/api/household/${code}/messages/${m.id}/audio`);
          if (stopped()) break;
          setPhaseBoth("idle");
          if (m.text) await say(m.text, m.fromName || rel);
        } else {
          // Family text is read in the spirit's voice; it is their words, not the spirit's.
          await say(m.text, m.fromName || rel);
        }
        if (stopped()) break;
        await fetch(`/api/household/${code}/messages/${m.id}/played`, { method: "POST" }).catch(() => {});
        announce();
      }
      if (!stopped()) await say(dd.messagesDone);
    } finally {
      busyRef.current = false;
      playingMessagesRef.current = false;
      setPlaying(false);
      void refresh();
    }
  }, [code, say, refresh, announce]);

  /* -------------------------------------------------------------- conversation */

  const converse = useCallback(
    async (text: string) => {
      const s = stateRef.current;
      if (!s) return;
      // A pending knock is answered by a fine phrase on this device. The transcript stays in this variable.
      const k = s.status.knock;
      if (k && (k.state === "waiting" || k.state === "unanswered") && !saysHelp(text) && saysFine(s.house.lang, text)) {
        return answerKnock("voice");
      }
      setCaption(`“${text}”`);
      setCaptionLabel(s.house.elderName);
      setPhaseBoth("thinking");
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code, lang: s.house.lang, text, history: historyRef.current }),
        });
        if (!res.ok) {
          // The server answered but could not take this turn (busy or rate limited): the elder hears a calm spirit
          // line, never an error. "No connection" is only for when the network is really gone.
          await say(t(s.house.lang).fallback[0]);
          return;
        }
        const r = (await res.json()) as { reply: string; action: string | null };
        historyRef.current = [...historyRef.current, { role: "user" as const, content: text }, { role: "assistant" as const, content: r.reply }].slice(-8);
        if (r.reply) await say(r.reply);
        else setPhaseBoth("idle");
        if (r.action === "play_messages") await playMessages();
        if (r.action === "dose_taken" || r.action === "help") void refresh();
      } catch {
        await say(t(s.house.lang).offline);
      }
    },
    [code, say, playMessages, refresh, answerKnock],
  );

  const listenRef = useRef<(quiet?: boolean) => Promise<unknown>>(async () => {});
  const listen = useCallback(async (quiet = false) => {
    const s = stateRef.current;
    if (!s) return;
    stopSpeaking();
    const dd = t(s.house.lang);
    if (quiet) quietTurnRef.current = true;
    // Second press: stop and send.
    if (phaseRef.current === "listening" && recorderRef.current) {
      const rec = recorderRef.current;
      recorderRef.current = null;
      setPhaseBoth("thinking");
      const blob = await rec.stop();
      if (!blob) {
        await say(dd.couldNotHear);
        return;
      }
      const form = new FormData();
      form.append("audio", blob, "clip");
      form.append("lang", s.house.lang);
      try {
        const res = await fetch("/api/stt", { method: "POST", body: form });
        if (res.status === 503) sttBrokenRef.current = true;
        const data = res.ok ? await res.json() : null;
        const text = (data?.text as string | undefined)?.trim();
        if (text) {
          quietTurnRef.current = false;
          return converse(text);
        }
      } catch {}
      if (quietTurnRef.current) {
        // The knock listening turn found no words: stay quiet, the big button still answers.
        quietTurnRef.current = false;
        setPhaseBoth("idle");
        return;
      }
      await say(dd.couldNotHear);
      if (!hasBrowserRecognition()) setTyping(true);
      return;
    }
    if (phaseRef.current === "listening") return;

    // Server transcription when available, otherwise the browser's recogniser, otherwise the keyboard.
    if ((sttBrokenRef.current || !s.features.ai) && hasBrowserRecognition()) {
      setPhaseBoth("listening");
      setCaption(dd.listening);
      setCaptionLabel(undefined);
      const text = await browserRecognition(s.house.lang);
      quietTurnRef.current = false;
      if (text) return converse(text);
      setPhaseBoth("idle");
      if (quiet) return;
      await say(dd.couldNotHear);
      return;
    }
    if (!Recorder.supported()) {
      quietTurnRef.current = false;
      if (!quiet) setTyping(true);
      return;
    }
    const rec = new Recorder();
    const ok = await rec.start(12_000, () => {
      if (recorderRef.current === rec) void listen();
    });
    if (!ok) {
      quietTurnRef.current = false;
      if (quiet) return; // no microphone: the big button is the way to answer, no error shown
      setVoiceNote(dd.micOff);
      setTyping(true);
      return;
    }
    recorderRef.current = rec;
    setPhaseBoth("listening");
    setCaption(dd.listening);
    setCaptionLabel(undefined);
  }, [say, converse]);

  listenRef.current = listen;

  // Announce a pending knock: at once, then every 2 minutes, at most 3 times. Then listen for one turn.
  useEffect(() => {
    if (!knock || !knocking || phase !== "idle") return;
    const id0 = knock.id;
    const check = () => {
      const cur = stateRef.current?.status.knock;
      if (phaseRef.current !== "idle" || busyRef.current || !cur || cur.id !== id0) return;
      if (cur.state !== "waiting" && cur.state !== "unanswered") return;
      const key = `hs:knock:${code}:${id0}`;
      let rec = { n: 0, at: 0 };
      try {
        rec = JSON.parse(lsGet(key) || '{"n":0,"at":0}');
      } catch {}
      if (rec.n >= MAX_KNOCK_LINES || (rec.n > 0 && Date.now() - rec.at < KNOCK_REPEAT_MS)) return;
      lsSet(key, JSON.stringify({ n: rec.n + 1, at: Date.now() }));
      void say(knockLine).then(() => {
        const now = stateRef.current?.status.knock;
        if (phaseRef.current === "idle" && now?.id === id0 && (now.state === "waiting" || now.state === "unanswered")) void listenRef.current(true);
      });
    };
    const first = setTimeout(check, 500);
    const id = setInterval(check, 15_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [knock?.id, knocking, phase, code, say, knockLine]); // eslint-disable-line react-hooks/exhaustive-deps

  /* -------------------------------------------------------------- language dial */

  const tune = useCallback(
    async (l: Lang) => {
      const s = stateRef.current;
      if (!s || s.house.lang === l) return;
      tick();
      stopSpeaking();
      const optimistic = { ...s, house: { ...s.house, lang: l, spiritName: spiritFor(l).name } };
      applyState(optimistic);
      historyRef.current = [];
      try {
        const res = await fetch(`/api/household/${code}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ lang: l }),
        });
        if (res.ok) applyState(await res.json());
      } catch {}
      if (phaseRef.current !== "asleep") {
        setPhaseBoth("idle");
        await say(greeting(l, optimistic.house.elderName, optimistic.status.now, optimistic.house.tz));
      }
    },
    [code, applyState, say],
  );

  /* -------------------------------------------------------------- wake + background */

  const wake = useCallback(async () => {
    const s = stateRef.current;
    if (!s) return;
    unlockAudio();
    // The lamp comes up first (night kitchen to day, the spotlight moves onto Hob, the wake card fades), then the
    // scene settles beside the machine and Hob waves through the greeting.
    const still =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.haunt === "off";
    setWaking(true);
    await new Promise((r) => setTimeout(r, still ? 0 : 1100));
    setWaking(false);
    setPhaseBoth("idle");
    postEvent(code, { kind: "wake" }).catch(() => {});
    const vad = new VoiceActivity(
      (seconds) => postEvent(code, { kind: "voice", seconds }).catch(() => {}),
      (level, active) => setRoom({ level, active }),
    );
    // Never let the permission prompt hold up the greeting: start listening in parallel.
    void vad.start().then((ok) => {
      if (ok) {
        vadRef.current = vad;
        vad.muted = phaseRef.current === "speaking" || phaseRef.current === "listening";
        setMicOn(true);
      } else {
        setVoiceNote(t(stateRef.current?.house.lang ?? "en").micOff);
      }
    });
    const dd = t(s.house.lang);
    let line = greeting(s.house.lang, s.house.elderName, s.status.now, s.house.tz);
    if (s.unplayed > 0) line += ` ${dd.messagesWaiting(s.unplayed)}${s.house.lang === "hi" ? "।" : "."}`;
    const k = s.status.knock;
    const pending = k && (k.state === "waiting" || k.state === "unanswered") ? k : null;
    if (pending) lsSet(`hs:knock:${code}:${pending.id}`, JSON.stringify({ n: 1, at: Date.now() }));
    setGreetingOn(true);
    try {
      await say(line);
    } finally {
      setGreetingOn(false);
    }
    // Greeting first, then the knock line.
    if (pending && stateRef.current?.status.knock?.id === pending.id && stateRef.current.status.knock.state !== "answered") {
      const rel = relWord(dd, pending.relation);
      await say(tidy(dd.knockLine(rel, pending.fromName)));
      void listenRef.current(true);
    }
  }, [code, say]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase === "asleep") return;
    const id = setInterval(() => postEvent(code, { kind: "heartbeat" }).catch(() => setOnline(false)), HEARTBEAT_MS);
    const onHide = () => document.visibilityState === "hidden" && vadRef.current?.report();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [phase === "asleep", code]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => vadRef.current?.stop(), []);

  /* -------------------------------------------------------------- render */

  if (loadError === "missing") {
    return (
      <main className="device device-empty">
        <div className="empty-card">
          <h1>No house with that code</h1>
          <p>Check the code on the family dashboard, then try again.</p>
          <Link className="device-link" href="/pair">
            Enter a code
          </Link>
        </div>
      </main>
    );
  }
  if (!state) {
    return (
      <main className="device device-empty" aria-busy="true">
        <div className="empty-card">
          {loadError === "network" ? (
            <>
              <h1>The machine cannot reach the house</h1>
              <p>Check the internet connection. It will keep trying.</p>
              <button className="device-link" onClick={() => refresh()}>
                Try again
              </button>
            </>
          ) : (
            <p className="warming">Warming up the valves…</p>
          )}
        </div>
      </main>
    );
  }

  const onBig = () => {
    if (phase === "listening") return void listen();
    if (knocking && phase !== "thinking") return void answerKnock("button");
    if (dueLabel && phase !== "thinking") return void tookIt("button");
    return void listen();
  };

  const slots = state.status.slots;
  const asleep = phase === "asleep";
  const view = stageView({
    awake: !asleep,
    waking,
    greeting: greetingOn,
    due: slots.some((x) => x.state === "due"),
    missed: slots.some((x) => x.state === "missed"),
    quiet: state.status.alerts.some((a) => a.reason === "quiet"),
    knocking,
    playingMessages: playing,
    takenAt,
    now: Date.now(),
  });
  const sceneFull = asleep || waking;
  const sceneLayout = sceneFull ? "full" : wide ? "aside" : "band";

  return (
    <main className={`device ${embedded ? "embedded" : ""} ${sceneFull ? "" : wide ? "with-aside" : "with-band"}`} lang={lang}>
      <KitchenScene
        className={sceneLayout}
        view={view}
        speaking={phase === "speaking"}
        clock={clock}
        unplayed={state.unplayed}
        fit={narrow && !landscape ? (sceneFull ? "width" : "focus") : "cover"}
        anchorX={sceneFull && landscape ? 0.36 : 0.5}
        anchorY={sceneFull && !landscape ? 0.3 : sceneLayout === "band" ? 0.56 : 0.5}
      />
      <header className="device-head">
        <span className="house-name">{state.house.elderName}</span>
        {!online && <span className="net-warn">{d.offline}</span>}
      </header>

      <Machine
        lang={lang}
        phase={phase}
        clock={clock}
        lcdLine={knocking ? "KNOCK" : state.unplayed > 0 ? `MSG ${state.unplayed}` : `${spirit.frequency} FM`}
        caption={caption || spirit.lore}
        captionLabel={caption ? captionLabel : undefined}
        unplayed={state.unplayed}
        dueLabel={dueLabel}
        knocking={knocking}
        knockHint={knockHint}
        nextLabel={nextLabel}
        roomLevel={room.level}
        roomActive={room.active}
        micOn={micOn}
        labels={{
          talk: d.talk,
          talkHint: d.talkHint,
          listening: d.listening,
          thinking: d.thinking,
          speaking: d.speaking,
          tookIt: d.tookIt,
          iAmFine: d.iAmFine,
          tookItHint: d.tookItHint,
          messages: d.messages,
          stop: d.stop,
          tuneHint: d.tuneHint,
        }}
        onTune={tune}
        onBig={onBig}
        onTalk={() => void listen()}
        onMessages={() => {
          // Pressing the light while messages play stops them. Pressing it while the spirit is saying
          // anything else interrupts the spirit and plays the messages: the light always does what it promises.
          const playingMessages = playingMessagesRef.current;
          if (phase === "speaking") {
            stopGenRef.current++;
            stopSpeaking();
            setPhaseBoth("idle");
          }
          if (!playingMessages) setTimeout(() => void playMessages(), 0);
        }}
        onStop={() => {
          stopGenRef.current++;
          stopSpeaking();
          setPhaseBoth("idle");
        }}
      />

      <section className="below">
        <p className="room-line">
          <span className={`room-dot ${micOn ? (room.active ? "active" : "on") : "off"}`} aria-hidden="true" />
          {micOn ? d.listeningRoom : voiceNote ?? d.micOff}
        </p>

        {typing ? (
          <form
            className="type-box"
            onSubmit={(e) => {
              e.preventDefault();
              const v = typed.trim();
              if (!v) return;
              setTyped("");
              void converse(v);
            }}
          >
            <label className="sr-only" htmlFor="type-input">
              {d.typePlaceholder}
            </label>
            <input id="type-input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={d.typePlaceholder} autoComplete="off" />
            <button type="submit">{d.send}</button>
          </form>
        ) : (
          <button className="type-toggle" onClick={() => setTyping(true)}>
            {d.typeInstead}
          </button>
        )}

        {!embedded && (
          <HauntToggle
            variant="device"
            labels={{ title: d.motionTitle, full: d.motionFull, calm: d.motionCalm, off: d.motionOff }}
          />
        )}

        {state.house.isDemo && (
          <div className="demo-panel">
            <p className="demo-title">Demo controls</p>
            <div className="demo-row">
              <button
                onClick={() => postEvent(code, { kind: "voice", seconds: 30, simulated: true }).then((r) => applyState(r.state)).catch(() => {})}
              >
                Pretend someone spoke
              </button>
              {knocking && (
                <button onClick={() => void answerKnock("voice")}>Pretend I said I am fine</button>
              )}
              {!embedded && (
                <Link href="/demo">See both sides at once</Link>
              )}
            </div>
            <p className="demo-note">
              Voice activity is counted on this device and sent as seconds per minute. This button adds 30 seconds, as if the room had talked.
            </p>
          </div>
        )}
      </section>

      {(asleep || waking) && (
        <div className={`wake-overlay over-scene ${waking ? "leaving" : ""}`}>
          <button className="wake-btn" onClick={() => void wake()} disabled={waking} autoFocus>
            <SpiritCut lang={lang} className="wake-art" rise />
            <span className="wake-title">{d.wakeTitle}</span>
            <span className="wake-hint">{knocking ? knockLine : d.wakeHint}</span>
          </button>
        </div>
      )}
    </main>
  );
}

/** "Your granddaughter" before a name; for the generic "family" relation just the name ("Priya is knocking"). */
function relWord(d: ReturnType<typeof t>, relation: string): string {
  return relation === "family" ? "" : (d.relation[relation as keyof typeof d.relation] ?? "");
}
/** Collapse the gap a missing relation word leaves, and capitalise the first letter. */
function tidy(line: string): string {
  const s = line.replace(/\s+/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** One short haptic tick for the two moments that matter (station change, "I took it"). */
function tick() {
  try {
    navigator.vibrate?.(8);
  } catch {}
}

function greeting(lang: Lang, name: string, nowIso: string, tz: string): string {
  const h = localParts(new Date(nowIso), tz).hh;
  const d = t(lang);
  return h < 12 ? d.greetMorning(name) : h < 17 ? d.greetAfternoon(name) : d.greetEvening(name);
}
