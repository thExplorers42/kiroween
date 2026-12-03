"use client";

import { Sheet } from "@/components/ui/Sheet";
import type { Dict } from "@/lib/i18n";
import { SPIRITS } from "@/lib/spirits";
import type { DoseSlot, FamilyMessage, Lang, Person, Place } from "@/lib/types";

/* ---------------------------------------------------------------- medicines */

export function MedSheet({
  open,
  d,
  slots,
  due,
  takenAt,
  busy,
  onTook,
  onLater,
  onClose,
}: {
  open: boolean;
  d: Dict;
  slots: DoseSlot[];
  /** Doses to ask about now (due or missed, not held back by "Later"). Empty: just the list. */
  due: DoseSlot[];
  takenAt: (iso: string) => string;
  busy: boolean;
  onTook: () => void;
  onLater: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} label={due.length ? d.medTime : d.myMedicines} className="med-sheet">
      {due.length ? (
        <div className="med-ask">
          <p className="eyebrow">{d.medTime}</p>
          {dedupe(due).map((s) => (
            <div key={`${s.medId}:${s.slot}`} className="med-name">
              <h2>{s.medName}</h2>
              {s.doseLabel ? <p>{s.doseLabel}</p> : null}
            </div>
          ))}
          <p className="med-q">{d.didYouTake}</p>
          <button type="button" className="btn btn-safe btn-lg btn-block" onClick={onTook} disabled={busy} data-autofocus>
            <CheckIcon /> {d.yesTook}
          </button>
          <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={onLater} disabled={busy}>
            {d.later}
          </button>
          <p className="hint center">{d.laterHint}</p>
        </div>
      ) : (
        <div className="med-list">
          <h2 className="sheet-title">{d.myMedicines}</h2>
          <p className="eyebrow">{d.today}</p>
          {slots.length === 0 ? <p className="sheet-lead">{d.noMeds}</p> : null}
          <ul>
            {slots.map((s) => (
              <li key={`${s.medId}:${s.slot}`} className={`med-row is-${s.state}`}>
                <span className="med-time">{s.slot}</span>
                <span className="med-what">
                  <b>{s.medName}</b>
                  {s.doseLabel ? <span>{s.doseLabel}</span> : null}
                </span>
                <span className={`chip ${s.state === "taken" ? "chip-safe" : s.state === "upcoming" ? "" : "chip-watch"}`}>
                  {s.state === "taken" ? `${d.taken} ${s.takenAt ? takenAt(s.takenAt) : ""}` : s.state === "upcoming" ? d.notYet : d.takeNow}
                </span>
              </li>
            ))}
          </ul>
          {slots.length > 0 && slots.every((s) => s.state === "taken") ? <p className="all-done">{d.allDone}</p> : null}
          <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={onClose}>
            {d.close}
          </button>
        </div>
      )}
    </Sheet>
  );
}

function dedupe(slots: DoseSlot[]): DoseSlot[] {
  const seen = new Set<number>();
  return slots.filter((s) => (seen.has(s.medId) ? false : (seen.add(s.medId), true)));
}

/* ---------------------------------------------------------------- confirm before opening anything */

export type Pending =
  | { kind: "call"; person: Person }
  | { kind: "music"; query: string }
  | { kind: "directions"; place: Place };

export function hrefFor(p: Pending): string {
  if (p.kind === "call") return `tel:${p.person.phone.replace(/[^\d+]/g, "")}`;
  if (p.kind === "music") return `https://www.youtube.com/results?search_query=${encodeURIComponent(p.query)}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.place.address || p.place.name)}`;
}

