import { useCallback, useEffect, useRef, useState } from 'react';
import { haversine } from '../lib/geo';
import { StepDetector, requestMotion } from '../lib/steps';
import type { Pt, Settings, Walk } from '../lib/types';
import { walkTitle } from '../lib/stats';
import { ROUTES, DEMO_LIVE_ROUTE, traceFor } from '../lib/demo';

export type RecState = 'idle' | 'starting' | 'recording' | 'error';

export interface LiveWalk {
  start: number;
  points: Pt[];
  distance: number;
  steps: number;
  stepSource: Walk['stepSource'];
  accuracy: number | null;
  simulated: boolean;
}

const MAX_ACCURACY_M = 35;
const MIN_MOVE_M = 4;
/** Faster than this between fixes is a GPS jump, not walking. */
const MAX_SPEED_MS = 7;

/**
 * Records a walk. In demo mode it plays back a real Edinburgh route,
 * advancing the demo clock so the follower moves with it.
 */
export function useRecorder(opts: {
  settings: Settings;
  demo: boolean;
  clock: () => number;
  advanceClock: (ms: number) => void;
}) {
  const [state, setState] = useState<RecState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<LiveWalk | null>(null);
  const liveRef = useRef<LiveWalk | null>(null);
  const watchId = useRef<number | null>(null);
  const detector = useRef<StepDetector | null>(null);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);
  const timer = useRef<number | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const motionHandler = useCallback((e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null || a.y == null || a.z == null || !detector.current) return;
    detector.current.push(a.x, a.y, a.z, e.timeStamp);
  }, []);

  const publish = () => {
    const l = liveRef.current;
    if (!l) return;
    const s = optsRef.current.settings;
    const est = Math.round(l.distance / s.strideM);
    const d = detector.current;
    // Trust the sensor only once it has run for a while and agrees roughly with distance.
    const motionOk = d && d.samples > 200 && d.steps > est * 0.5;
    l.steps = l.simulated ? Math.round(est * 1.02) : motionOk ? d!.steps : est;
    l.stepSource = l.simulated ? 'motion' : motionOk ? 'motion' : 'estimate';
    setLive({ ...l, points: l.points });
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

  const requestWake = async () => {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
      if (nav.wakeLock) wake.current = await nav.wakeLock.request('screen');
    } catch {
      /* not fatal */
    }
  };

  const startSimulated = () => {
    const route = ROUTES.find((r) => r.id === DEMO_LIVE_ROUTE)!;
    const start = optsRef.current.clock();
    const { points } = traceFor(route.coords, start, 4242);
    const l: LiveWalk = { start, points: [points[0]], distance: 0, steps: 0, stepSource: 'motion', accuracy: 5, simulated: true };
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
      optsRef.current.advanceClock(TICK * SPEED);
      const now = optsRef.current.clock();
      while (i < points.length && points[i][2] <= now) {
        cur.distance += haversine(cur.points[cur.points.length - 1], points[i]);
        cur.points.push(points[i]);
        i++;
      }
      publish();
      if (i >= points.length && timer.current != null) {
        window.clearInterval(timer.current);
        timer.current = null;
      }
    }, TICK);
  };

  const start = async () => {
    setError(null);
    if (optsRef.current.demo) {
      startSimulated();
      return;
    }
    if (!('geolocation' in navigator)) {
      setError('This browser has no location access. You can still log steps by hand in Walks.');
      setState('error');
      return;
    }
    setState('starting');
    const motion = await requestMotion();
    detector.current = new StepDetector();
    if (motion === 'granted') window.addEventListener('devicemotion', motionHandler);
    await requestWake();
    const l: LiveWalk = { start: Date.now(), points: [], distance: 0, steps: 0, stepSource: 'estimate', accuracy: null, simulated: false };
    liveRef.current = l;
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        const cur = liveRef.current;
        if (!cur) return;
        setState('recording');
        cur.accuracy = pos.coords.accuracy;
        if (pos.coords.accuracy > MAX_ACCURACY_M) {
          publish();
          return;
        }
        const p: Pt = [pos.coords.longitude, pos.coords.latitude, pos.timestamp || Date.now()];
        const last = cur.points[cur.points.length - 1];
        if (last) {
          const d = haversine(last, p);
          const dt = Math.max(1, (p[2] - last[2]) / 1000);
          if (d < MIN_MOVE_M || d / dt > MAX_SPEED_MS) {
            publish();
            return;
          }
          cur.distance += d;
        }
        cur.points.push(p);
        publish();
      },
      (err) => {
        setError(
          err.code === err.PERMISSION_DENIED
            ? 'Location is blocked for this site. Allow it in your browser settings, or log steps by hand in Walks.'
            : 'No GPS fix yet. Step outside or wait a moment.',
        );
        if (err.code === err.PERMISSION_DENIED) {
          cleanup();
          setState('error');
        }
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 },
    );
    // Re-render every second for the clock even without fixes.
    timer.current = window.setInterval(publish, 1000);
  };

  /** Stops recording. Returns the walk to save, or null if it was too short. */
  const stop = (): Walk | null => {
    cleanup();
    publish();
    const l = liveRef.current;
    liveRef.current = null;
    setLive(null);
    setState('idle');
    if (!l || l.distance < 50 || l.points.length < 2) return null;
    const end = l.simulated ? optsRef.current.clock() : Date.now();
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
  };

  return { state, error, live, start, stop, cancel, setError };
}
