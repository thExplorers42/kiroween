"use client";
import { useState } from "react";
import { NUMERALS, ORGANS, useOrgans, type OrganId } from "@/lib/organs";
import { Plate } from "./Plate";
import s from "./organs.module.css";

/** The visible stitches: seven numbered seals, one per organ, lit while that technology works. */
export function OrganStrip({ highlight }: { highlight?: OrganId[] }) {
  const st = useOrgans();
  const [open, setOpen] = useState(false);
  const working = ORGANS.filter((o) => st[o.id].active > 0).map((o) => o.name);
  return (
    <div className={s.wrap}>
      <button className={s.strip} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`The twin's seven organs${working.length ? `, working now: ${working.join(", ")}` : ""}. Show the plate.`}>
        {ORGANS.map((o, i) => {
          const cur = st[o.id];
          return (
            <span key={o.id} className={s.cellWrap}>
              {i > 0 && <span className={`${s.stitch} ${cur.uses && st[ORGANS[i - 1].id].uses ? s.stitchOn : ""}`} aria-hidden />}
              <span
                className={`${s.seal} ${cur.active ? s.on : ""} ${cur.uses ? s.used : ""} ${highlight?.includes(o.id) ? s.hl : ""} ${cur.offline ? s.offline : ""}`}
                title={`${NUMERALS[i]}. ${o.name}: ${o.tech}`}
                aria-hidden
              >
                {NUMERALS[i]}
              </span>
            </span>
          );
        })}
      </button>
      <span className="sr-only" role="status">{working.length ? `${working.join(", ")} working` : ""}</span>
      {open && (
        <div className={s.sheet}>
          <Plate />
          <button className="btn ghost block" onClick={() => setOpen(false)}>Close the plate</button>
        </div>
      )}
    </div>
  );
}
