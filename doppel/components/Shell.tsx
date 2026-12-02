"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { OrganStrip } from "./OrganStrip";
import { ReplacementChip } from "./Replacement";
import { useReplacement, useTwin } from "@/lib/store";
import type { OrganId } from "@/lib/organs";
import s from "./shell.module.css";

const TABS = [
  { href: "/feed", label: "Feed" },
  { href: "/anatomy", label: "Anatomy" },
  { href: "/draft", label: "Draft" },
  { href: "/inbox", label: "Inbox" },
  { href: "/play", label: "Who\u2019s real" },
];

export function Shell({ children, organs }: { children: React.ReactNode; organs?: OrganId[] }) {
  const path = usePathname();
  const { twin } = useTwin();
  const rep = useReplacement();
  // Escalation ladder, "off" step: the logo's double drifts as the twin takes your place.
  const ghost = twin && !twin.demo ? 1.5 + (rep.value / 100) * 5 : 2;
  return (
    <>
      <header className={s.top}>
        <div className={s.topInner}>
          <div className="spread">
            <Link href="/" className={s.logo} aria-label="Doppel home">
              Doppel<span className={s.logoGhost} aria-hidden style={{ transform: `translate(${ghost}px, ${-ghost / 3}px)` }}>Doppel</span>
            </Link>
            <div className="row" style={{ gap: 4, minWidth: 0 }}>
            {twin && !twin.demo && <ReplacementChip />}
            <Link href="/settings" className={s.twinChip} aria-label={`${twin ? `${twin.name}${twin.demo ? " demo" : ""}` : "No twin"}: your data and settings`}>
              <span className={`dot ${twin ? "live" : ""}`} />
              <span className={`label ${s.twinName}`} style={{ color: twin ? "var(--ink-2)" : undefined }}>
                {twin ? `${!twin.demo && rep.value >= 40 && twin.profile.lowercaseRate > 0.6 ? twin.name.toLowerCase() : twin.name}${twin.demo ? " · demo" : ""}` : "no twin"}
              </span>
            </Link>
            </div>
          </div>
          <OrganStrip highlight={organs} />
        </div>
      </header>
      <main id="main">{children}</main>
      <nav className={s.tabs} aria-label="Sections">
        {TABS.map((t) => {
          const on = path === t.href || path.startsWith(t.href + "/");
          return (
            <Link key={t.href} href={t.href} className={`${s.tab} ${on ? s.tabOn : ""}`} aria-current={on ? "page" : undefined}>
              <span>{t.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
