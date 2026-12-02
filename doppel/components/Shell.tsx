"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTwin } from "@/lib/store";
import s from "./shell.module.css";

export function Logo() {
  return (
    <Link href="/" className={s.logo} aria-label="Doppel home">
      Doppel<span className={s.logoGhost} aria-hidden>Doppel</span>
    </Link>
  );
}

/** Top bar for every screen: logo, the two places you go (Play, Your twin), one action. */
export function TopBar() {
  const path = usePathname();
  const { twin } = useTwin();
  const own = twin && !twin.demo ? twin : null;
  const on = (h: string) => path === h || path.startsWith(h + "/");
  return (
    <header className={s.top}>
      <div className={s.inner}>
        <Logo />
        <nav className={s.nav} aria-label="Main">
          <Link href="/play" className={`${s.link} ${on("/play") ? s.on : ""}`} aria-current={on("/play") ? "page" : undefined}>Play</Link>
          {own ? (
            <Link href="/twin" className={`${s.pill} ${on("/twin") ? s.pillOn : ""}`} aria-current={on("/twin") ? "page" : undefined}>
              <span className={s.me} aria-hidden>{own.name[0]?.toUpperCase()}</span>Your twin
            </Link>
          ) : (
            <Link href="/build" className={s.pill}>Build my twin</Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TopBar />
      <main id="main">{children}</main>
    </>
  );
}
