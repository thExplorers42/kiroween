"use client";
import { useMemo } from "react";
import { printFeatures, printPaths, textHash, type PrintFeatures } from "@/lib/voiceprint";

type Props = {
  /** A single message, or precomputed features (a person's reference print). */
  text?: string;
  features?: PrintFeatures | Record<string, number>;
  color?: string;
  size?: number;
  weight?: number;
  /** Draw a second, offset print in twin blue: the double exposure. */
  twin?: PrintFeatures | Record<string, number> | null;
  className?: string;
  label?: string;
  /** Engraved rings: the rosette repeated, each a little smaller and turned (guilloche). */
  rings?: number;
};

function Rings({ d, inner, n, w }: { d: string; inner: string | null; n: number; w: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`rotate(${i * 6} 100 100) translate(100 100) scale(${1 - i * 0.075}) translate(-100 -100)`} opacity={1 - i * 0.07}>
          <path d={d} strokeWidth={w / (1 - i * 0.075)} />
          {inner && i < 3 && <path d={inner} strokeWidth={(w * 0.6) / (1 - i * 0.075)} />}
        </g>
      ))}
    </>
  );
}

/** A guilloche rosette drawn from how something is written. Same style, similar print. */
export function Voiceprint({ text, features, color = "currentColor", size = 96, weight = 1.1, twin, className, label, rings }: Props) {
  const n = rings ?? (size >= 120 ? 9 : size >= 60 ? 6 : 4);
  const w = size >= 120 ? weight * 0.7 : weight * 0.8;
  const paths = useMemo(() => {
    const f = (features as PrintFeatures) ?? printFeatures(text ?? "");
    return printPaths(f, text ? textHash(text) : 0);
  }, [text, features]);
  const twinPaths = useMemo(() => (twin ? printPaths(twin as PrintFeatures, 0.7) : null), [twin]);
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      fill="none"
      strokeLinejoin="round"
      style={{ flex: "none", overflow: "visible" }}
    >
      {twinPaths && (
        <g stroke="var(--twin)" transform="translate(9 -7) rotate(9 100 100)" opacity={0.85}>
          <Rings d={twinPaths.main} inner={twinPaths.inner} n={n} w={w} />
        </g>
      )}
      <g stroke={color}>
        <Rings d={paths.main} inner={paths.inner} n={n} w={w} />
        <circle cx="100" cy="100" r={paths.dot} strokeWidth={weight} />
      </g>
    </svg>
  );
}
