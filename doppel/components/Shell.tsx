"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { OrganStrip } from "./OrganStrip";
import { ReplacementChip } from "./Replacement";
import { useTwin } from "@/lib/store";
import type { OrganId } from "@/lib/organs";
import s from "./shell.module.css";

const TABS = [
  { href: "/feed", label: "Feed", glyph: "◐" },
  { href: "/anatomy", label: "Anatomy", glyph: "⌬" },
  { href: "/draft", label: "Draft", glyph: "✎" },
  { href: "/inbox", label: "Inbox", glyph: "▤" },
  { href: "/play", label: "Who's real", glyph: "◎" },
];

export function Shell({ children, organs }: { children: React.ReactNode; organs?: OrganId[] }) {
  const path = usePathname();
  const { twin } = useTwin();
  return (
    <>
      <header className={s.top}>
        <div className={s.topInner}>
          <div className="spread">
            <Link href="/" className={s.logo} aria-label="Doppel home">
              DOPPEL<span className={s.logoGhost} aria-hidden>DOPPEL</span>
            </Link>
            <div className="row" style={{ gap: 4 }}>
            {twin && !twin.demo && <ReplacementChip />}
            <Link href="/settings" className={s.twinChip} aria-label="Your data and settings">
              <span className={`dot ${twin ? "live" : ""}`} />
              <span className="label" style={{ color: twin ? "var(--ink-2)" : undefined }}>
                {twin ? `${twin.name}${twin.demo ? " · demo" : ""}` : "no twin"}
              </span>
            </Link>
            </div>
          </div>
          <OrganStrip highlight={organs} />
        </div>
      </header>
      <main>{children}</main>
      <nav className={s.tabs} aria-label="Sections">
        {TABS.map((t) => {
          const on = path === t.href || path.startsWith(t.href + "/");
          return (
            <Link key={t.href} href={t.href} className={`${s.tab} ${on ? s.tabOn : ""}`} aria-current={on ? "page" : undefined}>
              <span className={s.glyph} aria-hidden>{t.glyph}</span>
              <span>{t.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
