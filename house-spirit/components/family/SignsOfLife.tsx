"use client";

import type { HouseState } from "@/lib/house";
import { hourIn, hourLabel, relativeTime } from "@/lib/client/format";

const H = 64;
const COL = 10;
const BAR = 7;

function minutesText(sec: number): string {
  if (sec < 60) return `${Math.round(sec)} seconds`;
  const m = Math.round(sec / 60);
  return `${m} ${m === 1 ? "minute" : "minutes"}`;
}

export function SignsOfLife({ data }: { data: HouseState }) {
  const { status, house } = data;
  const hours = status.voiceByHour.length === 24 ? status.voiceByHour : new Array(24).fill(0);
  const nowHour = hourIn(status.now, house.tz);
  const max = Math.max(300, ...hours);
  const heard = hours.map((v, h) => ({ h, v })).filter((x) => x.v > 0);
  const lastVoice = status.lastVoiceAt ? relativeTime(status.lastVoiceAt, status.now, house.tz) : null;
  const spirit = house.spiritName;

  const summary =
    heard.length === 0
      ? "No voice activity recorded today."
      : `Voice activity in ${heard.length} ${heard.length === 1 ? "hour" : "hours"} today: ${heard
          .map((x) => `${hourLabel(x.h)}, ${minutesText(x.v)}`)
          .join("; ")}.`;

  return (
    <section className="card section" aria-labelledby="life-title">
      <div className="section-head">
        <h2 id="life-title">Signs of life</h2>
      </div>
      <dl className="stats">
        <div className="stat">
          <dt>Last voice heard</dt>
          <dd>{lastVoice ? (lastVoice === "just now" ? "Just now" : lastVoice) : "Not yet today"}</dd>
        </div>
        <div className="stat">
          <dt>Chats with {spirit} today</dt>
          <dd>{status.chatsToday}</dd>
        </div>
      </dl>

      <figure className="strip">
        <svg
          className="strip-svg"
          viewBox={`0 0 ${24 * COL} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={summary}
        >
          <rect
            className="strip-awake"
            x={house.wakeHour * COL}
            y={0}
            width={Math.max(0, (house.sleepHour - house.wakeHour) * COL)}
            height={H}
            rx={3}
          />
          <line className="strip-base" x1={0} x2={24 * COL} y1={H - 0.5} y2={H - 0.5} />
          {hours.map((v, h) => {
            const future = h > nowHour;
            const hgt = v > 0 ? Math.max(3, (v / max) * (H - 8)) : 0;
            return (
              <g key={h}>
                {h === nowHour && <rect className="strip-now" x={h * COL} y={0} width={COL} height={H} rx={2} />}
                {future ? (
                  <rect className="strip-future" x={h * COL + (COL - BAR) / 2} y={H - 2} width={BAR} height={2} />
                ) : (
                  <rect
                    className="strip-bar"
                    x={h * COL + (COL - BAR) / 2}
                    y={H - hgt}
                    width={BAR}
                    height={hgt}
                    rx={1.5}
                  >
                    <title>{`${hourLabel(h)}: ${v > 0 ? minutesText(v) : "quiet"}`}</title>
                  </rect>
                )}
              </g>
            );
          })}
        </svg>
        <div className="strip-axis" aria-hidden="true">
          {[0, 6, 12, 18].map((h) => (
            <span key={h} style={{ left: `${(h / 24) * 100}%` }}>
              {hourLabel(h)}
            </span>
          ))}
        </div>
        <div className="strip-legend" aria-hidden="true">
          <span>
            <i className="strip-key strip-key-awake" /> Waking hours {hourLabel(house.wakeHour)} to {hourLabel(house.sleepHour)}
          </span>
          <span>
            <i className="strip-key strip-key-now" /> Now
          </span>
        </div>
        <figcaption className="muted">Counts of voice activity near the machine. No recordings, no words.</figcaption>
      </figure>
    </section>
  );
}
