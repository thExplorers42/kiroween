import { useCallback, useEffect, useRef, useState } from 'react';
import { haversine } from '../lib/geo';
import { StepDetector, requestMotion } from '../lib/steps';
import type { Pt, Settings, Walk } from '../lib/types';
import { walkTitle } from '../lib/stats';
import { ROUTES, DEMO_LIVE_ROUTE, traceFor } from '../lib/demo';
import { saveLive, type SavedLive } from '../lib/store';

export type RecState = 'idle' | 'starting' | 'recording' | 'error';
/** Why recording could not start or stopped. */
export type RecProblem = 'denied' | 'unsupported' | 'nofix' | 'nosensor' | null;

export interface LiveWalk {
  start: number;
  points: Pt[];
  distance: number;
  steps: number;
  stepSource: Walk['stepSource'];
  accuracy: number | null;
  simulated: boolean;
  /** Counting steps with the motion sensor only (location is off). */
  stepsOnly: boolean;
  /** Steps counted before a reload, when a steps-only walk resumes. */
  stepsBase?: number;
}

const MAX_ACCURACY_M = 35;
const MIN_MOVE_M = 4;
/** Faster than this between fixes is a GPS jump, not walking. */
const MAX_SPEED_MS = 7;

/**
 * Records a walk: GPS (with motion-sensor steps when they agree), steps only
 * when location is off, or, in the sample week, a real Edinburgh route played
 * back fast while the sample clock runs with it.
 */
