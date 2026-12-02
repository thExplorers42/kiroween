"use client";
import s from "./meter.module.css";

/** "How much like me": a 0..100 likeness reading from the Tongue (stylometry). */
export function Meter({ value, label = "like you", compact, tone }: { value: number; label?: string; compact?: boolean; tone?: "phos" | "ink" }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const band = v >= 80 ? "uncanny" : v >= 60 ? "close" : v >= 40 ? "off" : "stranger";
  return (
    <div className={`${s.meter} ${compact ? s.compact : ""} ${tone === "ink" ? s.ink : ""}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} aria-label={`${v}% ${label}`}>
      <div className={s.head}>
        <span className={s.num}>{v}<span className={s.pct}>%</span></span>
        <span className="label">{label} · {band}</span>
      </div>
      <div className={s.track}>
        <div className={s.fill} style={{ transform: `scaleX(${v / 100})` }} />
        {[20, 40, 60, 80].map((t) => <span key={t} className={s.tickmark} style={{ left: `${t}%` }} />)}
      </div>
    </div>
  );
}
