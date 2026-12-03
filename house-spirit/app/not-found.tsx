import Link from "next/link";
import { Lantern } from "@/components/spirit/Lantern";
import "./landing.css";

export default function NotFound() {
  return (
    <main id="main" className="land land-lost">
      <div className="lost">
        <div className="lost-lantern" aria-hidden="true">
          <Lantern mood="worried" />
        </div>
        <h1>Nothing here but the dark.</h1>
        <p>The link may be old or mistyped.</p>
        <div className="hero-ctas">
          <Link className="btn btn-ember btn-lg" href="/">
            Go to the start
          </Link>
          <Link className="btn btn-night btn-lg" href="/pair">
            Pair her phone
          </Link>
        </div>
      </div>
    </main>
  );
}