export function ConfirmSheet({
  pending,
  d,
  onYes,
  onNo,
}: {
  pending: Pending | null;
  d: Dict;
  onYes: (p: Pending) => void;
  onNo: () => void;
}) {
  const q = !pending
    ? ""
    : pending.kind === "call"
      ? d.confirmCall(pending.person.name)
      : pending.kind === "music"
        ? d.confirmMusic(pending.query)
        : d.confirmWay(pending.place.name);
  const sub = !pending ? "" : pending.kind === "call" ? pending.person.phone : pending.kind === "directions" ? pending.place.address : "YouTube";
  return (
    <Sheet open={!!pending} onClose={onNo} label={q} className="confirm-sheet">
      {pending ? (
        <div className="confirm">
          <span className="confirm-icon" aria-hidden="true">
            {pending.kind === "call" ? <PhoneIcon /> : pending.kind === "music" ? <NoteIcon /> : <PinIcon />}
          </span>
          <h2>{q}</h2>
          {sub ? <p className="hint center">{sub}</p> : null}
          {/* A real link, so the phone's dialer, YouTube or Maps opens from her own tap. */}
          <a
            className="btn btn-ember btn-lg btn-block"
            href={hrefFor(pending)}
            target={pending.kind === "call" ? undefined : "_blank"}
            rel="noopener noreferrer"
            onClick={() => onYes(pending)}
            data-autofocus
          >
            {d.yes}
          </a>
          <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={onNo}>
            {d.no}
          </button>
        </div>
      ) : null}
    </Sheet>
  );
}

/* ---------------------------------------------------------------- treats: the family's notes */

export function TreatsSheet({
  open,
  d,
  messages,
  playingId,
  onPlay,
  onClose,
  relationOf,
}: {
  open: boolean;
  d: Dict;
  messages: FamilyMessage[];
  playingId: number | null;
  onPlay: (m: FamilyMessage) => void;
  onClose: () => void;
  relationOf: (m: FamilyMessage) => string;
}) {
  return (
    <Sheet open={open} onClose={onClose} label={d.treatsWaiting(messages.filter((m) => !m.playedAt).length)} className="treats-sheet">
      <h2 className="sheet-title">{d.treatsWaiting(messages.filter((m) => !m.playedAt).length)}</h2>
      <ul className="treats">
        {messages.slice(0, 6).map((m) => (
          <li key={m.id} className={`treat${m.playedAt ? "" : " is-new"}`}>
            <p className="treat-from">{d.treatFrom(relationOf(m), m.fromName)}</p>
            {m.text ? <p className="treat-text">{m.text}</p> : null}
            <button type="button" className="btn btn-night btn-block" onClick={() => onPlay(m)} aria-pressed={playingId === m.id}>
              <PlayIcon /> {playingId === m.id ? d.speaking : d.play}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={onClose}>
        {d.close}
      </button>
    </Sheet>
  );
}

/* ---------------------------------------------------------------- language */

export function LangSheet({ open, d, lang, onPick, onClose }: { open: boolean; d: Dict; lang: Lang; onPick: (l: Lang) => void; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} label={d.language} className="lang-sheet">
      <h2 className="sheet-title">{d.language}</h2>
      <div className="lang-list">
        {(Object.keys(SPIRITS) as Lang[]).map((l) => (
          <button key={l} type="button" lang={l} className={`btn btn-lg btn-block ${l === lang ? "btn-ember" : "btn-ghost"}`} aria-pressed={l === lang} onClick={() => onPick(l)}>
            {SPIRITS[l].label}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/* ---------------------------------------------------------------- icons */

export function PhoneIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M6.6 10.8a15.2 15.2 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z" />
    </svg>
  );
}
export function NoteIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V6.4l-8 1.33z" />
    </svg>
  );
}
export function PinIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
    </svg>
  );
}
export function PlayIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}
export function CheckIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
export function PillIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)" />
      <path d="M9.3 8.1l5.5 7.8" transform="rotate(0)" />
    </svg>
  );
}
export function MaskIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">
      <path d="M2 11c3-4 8-3 14-2 6-1 11-2 14 2 0 6-3 10-8 10-3 0-4-2-6-4-2 2-3 4-6 4-5 0-8-4-8-10zm7 2.5a2.5 1.8 0 1 0 .1 0zm14 0a2.5 1.8 0 1 0 .1 0z" fillRule="evenodd" />
    </svg>
  );
}
export function GiftIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <rect x="3" y="9" width="18" height="12" rx="1.5" />
      <path d="M2.5 9h19M12 9v12M12 9c-2-4-6-4-6-1.5S10 9 12 9zm0 0c2-4 6-4 6-1.5S14 9 12 9z" />
    </svg>
  );
}
