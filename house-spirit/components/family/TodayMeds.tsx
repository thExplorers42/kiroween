"use client";

import type { HouseState } from "@/lib/house";
import type { DoseSlot } from "@/lib/types";
import { formatTime, slotLabel } from "@/lib/client/format";

const STATE_TEXT: Record<DoseSlot["state"], string> = {
  taken: "Taken",
  due: "Due now",
  missed: "Not confirmed",
  upcoming: "Later today",
};

function SlotIcon({ state }: { state: DoseSlot["state"] }) {
  const common = { className: "ico", viewBox: "0 0 24 24", width: 22, height: 22, "aria-hidden": true as const };
  switch (state) {
    case "taken":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.16" />
          <path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "due":
      return (
        <svg {...common}>
          <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M10 20.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "missed":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.16" />
          <path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M12 7v5l3 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function TodayMeds({ data }: { data: HouseState }) {
  const { status, house } = data;
  const slots = status.slots;
  const taken = slots.filter((s) => s.state === "taken").length;

  return (
    <section className="card section" aria-labelledby="meds-today-title">
      <div className="section-head">
        <h2 id="meds-today-title">Today&apos;s medicines</h2>
        {slots.length > 0 && (
          <span className="pill">
            {taken} of {slots.length} taken
          </span>
        )}
      </div>
      {slots.length === 0 ? (
        <div className="empty">
          <p>No medicines are set up, so the spirit has nothing to remind {house.elderName} about.</p>
          <a className="btn" href="#meds-editor">
            Add medicines
          </a>
        </div>
      ) : (
        <ul className="slots">
          {slots.map((s) => (
            <li key={`${s.medId}-${s.slot}`} className={`slot slot-${s.state}`}>
              <span className="slot-time">{slotLabel(s.slot)}</span>
              <span className="slot-med">
                <span className="slot-name">{s.medName}</span>
                {s.doseLabel && <span className="slot-dose">{s.doseLabel}</span>}
              </span>
              <span className="slot-state">
                <SlotIcon state={s.state} />
                <span>
                  {s.state === "taken" && s.takenAt ? `Taken ${formatTime(s.takenAt, house.tz)}` : STATE_TEXT[s.state]}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="fine-print">Reminders help, but this is not a medical device and does not replace a carer or a doctor.</p>
    </section>
  );
}
