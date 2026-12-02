"use client";
/**
 * The diorama lab (dev only, app/diorama-lab): every state side by side, plus one diorama with controls.
 * ?capture=calm|watch|alert renders a single 960 x 600 diorama for the static fallback captures (window.__diorama.cap).
 * ?grid=0 hides the grid (fewer WebGL contexts).
 */
import { useEffect, useMemo, useState } from "react";
import type { DoseSlot, HouseStatus, KnockStatus, SlotState } from "@/lib/types";
import { HouseDiorama } from "./HouseDiorama";
import { windowBlocks, type DioramaHouse } from "./state";

const HOUSE: DioramaHouse = { elderName: "Margaret", lang: "en", tz: "UTC", wakeHour: 7, sleepHour: 22 };
const MEDS = ["Amlodipine", "Metformin", "Vitamin D", "Atorvastatin", "Aspirin", "Calcium"];
const TIMES = ["08:00", "13:00", "20:00", "21:00", "07:30", "17:00"];

interface Fixture {
  mood: HouseStatus["mood"];
  doses: SlotState[];
  /** hour of the day (local, UTC here) the status is read at */
  nowHour: number;
  /** a voice in each window block (true) or silence */
  voice: boolean[];
  unplayed: number;
  knock: boolean;
}

function makeStatus(f: Fixture): { status: HouseStatus; knock: KnockStatus | null } {
  const day = "2026-12-02";
  const nowH = Math.floor(f.nowHour),
    nowM = Math.round((f.nowHour - nowH) * 60);
  const now = `${day}T${String(nowH).padStart(2, "0")}:${String(nowM).padStart(2, "0")}:00.000Z`;
  const voiceByHour = new Array(24).fill(0);
  windowBlocks(HOUSE.wakeHour, HOUSE.sleepHour).forEach((b, i) => {
    if (!f.voice[i]) return;
    const h = Math.floor(b.from + 0.6);
    if (h < f.nowHour) voiceByHour[h % 24] = 40;
  });
  const slots: DoseSlot[] = f.doses.map((state, i) => ({
    medId: i + 1,
    medName: MEDS[i],
    doseLabel: "1 tablet",
    slot: TIMES[i],
    date: day,
    dueAt: `${day}T${TIMES[i]}:00.000Z`,
    state,
    takenAt: state === "taken" ? `${day}T${TIMES[i]}:05:00.000Z` : null,
  }));
  const knock: KnockStatus | null = f.knock ? { id: 1, fromName: "Asha", relation: "daughter", at: now, state: "waiting", ageMin: 1, answeredAt: null, via: null } : null;
  return {
    knock,
    status: {
      now,
      today: day,
      mood: f.mood,
      awake: true,
      slots,
      lastVoiceAt: null,
      lastSeenAt: now,
      deviceOnline: true,
      voiceByHour,
      chatsToday: 0,
      alerts: [],
      knock,
      knockNextAllowedAt: null,
    },
  };
}

const SCENES: { id: string; title: string; f: Fixture }[] = [
  { id: "calm", title: "Calm: doses taken, voices all day", f: { mood: "calm", doses: ["taken", "taken", "upcoming"], nowHour: 19.5, voice: [true, true, true, true], unplayed: 0, knock: false } },
  { id: "watch", title: "Watch: a dose is due", f: { mood: "watch", doses: ["taken", "due", "upcoming"], nowHour: 17.2, voice: [true, true, false, false], unplayed: 0, knock: false } },
  { id: "alert", title: "Alert: the house has gone quiet", f: { mood: "alert", doses: ["taken", "missed", "upcoming"], nowHour: 19.8, voice: [true, false, false, false], unplayed: 0, knock: false } },
  { id: "missed", title: "Missed dose", f: { mood: "watch", doses: ["taken", "missed", "taken", "upcoming"], nowHour: 20.5, voice: [true, true, true, false], unplayed: 0, knock: false } },
  { id: "unplayed", title: "A message waits (red LED)", f: { mood: "calm", doses: ["taken", "taken"], nowHour: 15, voice: [true, true, true, false], unplayed: 2, knock: false } },
  { id: "knock", title: "Knock waiting", f: { mood: "calm", doses: ["taken", "upcoming", "upcoming"], nowHour: 11, voice: [true, false, false, false], unplayed: 0, knock: true } },
];

const STATES: SlotState[] = ["taken", "due", "missed", "upcoming"];

export default function DioramaLab({ capture, grid }: { capture?: string; grid?: string }) {
  if (capture) return <Capture id={capture} />;
  return <Lab showGrid={grid !== "0"} />;
}

function Capture({ id }: { id: string }) {
  const s = SCENES.find((x) => x.id === id) ?? SCENES[0];
  const { status, knock } = useMemo(() => makeStatus(s.f), [s]);
  return (
    <div style={{ width: 960, height: 600, padding: 0, margin: 0 }}>
      {/* the capture is the canvas alone: no picture over it, no rounded corners */}
      <style>{".lab-capture{border-radius:0!important}.lab-capture>.hd-fallback{display:none!important}"}</style>
      <HouseDiorama house={HOUSE} status={status} unplayed={s.f.unplayed} knock={knock} debugId="cap" className="lab-capture" />
    </div>
  );
}

