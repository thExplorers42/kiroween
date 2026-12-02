/** Small hand-cut icons for the Paper day look. Ink outlines, flat card fills. All decorative (aria-hidden). */
import type { ReactElement } from "react";

const INK = "#2a2118";

export type IconName =
  | "sun"
  | "pill"
  | "chat"
  | "note"
  | "tick"
  | "knock"
  | "pen"
  | "home"
  | "voice"
  | "alert"
  | "moon"
  | "play"
  | "stop"
  | "mic"
  | "phone";

const PATHS: Record<IconName, ReactElement> = {
  sun: (
    <>
      <g stroke={INK} strokeWidth="1.4" strokeLinecap="round">
        <path d="M13 2v3M13 21v3M2 13h3M21 13h3M5.2 5.2l2 2M18.8 18.8l2 2M5.2 20.8l2-2M18.8 7.2l2-2" />
      </g>
      <circle cx="13" cy="13" r="5.2" fill="#e5b94b" stroke={INK} strokeWidth="1.4" />
    </>
  ),
  pill: (
    <g transform="rotate(-40 13 13)" stroke={INK} strokeWidth="1.4">
      <rect x="2.5" y="8" width="21" height="10" rx="5" fill="#fbf4e4" />
      <path d="M13 8h5.5a5 5 0 0 1 0 10H13z" fill="#c8553d" />
    </g>
  ),
  chat: (
    <>
      <path
        d="M4 5h18a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 22 18h-9l-5 4.5V18H4a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 4 5z"
        fill="#f4d9cb"
        stroke={INK}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M7.5 10h11M7.5 13.5h7" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
    </>
  ),
  note: (
    <>
      <rect x="2.5" y="5.5" width="21" height="15" rx="1.5" fill="#f6e3a6" stroke={INK} strokeWidth="1.4" />
      <path d="M3 6.5l10 8 10-8" fill="none" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
    </>
  ),
  tick: <path d="M5 13.5l5 5 11-12" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />,
  knock: (
    <>
      <rect x="5" y="3" width="16" height="20" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="17" cy="13.5" r="1.7" fill="currentColor" />
    </>
  ),
  pen: <path d="M4 22l1.5-6L17 4.5a2 2 0 0 1 2.8 0l1.7 1.7a2 2 0 0 1 0 2.8L10 20.5z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />,
  home: (
    <>
      <path d="M3 14L13 5l10 9v9H3z" fill="#f6ecd6" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M1.5 14.5L13 4l11.5 10.5" fill="none" stroke="#b24a33" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="10.5" y="15" width="5.5" height="8" fill="#3f7a4f" stroke={INK} strokeWidth="1.4" />
    </>
  ),
  voice: (
    <g stroke={INK} strokeWidth="1.6" strokeLinecap="round">
      <path d="M5 11v4M9 7v12M13 4v18M17 8v10M21 11v4" />
    </g>
  ),
  alert: (
    <>
      <path d="M13 3l10.5 19h-21z" fill="#f4d9cb" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M13 10v6" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <circle cx="13" cy="19" r="1.2" fill={INK} />
    </>
  ),
  moon: <path d="M17.5 3.5a9.5 9.5 0 1 0 5 13.5A8 8 0 0 1 17.5 3.5z" fill="#e6d9bb" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />,
  play: <path d="M8 5l13 8-13 8z" fill="currentColor" />,
  stop: <rect x="6" y="6" width="14" height="14" rx="2" fill="currentColor" />,
  mic: (
    <>
      <rect x="9" y="3" width="8" height="13" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M5.5 12.5a7.5 7.5 0 0 0 15 0M13 20v3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  phone: (
    <path
      d="M6.5 3.5h4l1.6 5-2.4 1.6a12 12 0 0 0 6.2 6.2l1.6-2.4 5 1.6v4a2 2 0 0 1-2 2A17.5 17.5 0 0 1 4.5 5.5a2 2 0 0 1 2-2z"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  ),
};

export function Icon({ name, size = 26, className = "i" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 26 26" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  );
}
