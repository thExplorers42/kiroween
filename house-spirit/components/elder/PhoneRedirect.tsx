"use client";

import { useEffect } from "react";
import { readLastCode, readPhoneCode } from "@/lib/client/format";

/**
 * /home (the installed app's start page) and /share land here. Her paired phone goes straight to its house spirit; a
 * shared message rides along as ?check= so the spirit checks it at once.
 */
export function PhoneRedirect({ share = false }: { share?: boolean }) {
  useEffect(() => {
    const code = readPhoneCode();
    const q = new URLSearchParams(window.location.search);
    const shared = share ? [q.get("title"), q.get("text"), q.get("url")].filter(Boolean).join("\n").slice(0, 2000) : "";
    if (!code) {
      // Not her phone: a family member's installed app opens their dashboard; a stranger gets the front page.
      const family = readLastCode();
      window.location.replace(share ? "/pair" : family ? `/family/${family}` : "/");
      return;
    }
    window.location.replace(`/home/${code}${shared ? `?check=${encodeURIComponent(shared)}` : ""}`);
  }, [share]);
  return (
    <main className="redirect" aria-busy="true">
      <p>Opening the house spirit…</p>
    </main>
  );
}
