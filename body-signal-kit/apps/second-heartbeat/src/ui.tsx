import type { ComponentChildren } from 'preact';
import ghostUrl from './assets/ghost.webp';

export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function Brand() {
  return (
    <a class="brand" href="#/" aria-label="Second Heartbeat, home">
      <span class="brand__dots" aria-hidden="true" />Second Heartbeat
    </a>
  );
}

const svg = (d: ComponentChildren) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{d}</svg>
);
export const IconCamera = () => svg(<><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>);
export const IconClose = () => svg(<path d="M6 6l12 12M18 6L6 18" />);
export const IconSoundOn = () => svg(<><path d="M4 10v4h4l5 4V6L8 10z" /><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" /></>);
export const IconSoundOff = () => svg(<><path d="M4 10v4h4l5 4V6L8 10z" /><path d="M17 10l4 4M21 10l-4 4" /></>);
export const IconBack = () => svg(<path d="M15 5l-7 7 7 7" />);
export const IconTrash = () => svg(<><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></>);
export const IconWind = () => svg(<><path d="M3 9h11a3 3 0 10-3-3" /><path d="M3 15h15a3 3 0 11-3 3" /></>);
export const IconPause = () => svg(<path d="M9 6v12M15 6v12" />);

/** The felt ghost, as a small round companion. */
export function Ghost({ size = 56, label }: { size?: number; label?: string }) {
  return <img class="ghost" src={ghostUrl} width={size} height={size} alt={label ?? ''} aria-hidden={label ? undefined : 'true'} />;
}

/** The ghost with a speech bubble beside it. */
export function Says({ children, size = 56, class: cls = '' }: { children: ComponentChildren; size?: number; class?: string }) {
  return (
    <div class={`says ${cls}`}>
      <Ghost size={size} />
      <p class="says__bubble" aria-live="polite">{children}</p>
    </div>
  );
}

export function clock(s: number): string {
  const v = Math.max(0, Math.ceil(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
}

export function time(ts: number): string {
  return new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** "45 s", "1 min", "2 min"; null for nothing. */
export function length(s: number): string | null {
  if (!s) return null;
  return s < 60 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`;
}

export function when(ts: number): string {
  return new Date(ts).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** "Tonight" in the evening, "Today" otherwise. */
export const tonight = (ts = Date.now()) => { const h = new Date(ts).getHours(); return h >= 17 || h < 5 ? 'Tonight' : 'Today'; };
