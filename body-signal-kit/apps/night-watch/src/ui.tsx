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
  | { name: 'about' };

export function parseRoute(path: string): Route {
  const p = path.replace(/\/+$/, '') || '/';
  let m: RegExpMatchArray | null;
  if (p === '/setup') return { name: 'setup' };
  if (p === '/recording') return { name: 'recording' };
  if (p === '/nights') return { name: 'nights' };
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
  // A crescent over a sound wave: the night, listened to.
  return (
    <svg class="mark__icon" width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <rect width="26" height="26" rx="8" fill="var(--snore)" />
      <path d="M15.5 5.5a5.5 5.5 0 1 0 5 7.6 4.4 4.4 0 0 1-5-7.6z" fill="var(--bg)" />
      <path d="M4 19h3l1.5-3 2 5 2-6 1.5 4H22" fill="none" stroke="var(--bg)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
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

/** The top bar every screen shares: back or brand on the left, actions on the right. */
export function TopBar({ back: backTo, backLabel, title, right }: { back?: Route; backLabel?: string; title?: ComponentChildren; right?: ComponentChildren }) {
  return (
    <header class="top">
      <div class="top__l">{backTo ? <BackButton to={backTo}>{backLabel ?? 'Back'}</BackButton> : <Brand />}</div>
      <div class="top__t">{title}</div>
      <div class="top__r">{right}</div>
    </header>
  );
}

export type IconName = 'plug' | 'mic' | 'phone' | 'tab' | 'lock' | 'check' | 'print' | 'trash' | 'arrow' | 'moon' | 'sun' | 'wave' | 'doc' | 'bolt' | 'alert';
export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const p = { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;
  return (
    <svg class="icon" width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      {name === 'plug' && <path {...p} d="M8 3v4M14 3v4M6 7h10v3a5 5 0 0 1-10 0zM11 15v4" />}
      {name === 'mic' && <><rect {...p} x="8" y="2.5" width="6" height="11" rx="3" /><path {...p} d="M4.5 10.5a6.5 6.5 0 0 0 13 0M11 17v3" /></>}
      {name === 'phone' && <><rect {...p} x="6" y="2.5" width="10" height="17" rx="2" /><path {...p} d="M10 16.5h2" /></>}
      {name === 'tab' && <><rect {...p} x="2.5" y="4.5" width="17" height="13" rx="2" /><path {...p} d="M2.5 8.5h17M6 6.5h.01" /></>}
      {name === 'lock' && <><rect {...p} x="4.5" y="9.5" width="13" height="9" rx="2" /><path {...p} d="M7.5 9.5V7a3.5 3.5 0 0 1 7 0v2.5" /></>}
      {name === 'check' && <path {...p} d="m5 11.5 4 4 8-9" />}
      {name === 'print' && <path {...p} d="M6 8V3h10v5M6 16H4V9h14v7h-2M6 13h10v6H6z" />}
      {name === 'trash' && <path {...p} d="M4 6h14M9 6V4h4v2M6 6l1 13h8l1-13" />}
      {name === 'arrow' && <path {...p} d="M5 11h12M12 6l5 5-5 5" />}
      {name === 'moon' && <path {...p} d="M17.5 13.5A7 7 0 0 1 8.5 4.5a7 7 0 1 0 9 9z" />}
      {name === 'sun' && <><circle {...p} cx="11" cy="11" r="3.5" /><path {...p} d="M11 2.5v2M11 17.5v2M2.5 11h2M17.5 11h2M5 5l1.4 1.4M15.6 15.6 17 17M5 17l1.4-1.4M15.6 6.4 17 5" /></>}
      {name === 'wave' && <path {...p} d="M2.5 11h2l1.5-4 2.5 9 2.5-12 2.5 12 2-6 1 1h3" />}
      {name === 'doc' && <><path {...p} d="M6 2.5h7l4 4v13H6z" /><path {...p} d="M13 2.5v4h4M9 11h5M9 14.5h5" /></>}
      {name === 'bolt' && <path {...p} d="M12 2.5 5 12.5h5.5l-1 7 7-10H11z" />}
      {name === 'alert' && <><circle {...p} cx="11" cy="11" r="8.5" /><path {...p} d="M11 6.5v5.5M11 15h.01" /></>}
    </svg>
  );
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
