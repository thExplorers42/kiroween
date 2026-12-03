import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapView, type Focus } from './components/MapView';
import { Home } from './components/Home';
import { Walks } from './components/Walks';
import { SettingsView } from './components/SettingsView';
import { Recording } from './components/Recording';
import { Caught } from './components/Caught';
import { Glimpse } from './components/Glimpse';
import { Tape } from './components/Tape';
import { NoLocationSheet, SavedSheet } from './components/Sheets';
import { fmtShort } from './components/Ribbon';
import { useRecorder } from './hooks/useRecorder';
import { buildTrail, originAfterImport, pointAt, restStall, shakeOffFor, simulate, SHAKE_OFF_STALL_MS } from './lib/follower';
import { bearing } from './lib/geo';
import { approachSector } from './lib/approach';
import { vignetteOpacity, vignetteVisible } from './lib/ladder';
import { autoReason as autoReasonFor, effectiveCalm, loadStoredTier, motionOff as motionOffFor, parseTier, readSignals, resolveTier, saveTier, watchSignals, type HauntTier } from './lib/tier';
import { streetAt } from './lib/streets';
import { seedDemo } from './lib/demo';
import { ribbonRows } from './lib/ribbon';
import { duskAlertDue, isDusk } from './lib/dusk';
import { guessCenter, locationAccess, quietPosition } from './lib/where';
import { emptyData, load, loadLive, loadMode, save, saveMode, wipe } from './lib/store';
import { agoPhrase, plural, lastDays, restBank, streak as calcStreak, fmtDist } from './lib/stats';
import type { AppData, Mode, Settings, Walk } from './lib/types';

type Tab = 'home' | 'walks' | 'settings';

const DEMO_MAX_AGE = 6 * 3_600_000;
/** The sample week runs fast while you rest: one real second is this many sample seconds. */
const SAMPLE_SPEED = 150;
const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');

function initial(mode: Mode): AppData {
  const d = load(mode);
  if (mode === 'demo') {
    // A stale sample would show a week that ended days ago. Re-seed it.
    if (!d || Date.now() - d.createdAt > DEMO_MAX_AGE) {
      const s = seedDemo();
      if (d) s.settings = { ...s.settings, calm: d.settings.calm, sound: d.settings.sound, glimpses: d.settings.glimpses };
      s.onboarded = true;
      return s;
    }
    return d;
  }
  return d ?? { ...emptyData('real'), onboarded: true };
}

const tabFromHash = (): Tab => (location.hash === '#walks' ? 'walks' : location.hash === '#settings' ? 'settings' : 'home');

