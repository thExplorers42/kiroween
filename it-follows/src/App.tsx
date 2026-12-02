import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapView, type Focus } from './components/MapView';
import { Today } from './components/Today';
import { Walks } from './components/Walks';
import { SettingsView } from './components/SettingsView';
import { Recording } from './components/Recording';
import { Caught } from './components/Caught';
import { Glimpse } from './components/Glimpse';
import { Tape } from './components/Tape';
import { Intro } from './components/Intro';
import { proximity } from './components/Heartbeat';
import { useRecorder } from './hooks/useRecorder';
import { buildTrail, originAfterImport, pointAt, restStall, shakeOffFor, simulate } from './lib/follower';
import { bearing } from './lib/geo';
import { approachSector } from './lib/approach';
import { echoStrength, vignetteOpacity, vignetteVisible } from './lib/ladder';
import { autoReason as autoReasonFor, effectiveCalm, loadStoredTier, motionOff as motionOffFor, parseTier, readSignals, resolveTier, saveTier, watchSignals, type HauntTier } from './lib/tier';
import { streetAt } from './lib/streets';
import { seedDemo } from './lib/demo';
import { emptyData, load, loadMode, save, saveMode, wipe } from './lib/store';
import { plural, lastDays, restBank, streak as calcStreak, fmtDist } from './lib/stats';
import type { AppData, Mode, Settings, Walk } from './lib/types';

type Tab = 'today' | 'walks' | 'settings';

const DEMO_MAX_AGE = 6 * 3_600_000;

function initial(mode: Mode): AppData {
  const d = load(mode);
  if (mode === 'demo') {
    // A stale demo would show a week that ended days ago. Re-seed it.
    if (!d || Date.now() - d.createdAt > DEMO_MAX_AGE) {
      const s = seedDemo();
      if (d) {
        s.settings = { ...s.settings, calm: d.settings.calm, sound: d.settings.sound, glimpses: d.settings.glimpses };
        s.onboarded = d.onboarded;
      }
      return s;
    }
    return d;
  }
  return d ?? { ...emptyData('real'), onboarded: true };
}