export function useRecorder(opts: {
  settings: Settings;
  demo: boolean;
  clock: () => number;
  advanceClock: (ms: number) => void;
}) {
  const [state, setState] = useState<RecState>('idle');
  const [problem, setProblem] = useState<RecProblem>(null);
  const [live, setLive] = useState<LiveWalk | null>(null);
  const liveRef = useRef<LiveWalk | null>(null);
  const watchId = useRef<number | null>(null);
  const detector = useRef<StepDetector | null>(null);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);
  const jumps = useRef(0);
  const timer = useRef<number | null>(null);
  const lastSaved = useRef(0);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const motionHandler = useCallback((e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null || a.y == null || a.z == null || !detector.current) return;
    detector.current.push(a.x, a.y, a.z, e.timeStamp);
  }, []);

  const persist = (force = false) => {
    const l = liveRef.current;
    if (!l || l.simulated) return;
    const now = Date.now();
    if (!force && now - lastSaved.current < 4000) return;
    lastSaved.current = now;
    const s: SavedLive = { start: l.start, points: l.points, distance: l.distance, steps: l.steps, stepsOnly: l.stepsOnly, savedAt: now };
    saveLive(s);
  };

  const publish = () => {
    const l = liveRef.current;
    if (!l) return;
    const s = optsRef.current.settings;
    const d = detector.current;
    if (l.stepsOnly) {
      // Steps are the measurement; distance follows from stride.
      l.steps = (d?.steps ?? 0) + (l.stepsBase ?? 0);
      l.distance = l.steps * s.strideM;
      l.stepSource = 'motion';
    } else {
      const est = Math.round(l.distance / s.strideM);
      // Trust the sensor only once it has run for a while and agrees roughly with distance.
      const motionOk = !!d && d.samples > 200 && d.steps > est * 0.5 && d.steps < est * 1.6;
      l.steps = l.simulated ? Math.round(est * 1.02) : motionOk ? d!.steps : est;
      l.stepSource = motionOk && !l.simulated ? 'motion' : 'estimate';
    }
    setLive({ ...l, points: l.points });
    persist();
  };

  const cleanup = () => {
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    if (timer.current != null) window.clearInterval(timer.current);
    timer.current = null;
    window.removeEventListener('devicemotion', motionHandler);
    wake.current?.release().catch(() => {});
    wake.current = null;
  };

  useEffect(() => cleanup, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Browsers drop the wake lock when the tab is hidden; take it again on return.
  useEffect(() => {
    const vis = () => {
      if (document.visibilityState === 'visible' && liveRef.current && !liveRef.current.simulated && !wake.current) requestWake();
    };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const requestWake = async () => {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
      if (nav.wakeLock) wake.current = await nav.wakeLock.request('screen');
    } catch {
      /* not fatal */
    }
  };

  const fail = (p: RecProblem) => {
    cleanup();
    liveRef.current = null;
    setLive(null);
    saveLive(null);
    setProblem(p);
    setState('error');
  };

  const startSimulated = () => {
    const route = ROUTES.find((r) => r.id === DEMO_LIVE_ROUTE)!;
    const start = optsRef.current.clock();
    const { points } = traceFor(route.coords, start, 4242);
    const l: LiveWalk = { start, points: [points[0]], distance: 0, steps: 0, stepSource: 'estimate', accuracy: 5, simulated: true, stepsOnly: false };
    liveRef.current = l;
    setState('recording');
    publish();
    // Play the walk at 90x: about 35 s for 52 minutes of walking.
    const SPEED = 90;
    const TICK = 100;
    let i = 1;
    timer.current = window.setInterval(() => {
      const cur = liveRef.current;
      if (!cur) return;
      if (i < points.length) optsRef.current.advanceClock(TICK * SPEED);
      const now = optsRef.current.clock();
      while (i < points.length && points[i][2] <= now) {
        cur.distance += haversine(cur.points[cur.points.length - 1], points[i]);
        cur.points.push(points[i]);
        i++;
      }
      publish();
    }, TICK);
  };

  const onFix = (pos: GeolocationPosition) => {
    const cur = liveRef.current;
    if (!cur) return;
    setState('recording');
    setProblem(null);
    cur.accuracy = pos.coords.accuracy;
    if (pos.coords.accuracy > MAX_ACCURACY_M) {
      publish();
      return;
    }
    const p: Pt = [pos.coords.longitude, pos.coords.latitude, optsRef.current.clock()];
    const last = cur.points[cur.points.length - 1];
    if (last) {
      const d = haversine(last, p);
      const dt = Math.max(1, (p[2] - last[2]) / 1000);
      if (d < MIN_MOVE_M) {
        publish();
        return;
      }
      if (d / dt > MAX_SPEED_MS) {
        // One jump is GPS noise. Several in a row mean the last good fix was the bad one:
        // start again from here, without counting the jump.
        jumps.current += 1;
        if (jumps.current >= 3) {
          jumps.current = 0;
          if (cur.points.length === 1) cur.points[0] = p;
          else cur.points.push(p);
        }
        publish();
        return;
      }
      jumps.current = 0;
      cur.distance += d;
    }
    cur.points.push(p);
    publish();
  };

  const watch = () => {
    watchId.current = navigator.geolocation.watchPosition(
      onFix,
      (err) => {
        if (err.code === err.PERMISSION_DENIED) fail('denied');
        else setProblem('nofix');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 },
    );
    // Re-render every second for the clock even without fixes.
    timer.current = window.setInterval(publish, 1000);
  };

  const startGps = async (resumeFrom?: SavedLive) => {
    setProblem(null);
    if (!('geolocation' in navigator)) {
      fail('unsupported');
      return;
    }
    setState('starting');
    // Ask for motion first: on iOS it must come straight from the tap.
    const motion = resumeFrom ? 'denied' : await requestMotion();
    detector.current = new StepDetector();
    if (motion === 'granted') window.addEventListener('devicemotion', motionHandler);
    await requestWake();
    liveRef.current = resumeFrom
      ? { start: resumeFrom.start, points: resumeFrom.points, distance: resumeFrom.distance, steps: resumeFrom.steps, stepSource: 'estimate', accuracy: null, simulated: false, stepsOnly: false }
      : { start: optsRef.current.clock(), points: [], distance: 0, steps: 0, stepSource: 'estimate', accuracy: null, simulated: false, stepsOnly: false };
    if (resumeFrom && resumeFrom.points.length) setState('recording');
    watch();
  };

  /** Location is off: count steps with the motion sensor. Distance comes from stride. */
  const startStepsOnly = async (resumeFrom?: SavedLive) => {
    setProblem(null);
    setState('starting');
    const motion = await requestMotion();
    if (motion !== 'granted') {
      fail('nosensor');
      return;
    }
    detector.current = new StepDetector();
    window.addEventListener('devicemotion', motionHandler);
    await requestWake();
    const l: LiveWalk = {
      start: resumeFrom?.start ?? optsRef.current.clock(), points: [], distance: 0, steps: 0, stepSource: 'motion',
      accuracy: null, simulated: false, stepsOnly: true,
    };
    l.stepsBase = resumeFrom?.steps ?? 0;
    liveRef.current = l;
    setState('recording');
    publish();
    timer.current = window.setInterval(publish, 1000);
    // Laptops expose the motion API but never send readings.
    window.setTimeout(() => {
      if (liveRef.current === l && (detector.current?.samples ?? 0) === 0) fail('nosensor');
    }, 3500);
  };

  const start = async () => {
    setProblem(null);
    if (optsRef.current.demo) {
      startSimulated();
      return;
    }
    await startGps();
  };

  const resume = async (saved: SavedLive) => {
    if (saved.stepsOnly) await startStepsOnly(saved);
    else await startGps(saved);
  };

  /** Stops recording. Returns the walk to save, or null if it was too short. */
  const stop = (): Walk | null => {
    cleanup();
    publish();
    const l = liveRef.current;
    liveRef.current = null;
    setLive(null);
    setState('idle');
    saveLive(null);
    if (!l) return null;
    if (l.stepsOnly) {
      if (l.steps < 60) return null;
      const end = optsRef.current.clock();
      return { id: `s-${l.start.toString(36)}`, name: walkTitle(l.start), start: l.start, end, points: [], distance: l.distance, steps: l.steps, stepSource: 'motion' };
    }
    if (l.distance < 50 || l.points.length < 2) return null;
    const end = optsRef.current.clock();
    return {
      id: `w-${l.start.toString(36)}`,
      name: l.simulated ? 'Blackford Hill' : walkTitle(l.start),
      start: l.start,
      end: Math.max(end, l.points[l.points.length - 1][2]),
      points: l.points,
      distance: l.distance,
      steps: l.steps,
      stepSource: l.stepSource,
    };
  };

  const cancel = () => {
    cleanup();
    liveRef.current = null;
    setLive(null);
    setState('idle');
    saveLive(null);
  };

  const clearProblem = () => {
    setProblem(null);
    if (state === 'error') setState('idle');
  };

  return { state, problem, live, start, startStepsOnly, resume, stop, cancel, clearProblem };
}
