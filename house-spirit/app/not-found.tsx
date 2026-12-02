import Link from "next/link";
import { Icon } from "@/components/paper/Icons";
import "./landing.css";
import "./family/paper-day.css";

export default function NotFound() {
  return (
    <div className="land-wrap">
      <header className="land-top">
        <Link className="ticket ticket-white brand" href="/">
          <Icon name="home" size={28} /> House Spirit
        </Link>
      </header>
      <main id="main" className="lost">
        <section className="ticket lost-card">
          <h1>This page is not here</h1>
          <p>The link may be old or mistyped.</p>
          <div className="lost-actions">
            <Link className="btn btn-primary" href="/">
              Go to the start
            </Link>
            <Link className="btn" href="/pair">
              Set up a kitchen tablet
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
