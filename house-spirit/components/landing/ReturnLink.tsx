"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { readLastCode, readPhoneCode } from "@/lib/client/format";

/**
 * Top-right link. On her phone (paired before) it goes back to the spirit; on a family member's browser that set up a
 * house it opens the family view; otherwise it offers the pairing screen for her phone.
 */
export function ReturnLink({ className = "" }: { className?: string }) {
  const [to, setTo] = useState<{ href: string; label: string }>({ href: "/pair", label: "Pair her phone" });
  useEffect(() => {
    const phone = readPhoneCode();
    if (phone) return setTo({ href: `/home/${phone}`, label: "Open the spirit" });
    const fam = readLastCode();
    if (fam) setTo({ href: `/family/${fam}`, label: "Open my family view" });
  }, []);
  return (
    <Link className={className} href={to.href}>
      {to.label}
    </Link>
  );
}
