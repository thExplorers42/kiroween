"use client";
import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="page stack-lg" style={{ paddingTop: 64 }}>
      <h1 className="title">That didn&rsquo;t load.</h1>
      <p className="lede">Your twin is still saved on this device. Try again.</p>
      <div className="row wrap">
        <button className="btn primary lg" onClick={reset}>Try again</button>
        <Link href="/" className="btn lg">Go to Doppel</Link>
      </div>
    </main>
  );
}
