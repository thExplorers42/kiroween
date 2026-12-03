"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

/** Top-right link: back to your house if this browser set one up, otherwise the kitchen tablet's pairing screen. */
export function ReturnLink({ className = "" }: { className?: string }) {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    try {
      const keys = ["house-spirit:lastCode", "hs:lastCode", "lastHouseCode"];
      for (const k of keys) {
        const v = localStorage.getItem(k);
        if (v && /^[A-Z0-9-]{8,9}$/i.test(v)) return setCode(v.replace("-", "").toUpperCase());
      }
    } catch {}
  }, []);
  return code ? (
    <Link className={className} href={`/family/${code}`}>
      Open my house
    </Link>
  ) : (
    <Link className={className} href="/pair">
      Connect a tablet
    </Link>
  );
}
