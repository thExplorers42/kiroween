"use client";
import Link from "next/link";
import { getDemoTwin } from "@/lib/client";
import { saveTwin } from "@/lib/store";

/** Empty state for screens that need a twin. */
export function NoTwin({ what }: { what: string }) {
  return (
    <div className="page stack-lg">
      <div className="stack">
        <p className="label">No twin yet</p>
        <h1 className="title">Nothing here can {what} until it has read you.</h1>
        <p className="muted" style={{ margin: 0 }}>Feed it a few dozen of your messages, or borrow Mara&rsquo;s twin to see how it works.</p>
      </div>
      <div className="row wrap">
        <Link href="/consent" className="btn primary">Build your twin</Link>
        <button className="btn" onClick={() => saveTwin(getDemoTwin())}>Borrow Mara&rsquo;s</button>
      </div>
    </div>
  );
}
