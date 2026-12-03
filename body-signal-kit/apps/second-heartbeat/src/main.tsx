import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { openLocalStore, type LocalStore, type StoredSession } from '@bsk/engine';
import type { HeartSummary } from './app';
import { ritual } from './log';
import { About, CameraProblem, History, Home } from './Pages';
import { Result } from './Result';
import { BreatheSession, CameraSession, type CamError } from './Session';
import './styles.css';

/**
 * Hash routes, so the back button and refresh always land somewhere sensible:
 *   #/            home
 *   #/camera      camera session        #/breathe       breathe-along session
 *   #/camera-off/<why>  camera problem  #/result/<id>   one finished session
 *   #/sessions    the moon log          #/about         how it works
 * Hidden test switches: ?demo=1 feeds the camera session a synthetic pulse,
 * ?speed=N runs it N times faster.
 */
type Route =
  | { name: 'home' } | { name: 'camera' } | { name: 'breathe' } | { name: 'sessions' } | { name: 'about' }
  | { name: 'problem'; error: CamError } | { name: 'result'; id: string };

const CAM_ERRORS: CamError[] = ['denied', 'nocamera', 'busy', 'insecure', 'unknown', 'stopped'];

function parse(hash: string): Route {
  const [, a = '', b = ''] = hash.replace(/^#/, '').split('/');
  if (a === 'camera') return { name: 'camera' };
  if (a === 'breathe') return { name: 'breathe' };
  if (a === 'sessions') return { name: 'sessions' };
  if (a === 'about') return { name: 'about' };
  if (a === 'camera-off' && (CAM_ERRORS as string[]).includes(b)) return { name: 'problem', error: b as CamError };
  if (a === 'result' && b) return { name: 'result', id: decodeURIComponent(b) };
  return { name: 'home' };
}

/** Sessions only start from a button: Forward or a pasted link must not open the camera by surprise. */
let intent: string | null = null;
const go = (hash: string) => { if (hash === '#/camera' || hash === '#/breathe') intent = hash; if (location.hash !== hash) location.hash = hash; };
/** Replace the current history entry (finished sessions and errors should not be "back"-able into). */
const swap = (hash: string) => { if (hash === '#/camera' || hash === '#/breathe') intent = hash; history.replaceState(null, '', hash); window.dispatchEvent(new HashChangeEvent('hashchange')); };

const params = new URLSearchParams(location.search);
const DEMO = params.get('demo') === '1';
const SPEED = Math.max(1, Math.min(20, Number(params.get('speed')) || 1));

function App() {
  // A session cannot survive a reload: start again from home, and say why.
  const [notice, setNotice] = useState<string | null>(() => {
    const r = parse(location.hash);
    if (r.name === 'camera' || r.name === 'breathe') {
      history.replaceState(null, '', '#/');
      const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
      return nav?.type === 'reload' ? 'The page reloaded, so that session stopped. Start again whenever you like.' : null;
    }
    return null;
  });
  const [route, setRoute] = useState<Route>(() => parse(location.hash));
  const [store, setStore] = useState<LocalStore | null>(null);
  const [sessions, setSessions] = useState<StoredSession<HeartSummary>[] | null>(null);
  const [now, setNow] = useState(Date.now());
  const [undo, setUndo] = useState<{ text: string; sessions: StoredSession<HeartSummary>[] } | null>(null);
  const [lastProblem, setLastProblem] = useState<{ error: CamError; n: number } | null>(null);
  const undoTimer = useRef(0);

  useEffect(() => {
    const on = () => {
      const r = parse(location.hash);
      if ((r.name === 'camera' || r.name === 'breathe') && intent !== `#/${r.name}`) { history.replaceState(null, '', '#/'); setRoute({ name: 'home' }); return; }
      intent = null;
      setRoute(r);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const reload = async (s: LocalStore | null = store) => {
    if (!s) return;
    const list = await s.listSessions<HeartSummary>('second-heartbeat').catch(() => []);
    setSessions(list);
    setNow(Date.now());
  };
  useEffect(() => {
    void openLocalStore('second-heartbeat').then((s) => { setStore(s); void reload(s); });
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (route.name !== 'home') setNotice(null);
    if (route.name !== 'sessions') setUndo(null);
    // Coming back to the tab the next day: refresh "today" for the week strip.
    setNow(Date.now());
  }, [route.name]);

  const rit = useMemo(() => (sessions ? ritual(sessions, now) : null), [sessions, now]);

  const done = (s: StoredSession<HeartSummary>) => {
    setSessions((list) => [s, ...(list ?? []).filter((x) => x.id !== s.id)]);
    setNow(Date.now());
    swap(`#/result/${encodeURIComponent(s.id)}`);
  };
  const problem = (e: CamError) => {
    setLastProblem((lp) => ({ error: e, n: lp && lp.error === e ? lp.n + 1 : 1 }));
    swap(`#/camera-off/${e}`);
  };

  const remove = async (id: string) => {
    const s = sessions?.find((x) => x.id === id);
    if (!s || !store) return;
    await store.deleteSession(id).catch(() => undefined);
    setSessions((list) => (list ?? []).filter((x) => x.id !== id));
    offerUndo({ text: 'Session deleted', sessions: [s] });
  };
  const offerUndo = (u: { text: string; sessions: StoredSession<HeartSummary>[] }) => {
    setUndo(u);
    clearTimeout(undoTimer.current);
    undoTimer.current = window.setTimeout(() => setUndo(null), 8000);
  };
  const restore = async () => {
    if (!undo || !store) return;
    await Promise.all(undo.sessions.map((s) => store.putSession(s).catch(() => undefined)));
    setUndo(null);
    void reload();
  };
  const clearAll = async () => {
    if (!store || !sessions) return;
    const all = sessions;
    await Promise.all(all.map((s) => store.deleteSession(s.id).catch(() => undefined)));
    setSessions([]);
    offerUndo({ text: `${all.length} ${all.length === 1 ? 'session' : 'sessions'} deleted`, sessions: all });
  };

  switch (route.name) {
    case 'camera':
      return <CameraSession key="camera" store={store} startAt={rit?.otherStartsAt ?? null} demo={DEMO} speed={SPEED}
        onDone={done} onExit={() => swap('#/')} onBreathe={() => swap('#/breathe')} onError={problem} />;
    case 'breathe':
      return <BreatheSession key="breathe" store={store} startAt={rit?.otherStartsAt ?? null} speed={SPEED}
        onDone={done} onExit={() => swap('#/')} />;
    case 'problem':
      return <CameraProblem error={route.error} again={lastProblem?.error === route.error && lastProblem.n > 1} onRetry={() => swap('#/camera')} onBreathe={() => swap('#/breathe')} onHome={() => swap('#/')} />;
    case 'result': {
      const s = sessions?.find((x) => x.id === route.id);
      if (!sessions) return <main class="screen" aria-busy="true" />;
      if (!s) return <Home ritual={rit} notice="That session isn't saved on this device any more." onStart={() => go('#/camera')} onBreathe={() => go('#/breathe')} />;
      return <Result session={s} ritual={rit} onAgain={() => go(s.summary.kind === 'breathe' ? '#/breathe' : '#/camera')}
        onCamera={() => go('#/camera')} onHome={() => go('#/')} onHistory={() => go('#/sessions')} />;
    }
    case 'sessions':
      return <History sessions={sessions} ritual={rit} persistent={store?.persistent ?? true}
        onDelete={(id) => void remove(id)} onUndo={() => void restore()} undo={undo?.text ?? null}
        onClear={() => void clearAll()} onStart={() => go('#/camera')} onBreathe={() => go('#/breathe')} />;
    case 'about':
      return <About />;
    default:
      return <Home ritual={rit} notice={notice} onStart={() => go('#/camera')} onBreathe={() => go('#/breathe')} />;
  }
}

render(<App />, document.getElementById('app')!);
