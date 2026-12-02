"use client";
// "Your twin's anatomy" as an engraved plate. Each organ is one stitched technology.
// Callouts light in cyanotype while that organ works; the seam shows the stitches between them.
import { NUMERALS, ORGANS, useOrgans, type OrganId } from "@/lib/organs";
import s from "./plate.module.css";

// Anchor points on the engraving (percent of the square plate) and label rows.
const ANCHOR: Record<OrganId, [number, number]> = {
  memory: [27, 13], ear: [26, 25], tongue: [38, 31.5], mouth: [46.5, 35],
  voicebox: [32, 46], nerves: [35, 68], gut: [36.5, 81],
};
const ROW: Record<OrganId, number> = { memory: 9, ear: 21, tongue: 33, mouth: 45, voicebox: 57, nerves: 69, gut: 81 };
// The seam runs down the figure, organ to organ.
const SEAM: OrganId[] = ["memory", "ear", "tongue", "mouth", "voicebox", "nerves", "gut"];
const LABEL_X = 60;

function seamPoints(): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < SEAM.length - 1; i++) {
    const [x1, y1] = ANCHOR[SEAM[i]];
    const [x2, y2] = ANCHOR[SEAM[i + 1]];
    const steps = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 3));
    for (let k = 0; k < steps; k++) pts.push([x1 + ((x2 - x1) * k) / steps, y1 + ((y2 - y1) * k) / steps]);
  }
  pts.push(ANCHOR[SEAM[SEAM.length - 1]]);
  return pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
}
const SEAM_PTS = seamPoints();

export function Plate({ notes, title = "Plate I. The twin, dissected" }: { notes?: Partial<Record<OrganId, string>>; title?: string }) {
  const st = useOrgans();
  return (
    <figure className={s.plate}>
      <div className={s.frame}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/specimen/plate.jpg" alt="An engraved anatomical figure in profile, its organs numbered I to VII." className={s.img} />
        <svg className={s.svg} viewBox="0 0 100 100" aria-hidden>
          <defs>
            <marker id="stitch" viewBox="-2 -2 4 4" markerWidth="2.2" markerHeight="2.2" orient="auto" markerUnits="userSpaceOnUse">
              <path d="M-1.4,-1.4 L1.4,1.4 M-1.4,1.4 L1.4,-1.4" stroke="currentColor" strokeWidth="0.45" />
            </marker>
          </defs>
          <polyline points={SEAM_PTS} className={s.seam} markerMid="url(#stitch)" />
          {ORGANS.map((o) => {
            const [x, y] = ANCHOR[o.id];
            const ly = ROW[o.id];
            const cur = st[o.id];
            const cls = `${s.callout} ${cur.active ? s.on : ""} ${cur.uses ? s.used : ""}`;
            return (
              <g key={o.id} className={cls}>
                <polyline points={`${x},${y} ${LABEL_X - 3},${ly} ${LABEL_X - 1},${ly}`} className={s.leader} />
                <circle cx={x} cy={y} r={1.5} className={s.pin} />
                {cur.active > 0 && <circle cx={x} cy={y} r={1.5} className={s.ring} />}
              </g>
            );
          })}
        </svg>
        <ol className={s.labels} aria-hidden>
          {ORGANS.map((o, i) => {
            const cur = st[o.id];
            return (
              <li key={o.id} className={`${s.lab} ${cur.active ? s.on : ""} ${cur.uses ? s.used : ""}`} style={{ top: `${ROW[o.id]}%`, left: `${LABEL_X}%` }}>
                <span className={s.num}>{NUMERALS[i]}.</span> {o.name}
              </li>
            );
          })}
        </ol>
      </div>
      <figcaption className={s.cap}>{title}</figcaption>
      <div className={s.legend}>
        <p className={s.legendHead}>Explanation of the plate</p>
        <ol className={s.list}>
          {ORGANS.map((o, i) => {
            const cur = st[o.id];
            return (
              <li key={o.id} className={cur.active ? s.on : ""}>
                <span className={s.num}>{NUMERALS[i]}.</span>
                <span>
                  <strong className={s.name}>{o.name}</strong>, <span className={s.tech}>{o.tech}</span>. {o.job}
                  {notes?.[o.id] && <span className={s.note}> {notes[o.id]}</span>}
                  {cur.offline && <span className={s.note}> Running on its stand-in.</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </figure>
  );
}
