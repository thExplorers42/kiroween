import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="page stack-lg" style={{ paddingTop: 64 }}>
      <h1 className="title">Nothing here.</h1>
      <p className="lede">If a friend sent you a game link, that game may have ended. Games close after 24 hours.</p>
      <div className="row wrap">
        <Link href="/play" className="btn primary lg">Play a round</Link>
        <Link href="/" className="btn lg">Go to Doppel</Link>
      </div>
    </main>
  );
}