function Lab({ showGrid }: { showGrid: boolean }) {
  const [f, setF] = useState<Fixture>(SCENES[0].f);
  const [haunt, setHaunt] = useState<"full" | "calm" | "off">("full");
  const [width, setWidth] = useState<"fluid" | "390" | "1280">("fluid");
  useEffect(() => {
    document.documentElement.setAttribute("data-haunt", haunt);
  }, [haunt]);
  const { status, knock } = useMemo(() => makeStatus(f), [f]);
  const set = (p: Partial<Fixture>) => setF((x) => ({ ...x, ...p }));
  return (
    <main style={{ padding: "24px 16px 64px", maxWidth: 1400, margin: "0 auto", fontFamily: "system-ui, sans-serif", color: "var(--ink)" }}>
      <h1 style={{ fontSize: 22, margin: "0 0 4px" }}>Diorama lab</h1>
      <p style={{ margin: "0 0 16px", color: "var(--ink-2)" }}>Dev only. Every state of the house diorama, and one you can drive.</p>

      <section style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)", alignItems: "start" }}>
        <div style={{ width: width === "fluid" ? "100%" : Number(width) - 32, maxWidth: "100%", margin: "0 auto" }}>
          <HouseDiorama house={HOUSE} status={status} unplayed={f.unplayed} knock={knock} debugId="main" />
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", fontSize: 14 }}>
          <label>
            Mood{" "}
            <select value={f.mood} onChange={(e) => set({ mood: e.target.value as Fixture["mood"] })}>
              <option>calm</option>
              <option>watch</option>
              <option>alert</option>
            </select>
          </label>
          <span>
            Doses:{" "}
            {f.doses.map((d, i) => (
              <button key={i} type="button" onClick={() => set({ doses: f.doses.map((x, j) => (j === i ? STATES[(STATES.indexOf(x) + 1) % STATES.length] : x)) })} style={{ marginRight: 4 }}>
                {i + 1}: {d}
              </button>
            ))}
            <button type="button" onClick={() => set({ doses: f.doses.length < 6 ? [...f.doses, "upcoming"] : f.doses })}>+</button>
            <button type="button" onClick={() => set({ doses: f.doses.slice(0, Math.max(1, f.doses.length - 1)) })}>-</button>
          </span>
          <span>
            Voice by block:{" "}
            {f.voice.map((v, i) => (
              <button key={i} type="button" onClick={() => set({ voice: f.voice.map((x, j) => (j === i ? !x : x)) })} style={{ marginRight: 4 }}>
                {i + 1}: {v ? "heard" : "silent"}
              </button>
            ))}
          </span>
          <label>
            Hour{" "}
            <input type="range" min={6} max={23.5} step={0.25} value={f.nowHour} onChange={(e) => set({ nowHour: Number(e.target.value) })} /> {f.nowHour.toFixed(2)}
          </label>
          <label>
            <input type="checkbox" checked={f.unplayed > 0} onChange={(e) => set({ unplayed: e.target.checked ? 1 : 0 })} /> unplayed message
          </label>
          <label>
            <input type="checkbox" checked={f.knock} onChange={(e) => set({ knock: e.target.checked })} /> knock waiting
          </label>
          <label>
            Haunt{" "}
            <select value={haunt} onChange={(e) => setHaunt(e.target.value as "full" | "calm" | "off")}>
              <option>full</option>
              <option>calm</option>
              <option>off</option>
            </select>
          </label>
          <label>
            Width{" "}
            <select value={width} onChange={(e) => setWidth(e.target.value as "fluid" | "390" | "1280")}>
              <option value="fluid">fluid</option>
              <option value="390">390</option>
              <option value="1280">1280</option>
            </select>
          </label>
          {SCENES.map((s) => (
            <button key={s.id} type="button" onClick={() => setF(s.f)}>
              {s.id}
            </button>
          ))}
        </div>
      </section>

      {showGrid && (
        <section style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 520px), 1fr))", marginTop: 32 }}>
          {SCENES.map((s) => (
            <GridItem key={s.id} id={s.id} title={s.title} f={s.f} />
          ))}
        </section>
      )}
    </main>
  );
}

function GridItem({ id, title, f }: { id: string; title: string; f: Fixture }) {
  const { status, knock } = useMemo(() => makeStatus(f), [f]);
  return (
    <figure style={{ margin: 0 }}>
      <HouseDiorama house={HOUSE} status={status} unplayed={f.unplayed} knock={knock} debugId={`grid-${id}`} />
      <figcaption style={{ fontSize: 14, marginTop: 6, color: "var(--ink-2)" }}>{title}</figcaption>
    </figure>
  );
}
