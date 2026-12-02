"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

/** If this browser set up a household before, offer the way back to its dashboard. */
export function ReturnLink() {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    try {
      const keys = ["hs:lastCode", "house-spirit:lastCode", "lastHouseCode"];
      for (const k of keys) {
        const v = localStorage.getItem(k);
        if (v && /^[A-Z0-9-]{8,9}$/i.test(v)) return setCode(v.replace("-", ""));
      }
    } catch {}
  }, []);
  if (!code) return null;
  return (
    <Link className="return-link" href={`/family/${code}`}>
      Return to your family dashboard →
    </Link>
  );
}
