/**
 * The spirit portraits: one per language station, each cut in that culture's own paper-cutting tradition.
 *
 *   en  Hob       English silhouette ("shade"): black paper on a cream oval mount      cuts/HobSilhouette.tsx
 *   hi  Rakhwala  Sanjhi stencil (Braj), secular motifs only: indigo over marigold     cuts/RakhwalaSanjhi.tsx
 *   es  Duende    Papel picado (Mexico): tissue flags on a cord                         cuts/DuendePicado.tsx
 *   pl  Domowik   Łowicz layered wycinanka: bright pieces on a black base, on card      cuts/DomowikWycinanki.tsx
 *
 * Research, sources and the respectful adaptations are in docs/PAPERCUT_TRADITIONS.md.
 * Every portrait keeps the spirit's warm pale-amber eyes, the same as the kitchen machine's.
 *
 * The SVG is decorative (aria-hidden); the page gives the text. SPIRIT_CUT_CREDITS has a short, accurate credit
 * line per tradition for a caption or tooltip.
 *
 * Motion (spirit-cut.css): with `rise`, the pieces fold up from the page on mount with the paper spring
 * (--paper-up), settling by about 1 s; the papel picado flags drop from their cord and then sway very gently.
 * prefers-reduced-motion and html[data-haunt="calm" | "off"] stop all motion; "off" also drops paper filters.
 */
import type { ReactElement } from "react";
import type { Lang } from "@/lib/types";
import { DomowikWycinanki } from "./cuts/DomowikWycinanki";
import { DuendePicado } from "./cuts/DuendePicado";
import { HobSilhouette } from "./cuts/HobSilhouette";
import { RakhwalaSanjhi } from "./cuts/RakhwalaSanjhi";
import "./paper.css";
import "./spirit-cut.css";

export interface SpiritCutCredit {
  /** The tradition's name, as its makers use it. */
  tradition: string;
  /** Where it comes from. */
  origin: string;
  /** One plain sentence a caption can use. */
  credit: string;
}

export const SPIRIT_CUT_CREDITS: Record<Lang, SpiritCutCredit> = {
  en: {
    tradition: "Silhouette (shade, profile)",
    origin: "Georgian and Regency Britain, from the 1770s",
    credit: "Hob, cut as an English silhouette: a profile in black paper on a cream oval mount, after the British profile-cutters of the late 18th and early 19th century.",
  },
  hi: {
    tradition: "Sanjhi (सांझी)",
    origin: "Braj: Mathura and Vrindavan, India",
    credit: "Rakhwala, cut in the manner of sanjhi, the stencil paper-cutting of Mathura and Vrindavan, using only its secular motifs: lace borders, jaali, peacocks and a tree.",
  },
  es: {
    tradition: "Papel picado",
    origin: "Mexico (San Salvador Huixcolotla, Puebla, is its best-known centre)",
    credit: "The duende de casa (folklore of Spain and Latin America, Mexico included), cut as Mexican papel picado: tissue flags strung on a cord.",
  },
  pl: {
    tradition: "Wycinanka łowicka (Łowicz layered paper cut)",
    origin: "The Łowicz region, central Poland, from the 19th century",
    credit: "Domowik, cut as a Łowicz wycinanka: layers of bright paper glued on a black base, symmetrical, with roosters, a tree of life and the stove he lives behind.",
  },
};

const CUTS: Record<Lang, (p: { className?: string }) => ReactElement> = {
  en: HobSilhouette,
  hi: RakhwalaSanjhi,
  es: DuendePicado,
  pl: DomowikWycinanki,
};

export function SpiritCut({ lang, className, rise }: { lang: Lang; className?: string; rise?: boolean }) {
  const Cut = CUTS[lang] ?? CUTS.en;
  const cls = ["spirit-cut", `spirit-cut--${lang in CUTS ? lang : "en"}`, rise ? "sc-rise" : "", className ?? ""].filter(Boolean).join(" ");
  return <Cut className={cls} />;
}
