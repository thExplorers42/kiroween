import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

// ------------------------------------------------------------------ routing (History API)
export type Route =
  | { name: 'home' }
  | { name: 'setup' }
  | { name: 'recording' }
  | { name: 'night'; id: string }
  | { name: 'summary'; id: string }
  | { name: 'nights' }
  | { name: 'stopbang' }
  | { name: 'about' };

export function parseRoute(path: string): Route {
  const p = path.replace(/\/+$/, '') || '/';
  let m: RegExpMatchArray | null;
  if (p === '/setup') return { name: 'setup' };
  if (p === '/recording') return { name: 'recording' };
  if (p === '/nights') return { name: 'nights' };
  if (p === '/stop-bang') return { name: 'stopbang' };
  if (p === '/about') return { name: 'about' };
  if (p === '/sample') return { name: 'night', id: 'sample' };
  if (p === '/sample/summary') return { name: 'summary', id: 'sample' };
  if ((m = p.match(/^\/night\/([\w-]+)$/))) return { name: 'night', id: m[1] };
  if ((m = p.match(/^\/night\/([\w-]+)\/summary$/))) return { name: 'summary', id: m[1] };
  return { name: 'home' };
}

export function pathOf(r: Route): string {
  switch (r.name) {
    case 'home': return '/';
    case 'setup': return '/setup';
    case 'recording': return '/recording';
    case 'nights': return '/nights';
    case 'stopbang': return '/stop-bang';
    case 'about': return '/about';
    case 'night': return r.id === 'sample' ? '/sample' : `/night/${r.id}`;
    case 'summary': return r.id === 'sample' ? '/sample/summary' : `/night/${r.id}/summary`;
  }
}

const routeListeners = new Set<() => void>();
export function navigate(r: Route, opts: { replace?: boolean; root?: boolean } = {}): void {
  const path = pathOf(r);
  const idx = opts.root ? 0 : (history.state as { idx?: number } | null)?.idx ?? 0;
  if (path !== location.pathname) {
    if (opts.replace) history.replaceState({ idx }, '', path);
    else if (opts.root) history.pushState({ idx: 0 }, '', path); else history.pushState({ idx: idx + 1 }, '', path);
  }
  routeListeners.forEach((f) => f());
}
/** Go back inside the app when we came from an app page, else to a sensible parent. */
export function back(fallback: Route): void {
  const idx = (history.state as { idx?: number } | null)?.idx ?? 0;
  if (idx > 0) history.back(); else navigate(fallback, { replace: true });
}
export function useRoute(): Route {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    routeListeners.add(f); addEventListener('popstate', f);
    return () => { routeListeners.delete(f); removeEventListener('popstate', f); };
  }, []);
  return parseRoute(location.pathname);
}

/** A real link that routes inside the app (keeps middle-click and copy link working). */
export function Link({ to, class: cls, children, label }: { to: Route; class?: string; children: ComponentChildren; label?: string }) {
  return (
    <a class={cls} href={pathOf(to)} aria-label={label} onClick={(e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault(); navigate(to);
    }}>{children}</a>
  );
}

// ------------------------------------------------------------------ hooks
export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useClock(every = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), every); return () => clearInterval(id); }, [every]);
  return now;
}

/** Content width of an element, kept up to date. */
export function useWidth<T extends HTMLElement>(): [preact.RefObject<T>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(Math.floor(el.clientWidth));
    const ro = new ResizeObserver(() => setW(Math.floor(el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export function useMedia(q: string): boolean {
  const [m, setM] = useState(() => typeof matchMedia === 'function' && matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q); const f = () => setM(mq.matches);
    mq.addEventListener('change', f); return () => mq.removeEventListener('change', f);
  }, [q]);
  return m;
}

/** Announces short status changes once (one polite live region for the whole app). */
let announceEl: HTMLElement | null = null;
export function announce(text: string): void {
  announceEl ??= document.getElementById('announce');
  if (!announceEl) return;
  announceEl.textContent = '';
  setTimeout(() => { if (announceEl) announceEl.textContent = text; }, 60);
}

// ------------------------------------------------------------------ small pieces
export function Mark() {
  // A cassette: the night is a tape.
  return (
    <svg class="mark__icon" width="22" height="22" viewBox="0 0 20 20" aria-hidden="true">
      <rect x="1.5" y="4.5" width="17" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6" />
      <circle cx="6.5" cy="10" r="2" fill="none" stroke="currentColor" stroke-width="1.6" />
      <circle cx="13.5" cy="10" r="2" fill="none" stroke="currentColor" stroke-width="1.6" />
    </svg>
  );
}

export function Brand() {
  return <Link to={{ name: 'home' }} class="mark" label="Night Watch, home"><Mark />Night Watch</Link>;
}

export function BackButton({ to, children = 'Back' }: { to: Route; children?: ComponentChildren }) {
  return (
    <button type="button" class="back" onClick={() => back(to)}>
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M11 3 5 9l6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
      <span>{children}</span>
    </button>
  );
}

export function PlayIcon({ playing, size = 14 }: { playing: boolean; size?: number }) {
  return playing
    ? <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true"><rect x="3" y="2" width="3" height="10" rx="0.5" fill="currentColor" /><rect x="8" y="2" width="3" height="10" rx="0.5" fill="currentColor" /></svg>
    : <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true"><path d="M4 2v10l8-5z" fill="currentColor" /></svg>;
}

export function RecDot() { return <span class="recdot" aria-hidden="true" />; }

export function Icon({ name }: { name: 'plug' | 'mic' | 'phone' | 'tab' | 'lock' | 'check' | 'print' | 'trash' | 'arrow' }) {
  const p = { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;
  return (
    <svg class="icon" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      {name === 'plug' && <path {...p} d="M8 3v4M14 3v4M6 7h10v3a5 5 0 0 1-10 0zM11 15v4" />}
      {name === 'mic' && <><rect {...p} x="8" y="2.5" width="6" height="11" rx="3" /><path {...p} d="M4.5 10.5a6.5 6.5 0 0 0 13 0M11 17v3" /></>}
      {name === 'phone' && <><rect {...p} x="6" y="2.5" width="10" height="17" rx="2" /><path {...p} d="M10 16.5h2" /></>}
      {name === 'tab' && <><rect {...p} x="2.5" y="4.5" width="17" height="13" rx="2" /><path {...p} d="M2.5 8.5h17M6 6.5h.01" /></>}
      {name === 'lock' && <><rect {...p} x="4.5" y="9.5" width="13" height="9" rx="2" /><path {...p} d="M7.5 9.5V7a3.5 3.5 0 0 1 7 0v2.5" /></>}
      {name === 'check' && <path {...p} d="m5 11.5 4 4 8-9" />}
      {name === 'print' && <path {...p} d="M6 8V3h10v5M6 16H4V9h14v7h-2M6 13h10v6H6z" />}
      {name === 'trash' && <path {...p} d="M4 6h14M9 6V4h4v2M6 6l1 13h8l1-13" />}
      {name === 'arrow' && <path {...p} d="M5 11h12M12 6l5 5-5 5" />}
    </svg>
  );
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