export default function App() {
  const savedMode = useMemo(loadMode, []);
  const [data, setData] = useState<AppData>(() => initial(savedMode ?? 'demo'));
  const [tab, setTab] = useState<Tab>('today');
  const [intro, setIntro] = useState(!savedMode);
  const [focus, setFocus] = useState<Focus>({ kind: 'all', n: 0 });
  const [street, setStreet] = useState<string | null>(null);
  const [glimpse, setGlimpse] = useState(false);
  const [tape, setTape] = useState(false);
  const [caughtOpen, setCaughtOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const [caughtAtStart, setCaughtAtStart] = useState(false);
  const demo = data.mode === 'demo';

  // Haunt tier. The user's choice is state; the automatic tier is derived on every render
  // from device signals and the old calm flag, so it follows them until the user picks.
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
  // Settings as the screens should read them: calm follows the tier. Never stored.
  const viewSettings = useMemo(() => ({ ...data.settings, calm }), [data.settings, calm]);

  // Persist.
  const warnedFull = useRef(false);
  useEffect(() => {
    if (save(data) || warnedFull.current) return;
    warnedFull.current = true;
    flash('This browser is out of space for walks. Download a backup in Settings so nothing is lost.');
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Clock.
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

  // The trail, including a walk in progress.
  const livePts = rec.live?.points;
  const liveLen = livePts?.length ?? 0;
  const trail = useMemo(() => {
    // A walk that starts after now (clock skew, imported from another device) waits until its time.
    const ws: Walk[] = data.walks.filter((w) => w.start <= now);
    if (rec.live && rec.live.points.length > 1) {
      ws.push({
        id: 'live', start: rec.live.start, end: Number.MAX_SAFE_INTEGER, points: rec.live.points,
        distance: rec.live.distance, steps: rec.live.steps, stepSource: rec.live.stepSource,
      });
    }
    return buildTrail(ws);
  }, [data.walks, liveLen, data.walks.some((w) => w.start > now)]); // eslint-disable-line react-hooks/exhaustive-deps

  const st = useMemo(() => simulate(trail, data.stalls, data.settings.paceMPerDay, now, data.origin), [trail, data.stalls, data.settings.paceMPerDay, now, data.origin]);
  const itPoint = useMemo(() => (trail.walks.length && trail.walks[0].end <= now ? pointAt(trail, st.itDist) : null), [trail, st.itDist, now]);
  const lastWalk = trail.walks[trail.walks.length - 1];
  const lastPt = lastWalk?.points[lastWalk.points.length - 1];
  const youPoint: [number, number] | null = lastPt ? [lastPt[0], lastPt[1]] : null;
  // Lamps out: which side of the map It is coming from. Uses the shared clock through st.eta.
  const youNow: [number, number] | null = rec.live?.points.length
    ? [rec.live.points[rec.live.points.length - 1][0], rec.live.points[rec.live.points.length - 1][1]]
    : youPoint;
  const bearingDeg = youNow && itPoint ? bearing(youNow, itPoint.lonLat) : NaN;
  const lampsOut = vignetteVisible({
    tier, etaMs: st.eta, caught: st.caught, onMap: !!itPoint && !itPoint.offMap, hasUserPoint: !!youNow, bearingDeg,
  });
  const vignette = { visible: lampsOut, opacity: vignetteOpacity(st.eta), sector: lampsOut ? approachSector(bearingDeg) : null };
  const itHeading = useMemo(() => {
    if (!itPoint || itPoint.offMap) return 0;
    const ahead = pointAt(trail, st.itDist + 15);
    return ahead ? bearing(itPoint.lonLat, ahead.lonLat) : 0;
  }, [itPoint, trail, st.itDist]);

  // Street under It, rounded so it is looked up every ~50 m, not every tick.
  const itKey = itPoint && !itPoint.offMap ? `${itPoint.lonLat[0].toFixed(3)},${itPoint.lonLat[1].toFixed(3)}` : '';
  useEffect(() => {
    if (!itPoint || itPoint.offMap) {
      setStreet(null);
      return;
    }
    let live = true;
    streetAt(itPoint.lonLat).then((s) => live && setStreet(s)).catch(() => {});
    return () => {
      live = false;
    };
  }, [itKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const week = useMemo(() => lastDays(data.walks, now, 7), [data.walks, now]);
  const restDays = useMemo(() => data.stalls.filter((x) => x.reason === 'rest-day').map((x) => x.at), [data.stalls]);
  const streak = useMemo(() => calcStreak(data.walks, now, data.settings.goalSteps, restDays), [data.walks, now, data.settings.goalSteps, restDays]);
  const bank = useMemo(() => restBank(data.walks, data.stalls, now, data.settings.goalSteps).balance, [data.walks, data.stalls, now, data.settings.goalSteps]);
  const level = proximity(st.eta, st.caught);

  // Open the caught screen when It reaches you (not while you are walking).
  const wasCaught = useRef(false);
  useEffect(() => {
    if (st.caught && !wasCaught.current && !recording && !intro) setCaughtOpen(true);
    if (!st.caught) setCaughtOpen(false);
    wasCaught.current = st.caught;
  }, [st.caught, recording, intro]);

  // Occasional glimpses: when It gets close, at most once every 8 hours of app time.
  useEffect(() => {
    const s = data.settings;
    if (!s.glimpses || calm || st.caught || recording || intro || glimpse || tape || caughtOpen) return;
    if (!itPoint || itPoint.offMap || level < 0.45) return;
    if (now - data.lastGlimpseAt < 8 * 3_600_000) return;
    // Wait until the demo time buttons have been left alone for a few seconds, so the footage never lands under a click.
    let id = 0;
    const tryOpen = () => {
      if (Date.now() - lastSkip.current < 5000) id = window.setTimeout(tryOpen, 1500);
      else openGlimpse();
    };
    id = window.setTimeout(tryOpen, 3000);
    return () => window.clearTimeout(id);
  }, [level > 0.45, calm, intro, recording, st.caught, data.lastGlimpseAt, tape, caughtOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const lastSkip = useRef(0);
  const openGlimpse = () => {
    setGlimpse(true);
    setData((d) => ({ ...d, lastGlimpseAt: clock() }));
  };

  const toastTimer = useRef<number | null>(null);
  const flash = (msg: string, undo?: () => void) => {
    setToast({ msg, undo });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 7000 : 4200);
  };


  const startWalk = async () => {
    setCaughtOpen(false);
    setCaughtAtStart(st.caught);
    setTab('today');
    await rec.start();
  };

  const stopWalk = () => {
    const w = rec.stop();
    if (!w) {
      flash('Too short to keep. Walks under 50 m are not saved.');
      return;
    }
    setData((d) => {
      const stall = shakeOffFor(d.walks, d.stalls, d.settings.paceMPerDay, w, d.origin);
      if (stall) flash(calm ? 'You got ahead again. It pauses for 12 hours.' : 'You lost it. It stands still for 12 hours.');
      else flash(`Saved. ${fmtDist(w.distance)} added to your lead.`);
      return { ...d, walks: [...d.walks, w], stalls: stall ? [...d.stalls, stall] : d.stalls };
    });
    setFocus((f) => ({ kind: 'all', n: f.n + 1 }));
  };

  const spendRest = () => {
    if (bank < 1) return;
    const t = clock();
    const stall = restStall(data.stalls, t);
    setData((d) => ({ ...d, stalls: [...d.stalls, stall] }));
    flash('Rest day spent. It waits for 24 hours.', () => {
      setData((d) => ({ ...d, stalls: d.stalls.filter((x) => x !== stall) }));
      setToast(null);
    });
  };

  const switchMode = (m: Mode) => {
    if (recording) rec.cancel();
    saveMode(m);
    const d = initial(m);
    d.onboarded = true;
    offsetRef.current = d.clockOffset;
    setData(d);
    setNow(Date.now() + d.clockOffset);
    setStreet(null);
    setFocus((f) => ({ kind: 'all', n: f.n + 1 }));
    setTab('today');
  };

  const resetDemo = () => {
    if (recording) rec.cancel();
    const d = seedDemo();
    d.onboarded = true;
    d.settings = { ...d.settings, calm: data.settings.calm, sound: data.settings.sound, glimpses: data.settings.glimpses };
    offsetRef.current = 0;
    setData(d);
    setNow(Date.now());
    setFocus((f) => ({ kind: 'all', n: f.n + 1 }));
  };

  const setSettings = (s: Partial<Settings>) => setData((d) => ({ ...d, settings: { ...d.settings, ...s } }));

  const overlay = intro || tape || glimpse || (caughtOpen && !recording);
  const root = `app tier-${tier} ${st.caught ? 'is-caught' : ''} lvl-${level > 0.66 ? 'near' : level > 0.33 ? 'mid' : 'far'}`;

  return (
    <div className={root}>

      <div className="app-content" inert={overlay || undefined}>
      <main className="panel" id="main" tabIndex={-1}>
        <header className="topbar">
          <span className="wordmark">It Follows</span>
          <time className="lab" dateTime={new Date(now).toISOString()} title={demo ? 'Demo clock' : undefined}>
            {new Date(now).toLocaleDateString(undefined, { weekday: 'short' })}{' '}
            {new Date(now).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
          </time>
        </header>
        <h1 className="sr-only">{tab === 'today' ? 'Today' : tab === 'walks' ? 'Walks' : 'Settings'}</h1>

        <div className="panel-body">
          {recording ? (
            <Recording
              live={rec.live}
              starting={rec.state === 'starting'}
              error={rec.error}
              st={st}
              caughtAtStart={caughtAtStart}
              now={now}
              calm={calm}
              onStop={stopWalk}
              onCancel={rec.cancel}
            />
          ) : tab === 'today' ? (
            <>
              {rec.error && <p className="error" role="alert">{rec.error}</p>}
              <Today
                st={st}
                trail={trail}
                itPoint={itPoint}
                street={street}
                now={now}
                settings={viewSettings}
                tier={tier}
                echo={echoStrength(st.eta)}
                motionOff={motionOff}
                today={week[week.length - 1]}
                streak={streak}
                bank={bank}
                demo={demo}
                onWalk={startWalk}
                onRest={spendRest}
                onGlimpse={openGlimpse}
                onTape={() => setTape(true)}
                onFocus={(k) => setFocus((f) => ({ kind: k, n: f.n + 1 }))}
                onSkip={(ms) => {
                  lastSkip.current = Date.now();
                  advanceClock(ms);
                }}
                onReset={resetDemo}
                onLeaveDemo={() => switchMode('real')}
              />
            </>
          ) : tab === 'walks' ? (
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
              onShow={(i) => {
                setFocus((f) => ({ kind: 'walk', walkIndex: i, n: f.n + 1 }));
                setTab('today');
              }}
              onDelete={(id) => setData((d) => ({ ...d, walks: d.walks.filter((w) => w.id !== id) }))}
              onAddSteps={(steps, at) => {
                const w: Walk = { id: `m-${at.toString(36)}`, name: 'Steps logged by hand', start: at, end: at, points: [], distance: steps * data.settings.strideM, steps, stepSource: 'manual' };
                setData((d) => ({ ...d, walks: [...d.walks, w] }));
                flash(`${plural(steps, 'step')} added.`);
              }}
              onImportWalks={(walks) => {
                const at = clock();
                setData((d) => {
                  const origin = originAfterImport({
                    walksBefore: d.walks, imported: walks, stalls: d.stalls,
                    pace: d.settings.paceMPerDay, now: at, originBefore: d.origin,
                  });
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
              onMode={switchMode}
              onImport={(d) => {
                const m = data.mode;
                setData({ ...emptyData(m), ...d, mode: m, onboarded: true });
              }}
              onWipe={() => {
                wipe(data.mode);
                if (data.mode === 'demo') resetDemo();
                else setData({ ...emptyData('real'), onboarded: true, settings: data.settings });
              }}
              onIntro={() => setIntro(true)}
            />
          )}
        </div>

        {!recording && (
          <nav className="tabs" aria-label="Sections">
            {(['today', 'walks', 'settings'] as Tab[]).map((t) => (
              <button key={t} className={`tab ${tab === t ? 'on' : ''}`} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>
                <span>{t === 'today' ? 'Today' : t === 'walks' ? 'Walks' : 'Settings'}</span>
              </button>
            ))}
          </nav>
        )}
      </main>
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
      />

      </div>

      <div className="toast" role="status" aria-live="polite">
        {toast && (
          <>
            <span>{toast.msg}</span>
            {toast.undo && <button onClick={toast.undo}>Undo</button>}
          </>
        )}
      </div>

      {caughtOpen && !recording && (
        <Caught street={street} calm={calm} onWalk={startWalk} onClose={() => setCaughtOpen(false)} />
      )}
      {glimpse && itPoint && (
        <Glimpse lonLat={itPoint.lonLat} heading={itHeading} street={street} now={now} motionOff={motionOff} onClose={() => setGlimpse(false)} />
      )}
      {tape && (
        <Tape trail={buildTrail(data.walks)} stalls={data.stalls} pace={data.settings.paceMPerDay} origin={data.origin} now={now} calm={calm} motionOff={motionOff} onClose={() => setTape(false)} />
      )}
      {intro && (
        <Intro
          onDemo={() => {
            setIntro(false);
            window.setTimeout(() => document.getElementById('main')?.focus({ preventScroll: true }), 0);
            if (data.mode !== 'demo') switchMode('demo');
            else {
              saveMode('demo');
              setData((d) => ({ ...d, onboarded: true }));
            }
          }}
          onReal={() => {
            setIntro(false);
            window.setTimeout(() => document.getElementById('main')?.focus({ preventScroll: true }), 0);
            switchMode('real');
          }}
          onClose={savedMode ? () => setIntro(false) : undefined}
        />
      )}
    </div>
  );
}
