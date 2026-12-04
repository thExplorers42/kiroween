import Link from "next/link";
import "./landing.css";

export default function NotFound() {
  return (
    <main id="main" className="land">
      <section className="ticket l-hero" style={{ margin: "24px auto", maxWidth: 520 }}>
        <img className="sp" src="/paper/spirit.png" alt="" />
        <h1>This page is a blank sheet.</h1>
        <p>The link may be old or mistyped.</p>
        <div className="l-ctas">
          <Link className="btn btn-ink" href="/">
            Go to the start
          </Link>
          <Link className="btn btn-card" href="/pair">
            Pair her phone
          </Link>
        </div>
      </section>
    </main>
  );
}
