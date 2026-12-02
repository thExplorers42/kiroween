import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { openLocalStore, type LocalStore } from '@bsk/engine';
import '@fontsource/vt323/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/geist/latin-400.css';
import '@fontsource/geist/latin-500.css';
import '@fontsource/geist/latin-600.css';
import './styles.css';
import { Home, History } from './screens/home';
import { Setup } from './screens/setup';
import { Watch } from './screens/watch';
import { TapeReview } from './screens/review';
import { Printout } from './screens/printout';
import { About, ScreeningView } from './screens/info';
import type { Screen } from './ui';

const TITLES: Record<Screen['name'], string> = {
  home: 'Night Watch', history: 'Tapes · Night Watch', setup: 'Before you sleep · Night Watch', watch: 'Recording · Night Watch',
  tape: 'Tape · Night Watch', printout: 'Sleep-lab summary · Night Watch', screening: 'Screening · Night Watch', about: 'About · Night Watch',
};

function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [store, setStore] = useState<LocalStore | null>(null);
  useEffect(() => { void openLocalStore('night-watch').then(setStore); }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = screen.name === 'watch' && screen.mode === 'demo' ? 'Sample night · Night Watch' : TITLES[screen.name];
    // Move focus to the new screen's heading so screen readers hear the change.
    const h = document.querySelector<HTMLElement>('main h1');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }, [screen]);
  const go = setScreen;

  switch (screen.name) {
    case 'home': return <Home store={store} go={go} />;
    case 'history': return <History store={store} go={go} />;
    case 'setup': return <Setup go={go} />;
    case 'watch': return <Watch key={screen.mode} mode={screen.mode} store={store} go={go} />;
    case 'tape': return <TapeReview key={screen.tape.id} tape={screen.tape} store={store} go={go} />;
    case 'printout': return <Printout tape={screen.tape} flip={screen.flip} go={go} />;
    case 'screening': return <ScreeningView onBack={() => go(screen.back)} />;
    case 'about': return <About store={store} go={go} />;
  }
}

render(<App />, document.getElementById('app')!);
