import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page stack-lg" style={{ paddingTop: 64 }}>
      <p className="label">404 · no specimen</p>
      <h1 className="title">Nothing lives at this address.</h1>
      <p className="muted" style={{ margin: 0 }}>If someone sent you a game link, the room may have expired. Rooms delete themselves after 24 hours.</p>
      <div className="row wrap">
        <Link href="/" className="btn primary">Go to Doppel</Link>
        <Link href="/play" className="btn">Play Who&rsquo;s real?</Link>
      </div>
    </div>
  );
}
