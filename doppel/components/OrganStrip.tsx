"use client";
import { useState } from "react";
import { ORGANS, useOrgans, type OrganId } from "@/lib/organs";
import s from "./organs.module.css";

const ABBR: Record<OrganId, string> = { ear: "EAR", gut: "GUT", memory: "MEM", tongue: "TNG", mouth: "MTH", voicebox: "VOX", nerves: "NRV" };

/** The visible stitches: one cell per organ, lit while that technology is working. */
export function OrganStrip({ highlight }: { highlight?: OrganId[] }) {
  const st = useOrgans();
  const [open, setOpen] = useState(false);
  return (
    <div className={s.wrap}>
      <button className={s.strip} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Show the twin's organs">
        {ORGANS.map((o, i) => {
          const cur = st[o.id];
          const on = cur.active > 0;
          const used = cur.uses > 0;
          return (
            <span key={o.id} className={s.cellWrap}>
              {i > 0 && <span className={`${s.stitch} ${used ? s.stitchOn : ""}`} aria-hidden />}
              <span
                className={`${s.cell} ${on ? s.on : ""} ${used ? s.used : ""} ${highlight?.includes(o.id) ? s.hl : ""} ${cur.offline ? s.offline : ""}`}
                title={`${o.name}: ${o.tech}`}
              >
                {ABBR[o.id]}
              </span>
            </span>
          );
        })}
      </button>
      {open && (
        <div className={s.sheet} role="region" aria-label="Organs">
          {ORGANS.map((o) => {
            const cur = st[o.id];
            return (
              <div key={o.id} className={s.item}>
                <span className={`dot ${cur.active ? "live" : ""}`} />
                <div style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <strong style={{ fontWeight: 500 }}>{o.name}</strong>
                    <span className="label">{o.tech}</span>
                  </div>
                  <div className="small muted">{o.job}</div>
                </div>
                <span className="label" style={{ marginLeft: "auto" }}>
                  {cur.offline ? "stand-in" : cur.uses ? `×${cur.uses}` : "idle"}
                </span>
              </div>
            );
          })}
          <p className="small muted" style={{ margin: "8px 0 0" }}>
            &ldquo;stand-in&rdquo; means the model was unavailable and a deterministic version built from your own phrases did the job.
          </p>
        </div>
      )}
    </div>
  );
}