export default function App() {
  const [data, setData] = useState<AppData>(() => initial(loadMode() ?? 'real'));
  const [tab, setTabState] = useState<Tab>(tabFromHash);
  const [focus, setFocus] = useState<Focus>({ kind: 'all', n: 0 });
  const [street, setStreet] = useState<string | null>(null);
  const [glimpse, setGlimpse] = useState(false);
  const [tape, setTape] = useState(false);
  const [caughtOpen, setCaughtOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const [caughtAtStart, setCaughtAtStart] = useState(false);
  const [noLocation, setNoLocation] = useState(false);
  const [saved, setSaved] = useState<{ gained: number; lead: number; shookOff: boolean; until: number | null } | null>(null);
  const [addSteps, setAddSteps] = useState(0);
  const [fallback, setFallback] = useState<{ center: [number, number]; exact: boolean } | null>(() => {
    const c = guessCenter();
    return c ? { center: c, exact: false } : null;
  });
  const demo = data.mode === 'demo';

  // Tabs live in the URL hash so the back button returns to the lead.
  const setTab = useCallback((t: Tab) => {
    if (t === tabFromHash()) return;
    if (t === 'home') {
      if (history.state?.itf) history.back();
      else history.replaceState(null, '', location.pathname + location.search);
    } else {
      history.pushState({ itf: 1 }, '', `#${t}`);
    }
    setTabState(t);
  }, []);
  const recordingRef = useRef(false);
  useEffect(() => {
    const pop = () => {
      // During a walk, back stays on the walk: finishing or discarding is the way out.
      if (recordingRef.current) {
        history.pushState({ itf: 'rec' }, '', location.pathname + location.search);
        setToast({ msg: 'Finish or discard your walk first.' });
        window.setTimeout(() => setToast((t) => (t?.msg === 'Finish or discard your walk first.' ? null : t)), 3500);
        return;
      }
      setTabState(tabFromHash());
    };
    window.addEventListener('popstate', pop);
    window.addEventListener('hashchange', pop);
    return () => {
      window.removeEventListener('popstate', pop);
      window.removeEventListener('hashchange', pop);
    };
  }, []);

  // Haunt tier: the user's choice wins, else device signals pick it.
  const [chosen, setChosen] = useState<HauntTier | null>(() => parseTier(loadStoredTier()));
  const [signals, setSignals] = useState(readSignals);
  useEffect(() => watchSignals(setSignals), []);
  const tier = resolveTier(chosen, signals, data.settings.calm);
  const autoReason = autoReasonFor(chosen, signals, data.settings.calm);
  const calm = effectiveCalm(tier);
  const motionOff = motionOffFor(tier, signals.reducedMotion);
  const pickTier = (t: HauntTier) => {
    saveTier(t);
    setChosen(t);
  };
  useEffect(() => {
    document.documentElement.dataset.tier = tier;
  }, [tier]);
  const viewSettings = useMemo(() => ({ ...data.settings, calm }), [data.settings, calm]);

  // Persist.
  const warnedFull = useRef(false);
  useEffect(() => {
    if (save(data) || warnedFull.current) return;
    warnedFull.current = true;
    flash('This browser is out of space. Download a backup in Settings so nothing is lost.');
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Clock. The sample week carries its own offset; real mode only moves it with ?debug=1.
  const offsetRef = useRef(data.clockOffset);
  offsetRef.current = data.clockOffset;
  const clock = useCallback(() => Date.now() + offsetRef.current, []);
  const [now, setNow] = useState(clock);
  useEffect(() => {
    const id = window.setInterval(() => setNow(clock()), 1000);
    const vis = () => setNow(clock());
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [clock]);

  const advanceClock = useCallback((ms: number) => {
    offsetRef.current += ms;
    setData((d) => ({ ...d, clockOffset: d.clockOffset + ms }));
    setNow(Date.now() + offsetRef.current);
  }, []);

  const rec = useRecorder({ settings: data.settings, demo, clock, advanceClock });
  const recording = rec.state === 'recording' || rec.state === 'starting';
  recordingRef.current = recording;
  useEffect(() => {
    if (!recording) return;
    history.pushState({ itf: 'rec' }, '', location.pathname + location.search);
    setTabState('home');
  }, [recording]);
  const leaveWalkEntry = () => {
    history.replaceState(null, '', location.pathname + location.search);
    setTabState('home');
  };

  // Where you are before your first walk: exact if location is already allowed.
  useEffect(() => {
    quietPosition().then((p) => p && setFallback({ center: p, exact: true }));
  }, []);

  // A walk in progress survives a reload.
  useEffect(() => {
    if (data.mode !== 'real') return;
    const l = loadLive();
    if (l) {
      rec.resume(l);
      flash('Still recording your walk.');
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (rec.problem === 'denied' || rec.problem === 'unsupported' || rec.problem === 'nosensor') setNoLocation(true);
  }, [rec.problem]);

  // The trail, including a walk in progress.
  const livePts = rec.live?.points;
  const liveLen = livePts?.length ?? 0;
  const liveDist = rec.live?.distance ?? 0;
  const trail = useMemo(() => {
    const ws: Walk[] = data.walks.filter((w) => w.start <= now);
    if (rec.live && (rec.live.points.length > 1 || (rec.live.stepsOnly && rec.live.distance > 0))) {
      ws.push({
        id: 'live', start: rec.live.start, end: Number.MAX_SAFE_INTEGER,
        points: rec.live.stepsOnly ? [] : rec.live.points,
        distance: rec.live.distance, steps: rec.live.steps, stepSource: rec.live.stepSource,
      });
    }
    return buildTrail(ws);
  }, [data.walks, liveLen, rec.live?.stepsOnly ? Math.round(liveDist) : 0, data.walks.some((w) => w.start > now)]); // eslint-disable-line react-hooks/exhaustive-deps

  const st = useMemo(() => {
    // A steps-only live walk has no timestamps per point: count its distance as walked now.
    const s = simulate(trail, data.stalls, data.settings.paceMPerDay, now, data.origin);
    if (rec.live?.stepsOnly) {
      const lead = s.lead + rec.live.distance;
      return { ...s, youDist: s.youDist + rec.live.distance, lead };
    }
    return s;
  }, [trail, data.stalls, data.settings.paceMPerDay, now, data.origin, rec.live?.stepsOnly, liveDist]); // eslint-disable-line react-hooks/exhaustive-deps
  const itPoint = useMemo(() => (trail.walks.length && (trail.walks[0].end <= now || data.origin) ? pointAt(trail, st.itDist) : null), [trail, st.itDist, now, data.origin]);
  const rows = useMemo(() => ribbonRows(trail, st.itDist, { maxWalkRows: 3 }), [trail, st.itDist]);
  const lastWalk = trail.walks[trail.walks.length - 1];
  const lastPt = lastWalk?.points[lastWalk.points.length - 1];
  const youNow: [number, number] | null = rec.live?.points.length
    ? [rec.live.points[rec.live.points.length - 1][0], rec.live.points[rec.live.points.length - 1][1]]
    : lastPt ? [lastPt[0], lastPt[1]] : null;
  const bearingDeg = youNow && itPoint ? bearing(youNow, itPoint.lonLat) : NaN;
  const lampsOut = vignetteVisible({ tier, etaMs: st.eta, caught: st.caught, onMap: !!itPoint && !itPoint.offMap, hasUserPoint: !!youNow, bearingDeg });
  const vignette = { visible: lampsOut, opacity: vignetteOpacity(st.eta) * 0.7, sector: lampsOut ? approachSector(bearingDeg) : null };
  const itHeading = useMemo(() => {
    if (!itPoint || itPoint.offMap) return 0;
    const ahead = pointAt(trail, st.itDist + 15);
    return ahead ? bearing(itPoint.lonLat, ahead.lonLat) : 0;
  }, [itPoint, trail, st.itDist]);

  // Street under It, looked up every ~50 m.
  const itKey = itPoint && !itPoint.offMap ? `${itPoint.lonLat[0].toFixed(3)},${itPoint.lonLat[1].toFixed(3)}` : '';
  useEffect(() => {
    if (!itPoint || itPoint.offMap) {
      setStreet(null);
      return;
    }
    let live = true;
    let t = 0;
    // Tiles can be slow on a cold load: try again a few times before giving up.
    const look = (tries: number) =>
      streetAt(itPoint.lonLat)
        .then((s) => s ?? streetAt(itPoint.lonLat, 150))
        .then((s) => {
          if (!live) return;
          if (s) setStreet(s);
          else if (tries > 0) t = window.setTimeout(() => look(tries - 1), 2500);
        })
        .catch(() => {
          if (live && tries > 0) t = window.setTimeout(() => look(tries - 1), 2500);
        });
    look(3);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [itKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const week = useMemo(() => lastDays(data.walks, now, 7), [data.walks, now]);
  const restDays = useMemo(() => data.stalls.filter((x) => x.reason === 'rest-day').map((x) => x.at), [data.stalls]);
  const streak = useMemo(() => calcStreak(data.walks, now, data.settings.goalSteps, restDays), [data.walks, now, data.settings.goalSteps, restDays]);
  const bank = useMemo(() => restBank(data.walks, data.stalls, now, data.settings.goalSteps).balance, [data.walks, data.stalls, now, data.settings.goalSteps]);

  // The caught screen opens when It reaches you (not while you are walking).
  const wasCaught = useRef(false);
  useEffect(() => {
    if (st.caught && !wasCaught.current && !recording) setCaughtOpen(true);
    if (!st.caught) setCaughtOpen(false);
    wasCaught.current = st.caught;
  }, [st.caught, recording]);

  const overlay = tape || glimpse || (caughtOpen && !recording) || noLocation || !!saved;

  // Sample week: time runs fast while you rest, so you watch It close in and catch you.
  useEffect(() => {
    if (!demo || recording || st.caught || overlay || DEBUG) return;
    const TICK = 250;
    const id = window.setInterval(() => advanceClock(TICK * SAMPLE_SPEED), TICK);
    return () => window.clearInterval(id);
  }, [demo, recording, st.caught, overlay, advanceClock]);

  // Dusk alert: once an evening, when It is close.
  const duskPlace = youNow ?? fallback?.center ?? null;
  const near = st.lead < 1000 || st.eta < 8 * 3_600_000;
  useEffect(() => {
    if (recording) return;
    if (!duskAlertDue({ now, lonLat: duskPlace, lead: st.lead, eta: st.eta, caught: st.caught, walks: trail.walks.length, lastAlertAt: data.lastDuskAt ?? 0 })) return;
    setData((d) => ({ ...d, lastDuskAt: now }));
    if (data.settings.duskAlerts && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      navigator.serviceWorker?.ready
        .then((r) => r.showNotification(`Something was on ${street ?? 'your street'}`, { body: `${fmtShort(st.lead)} from where you stopped.`, icon: '/icon-192.png', tag: 'dusk' }))
        .catch(() => {});
    }
  }, [now, recording]); // eslint-disable-line react-hooks/exhaustive-deps
  const alertOn = !recording && !st.caught && near && trail.walks.length > 0 && !!data.lastDuskAt && now - data.lastDuskAt < 10 * 3_600_000 && now >= data.lastDuskAt && isDusk(now, duskPlace);
  const canGlimpse = tier === 'full' && data.settings.glimpses && !!itPoint && !itPoint.offMap;
  const onAlert = () => {
    if (canGlimpse) setGlimpse(true);
    else setFocus((f) => ({ kind: 'it', n: f.n + 1 }));
  };
  const alertCard = (cls: string) =>
    alertOn ? (
      <button className={`alert ${cls}`} onClick={onAlert} aria-label={`Something was on ${street ?? 'your street'}. ${fmtShort(st.lead)} from where you stopped. ${canGlimpse ? 'Show footage.' : 'Show on map.'}`}>
        <span className="treated" aria-hidden="true"><img src="/night-thumb.jpg" alt="" /></span>
        <span>
          <b className="d">Something was on {street ?? 'your street'}</b>
          <small>
            {new Date(data.lastDuskAt!).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · {fmtShort(st.lead)} from where you stopped
          </small>
        </span>
      </button>
    ) : null;

  const toastTimer = useRef<number | null>(null);
  const flash = (msg: string, undo?: () => void) => {
    setToast({ msg, undo });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 7000 : 4200);
  };

  const startWalk = async () => {
    setCaughtOpen(false);
    setCaughtAtStart(st.caught);
    if (!demo && (await locationAccess()) === 'denied') {
      setNoLocation(true);
      return;
    }
    await rec.start();
  };

  const startStepsOnly = async () => {
    setNoLocation(false);
    rec.clearProblem();
    setCaughtAtStart(st.caught);
    await rec.startStepsOnly();
  };

  // "Watch a sample walk": switch to the sample, then start its walk once the mode has changed.
  const [pendingSampleWalk, setPendingSampleWalk] = useState(false);
  useEffect(() => {
    if (pendingSampleWalk && demo && !recording) {
      setPendingSampleWalk(false);
      setCaughtAtStart(false);
      rec.start();
    }
  }, [pendingSampleWalk, demo]); // eslint-disable-line react-hooks/exhaustive-deps

  const nameWalk = (w: Walk) => {
    if (w.points.length < 2 || w.name === 'Blackford Hill') return;
    const a = w.points[0];
    const b = w.points[w.points.length - 1];
    Promise.all([streetAt([a[0], a[1]]), streetAt([b[0], b[1]])])
      .then(([s, e]) => {
        if (!s && !e) return;
        const name = s && e && s !== e ? `${s} to ${e}` : `${s ?? e}`;
        setData((d) => ({ ...d, walks: d.walks.map((x) => (x.id === w.id ? { ...x, name } : x)) }));
      })
      .catch(() => {});
  };

  const stopWalk = () => {
    const leadNow = st.lead;
    const w = rec.stop();
    // Land on the lead, whatever the back button did during the walk.
    setToast(null);
    leaveWalkEntry();
    if (!w) {
      flash(rec.live?.stepsOnly ? 'Too short to keep. Walk a little further next time.' : 'Too short to keep. Walks under 50 m are not saved.');
      return;
    }
    const stall = shakeOffFor(data.walks, data.stalls, data.settings.paceMPerDay, w, data.origin);
    setData((d) => ({ ...d, walks: [...d.walks, w], stalls: stall ? [...d.stalls, stall] : d.stalls }));
    setSaved({ gained: w.distance, lead: leadNow, shookOff: !!stall, until: stall ? stall.at + SHAKE_OFF_STALL_MS : null });
    setFocus((f) => ({ kind: 'all', n: f.n + 1 }));
    nameWalk(w);
  };

  const spendRest = () => {
    if (bank < 1) return;
    const stall = restStall(data.stalls, clock());
    setData((d) => ({ ...d, stalls: [...d.stalls, stall] }));
    flash('Rest day spent. It waits for 24 hours.', () => {
      setData((d) => ({ ...d, stalls: d.stalls.filter((x) => x !== stall) }));
      setToast(null);
    });
  };

  const switchMode = (m: Mode, fresh = false) => {
    if (recording) rec.cancel();
    saveMode(m);
    const d = m === 'demo' && fresh ? seedDemo() : initial(m);
    d.onboarded = true;
    if (m === 'demo') d.settings = { ...d.settings, glimpses: data.settings.glimpses };
    offsetRef.current = d.clockOffset;
    setData(d);
    setNow(Date.now() + d.clockOffset);
    setStreet(null);
    setCaughtOpen(false);
    wasCaught.current = false;
    setFocus((f) => ({ kind: 'all', n: f.n + 1 }));
    setTab('home');
  };

  const setSettings = (s: Partial<Settings>) => setData((d) => ({ ...d, settings: { ...d.settings, ...s } }));

  const stillFor = rec.live && !rec.live.simulated ? (now - rec.live.start) / 1000 : 0;
  const hasWalks = trail.walks.length > 0;
  const view = recording ? 'rec' : tab;
  const canCountSteps = typeof window !== 'undefined' && 'DeviceMotionEvent' in window && window.matchMedia('(pointer: coarse)').matches;
  const caughtWhen = st.caught && itPoint ? agoPhrase(trail.walks[itPoint.walkIndex].end, now) : null;

  return (
    <div className={`app tier-${tier} view-${view} ${st.caught ? 'is-caught' : ''}`}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="duo" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values=".33 .33 .33 0 0  .33 .33 .33 0 0  .33 .33 .33 0 0  0 0 0 1 0" />
          <feComponentTransfer>
            <feFuncR type="table" tableValues="0.06 1" />
            <feFuncG type="table" tableValues="0.05 0.55" />
            <feFuncB type="table" tableValues="0.04 0.2" />
          </feComponentTransfer>
        </filter>
      </svg>

      <div className="wrap" inert={overlay || undefined}>
        <header className="top">
          {view === 'walks' || view === 'settings' ? (
            <button className="back" onClick={() => setTab('home')} aria-label="Back to your lead">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
          ) : null}
          <span className="logo d">It <em>Follows</em></span>
          {!recording && (
            <nav className="nav" aria-label="Sections">
              <button className={`icon ${tab === 'walks' ? 'on' : ''}`} onClick={() => setTab(tab === 'walks' ? 'home' : 'walks')} aria-label="Your walks" aria-current={tab === 'walks' ? 'page' : undefined}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19c2-6 5-2 7-8s5-5 7-6" /><circle cx="5" cy="19" r="1.6" /><circle cx="19" cy="5" r="1.6" /></svg>
                <span>Walks</span>
              </button>
              <button className={`icon ${tab === 'settings' ? 'on' : ''}`} onClick={() => setTab(tab === 'settings' ? 'home' : 'settings')} aria-label="Settings" aria-current={tab === 'settings' ? 'page' : undefined}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
                <span>Settings</span>
              </button>
            </nav>
          )}
        </header>

        <main className="colL" id="main" tabIndex={-1}>
          {demo && (
            <div className="sample" role="note">
              <span><b>Sample week</b> · time runs fast</span>
              <button className="link" onClick={() => switchMode('real')}>Use my walks</button>
            </div>
          )}

          {view === 'rec' ? (
            <Recording
              live={rec.live}
              starting={rec.state === 'starting'}
              problem={rec.problem}
              st={st}
              trail={trail}
              rows={rows}
              street={street}
              caughtAtStart={caughtAtStart}
              now={now}
              calm={calm}
              stillFor={stillFor}
              onSample={() => {
                rec.cancel();
                switchMode('demo', true);
                setPendingSampleWalk(true);
              }}
            />
          ) : view === 'home' ? (
            <Home st={st} trail={trail} rows={rows} itPoint={itPoint} street={street} now={now} pace={data.settings.paceMPerDay} calm={calm} alert={alertCard('m')} />
          ) : view === 'walks' ? (
            <Walks
              walks={trail.walks.filter((w) => w.id !== 'live')}
              week={week}
              settings={viewSettings}
              stalls={data.stalls}
              origin={data.origin}
              now={now}
              streak={streak}
              bank={bank}
              catches={st.catches}
              openAdd={addSteps}
              onRest={spendRest}
              onTape={() => setTape(true)}
              onShow={(i) => {
                setFocus((f) => ({ kind: 'walk', walkIndex: i, n: f.n + 1 }));
                setTab('home');
              }}
              onDelete={(id) => setData((d) => ({ ...d, walks: d.walks.filter((w) => w.id !== id) }))}
              onAddSteps={(steps, at) => {
                const w: Walk = { id: `m-${at.toString(36)}`, name: 'Steps added by hand', start: at, end: at, points: [], distance: steps * data.settings.strideM, steps, stepSource: 'manual' };
                setData((d) => ({ ...d, walks: [...d.walks, w] }));
                flash(`${plural(steps, 'step')} added. ${fmtDist(w.distance)} more for It to walk.`);
                setTab('home');
              }}
              onImportWalks={(walks) => {
                const at = clock();
                setData((d) => {
                  const origin = originAfterImport({ walksBefore: d.walks, imported: walks, stalls: d.stalls, pace: d.settings.paceMPerDay, now: at, originBefore: d.origin });
                  return { ...d, walks: [...d.walks, ...walks], origin };
                });
                flash(`${walks.length} ${walks.length === 1 ? 'walk' : 'walks'} added. ${fmtDist(walks.reduce((a, w) => a + w.distance, 0))}.`);
              }}
            />
          ) : (
            <SettingsView
              data={data}
              tier={tier}
              autoReason={autoReason}
              onTier={pickTier}
              onChange={setSettings}
              onMode={(m) => switchMode(m, m === 'demo')}
              onImport={(d) => setData({ ...emptyData(data.mode), ...d, mode: data.mode, onboarded: true })}
              onWipe={() => {
                wipe(data.mode);
                if (data.mode === 'demo') switchMode('demo', true);
                else setData({ ...emptyData('real'), onboarded: true, settings: data.settings });
              }}
            />
          )}

          {(view === 'home' || view === 'rec') && (
            <div className="dock">
              {view === 'rec' ? (
                <>
                  <button className="cta" onClick={stopWalk} disabled={rec.state === 'starting' && !rec.live?.points.length && !rec.live?.stepsOnly}>
                    Finish walk
                  </button>
                  <button className="link quiet" onClick={() => { rec.cancel(); leaveWalkEntry(); }}>Discard</button>
                </>
              ) : (
                <>
                  <button className="cta" onClick={startWalk}>{st.caught ? `Walk ${fmtShort(1000)} to escape` : 'Walk'}</button>
                  {!hasWalks && !demo && (
                    <button className="link quiet" onClick={() => switchMode('demo', true)}>Or see a sample week</button>
                  )}
                </>
              )}
            </div>
          )}
        </main>

        <aside className="colR" aria-label="Map">
          {alertCard('d')}
          <div className="mapcard">
            <MapView
              trail={trail}
              itDist={st.itDist}
              itPoint={itPoint}
              youPoint={youNow}
              livePoints={livePts ?? null}
              caught={st.caught}
              calm={calm}
              motionOff={motionOff}
              vignette={vignette}
              focus={focus}
              fallback={hasWalks ? null : fallback}
              topInset={alertOn ? 90 : 0}
            />
          </div>
        </aside>
      </div>

      <div className="toast" role="status" aria-live="polite">
        {toast && (
          <>
            <span>{toast.msg}</span>
            {toast.undo && <button onClick={toast.undo}>Undo</button>}
          </>
        )}
      </div>

      {DEBUG && (
        <div className="debug" role="group" aria-label="Debug clock">
          <button onClick={() => advanceClock(3_600_000)}>+1 h</button>
          <button onClick={() => advanceClock(6 * 3_600_000)}>+6 h</button>
          <button onClick={() => advanceClock(24 * 3_600_000)}>+1 day</button>
          <button onClick={() => advanceClock(Math.max(60_000, st.eta + 60_000))}>Catch me</button>
          <button onClick={() => setData((d) => ({ ...d, lastDuskAt: 0 }))}>Re-arm dusk</button>
          <button onClick={() => switchMode('demo', true)}>New sample</button>
        </div>
      )}

      {caughtOpen && !recording && <Caught street={street} when={caughtWhen} calm={calm} onWalk={startWalk} onClose={() => setCaughtOpen(false)} />}
      {glimpse && itPoint && (
        <Glimpse lonLat={itPoint.lonLat} heading={itHeading} street={street} now={now} motionOff={motionOff} onClose={() => setGlimpse(false)} />
      )}
      {tape && (
        <Tape trail={buildTrail(data.walks)} stalls={data.stalls} pace={data.settings.paceMPerDay} origin={data.origin} now={now} calm={calm} motionOff={motionOff} onClose={() => setTape(false)} />
      )}
      {noLocation && (
        <NoLocationSheet
          problem={rec.problem ?? 'denied'}
          canCountSteps={canCountSteps}
          onSteps={startStepsOnly}
          onSample={() => {
            setNoLocation(false);
            rec.clearProblem();
            switchMode('demo', true);
            setPendingSampleWalk(true);
          }}
          onByHand={() => {
            setNoLocation(false);
            rec.clearProblem();
            setAddSteps((n) => n + 1);
            setTab('walks');
          }}
          onClose={() => {
            setNoLocation(false);
            rec.clearProblem();
          }}
        />
      )}
      {saved && (
        <SavedSheet
          gained={fmtShort(saved.gained)}
          lead={fmtShort(saved.lead)}
          shookOff={saved.shookOff}
          calm={calm}
          until={saved.until ? new Date(saved.until).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : null}
          onClose={() => setSaved(null)}
        />
      )}
    </div>
  );
}
