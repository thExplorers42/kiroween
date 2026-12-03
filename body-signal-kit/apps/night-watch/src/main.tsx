import { render } from 'preact';
import { useEffect } from 'preact/hooks';
import './fonts.css';
import './styles.css';
import { openStore } from './night/nights';
import { activeRecording } from './night/session';
import { counter } from './tape';
import { Home } from './screens/home';
import { Setup } from './screens/setup';
import { RecordingScreen } from './screens/recording';
import { NightScreen } from './screens/night';
import { SummaryScreen } from './screens/summary';
import { NightsScreen } from './screens/nights';
import { AboutScreen } from './screens/about';
import { Link, useClock, useRoute, type Route } from './ui';

const TITLES: Record<Route['name'], string> = {
  home: 'Night Watch', setup: 'Before you sleep · Night Watch', recording: 'Recording · Night Watch',
  night: 'Your night · Night Watch', summary: 'Doctor summary · Night Watch', nights: 'Your nights · Night Watch', about: 'About · Night Watch',
};

void openStore();

function App() {
  const route = useRoute();
  const key = JSON.stringify(route);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = route.name === 'night' && route.id === 'sample' ? 'A recorded night · Night Watch' : TITLES[route.name];
    // Move focus to the new screen's heading so screen readers hear the change (not on first load).
    if (history.state?.idx > 0) {
      const h = document.querySelector<HTMLElement>('main h1');
      if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    }
  }, [key]);

  return (
    <>
      {route.name !== 'recording' && route.name !== 'home' && <RecordingPill />}
      {screen(route)}
    </>
  );
}

function screen(r: Route) {
  switch (r.name) {
    case 'home': return <Home />;
    case 'setup': return <Setup />;
    case 'recording': return <RecordingScreen />;
    case 'night': return <NightScreen key={r.id} id={r.id} />;
    case 'summary': return <SummaryScreen key={r.id} id={r.id} />;
    case 'nights': return <NightsScreen />;
    case 'about': return <AboutScreen />;
  }
}

/** While a night is recording, every other screen shows the way back to it. */
function RecordingPill() {
  useClock(1000);
  const rec = activeRecording();
  if (!rec) return null;
  return (
    <Link to={{ name: 'recording' }} class="pill no-print" label="Recording in progress. Return to it.">
      <span class="recdot" aria-hidden="true" />Recording <span class="mono">{counter(rec.snap.nightT)}</span>
    </Link>
  );
}

render(<App />, document.getElementById('app')!);
