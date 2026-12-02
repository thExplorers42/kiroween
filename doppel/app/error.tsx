"use client";
import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="page stack-lg" style={{ paddingTop: 64 }}>
      <p className="label amber">signal lost</p>
      <h1 className="title">Something in the twin misfired.</h1>
      <p className="muted" style={{ margin: 0 }}>Your twin is still saved in this browser. Try again, or go back to the start.</p>
      <div className="row wrap">
        <button className="btn primary" onClick={reset}>Try again</button>
        <Link href="/" className="btn">Go to Doppel</Link>
      </div>
    </div>
  );
}
