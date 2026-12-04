import Link from "next/link";
import { ReturnLink } from "@/components/landing/ReturnLink";
import "./landing.css";

export default function Landing() {
  return (
    <div className="land">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="land-top">
        <Link className="ticket brand" href="/">
          <img className="sp" src="/paper/spirit.png" alt="" />
          House Spirit
        </Link>
        <ReturnLink className="btn btn-card" />
      </header>

      <main id="main" className="land-main">
        <section className="ticket l-hero" aria-labelledby="hero-h">
          <h1 id="hero-h">Know her day is going well.</h1>
          <p>
            A paper spirit on her phone remembers the people, the medicines and the routines. It asks at dose time, catches a scam
            text, and waits for her yes before a call, a bhajan or a map. You read the day as paper tickets. If she goes quiet, the
            same house is at dusk.
          </p>
          <div className="l-ctas">
            <Link className="btn btn-ink" href="/setup">
              Set up the house
            </Link>
            <Link className="btn btn-card" href="/demo">
              Try both screens
            </Link>
          </div>
          <p className="l-small">No account on her phone. English, हिंदी and ಕನ್ನಡ, or she can type. A sample house needs no key.</p>
        </section>

        <figure className="land-photo">
          <img src="/paper/toyhouse.jpg" alt="A paper toy house with a little paper spirit waving from the window" />
        </figure>
      </main>

      <section className="land-day" aria-labelledby="day-h">
        <div className="land-day-copy">
          <h2 id="day-h">Her day, on one strip of paper.</h2>
          <p>The house sits small on the hill. The spirit says one sentence. Each tablet, talk, note and turned-away trick is a ticket on the timeline.</p>
        </div>
        <figure className="plate">
          <div className="crop">
            <img src="/paper/hill.jpg" alt="The same paper house, small on a hill" />
          </div>
        </figure>
        <ol className="mini timeline" aria-label="A sample day">
          <li className="ev">
            <span className="thread" />
            <time>8:04</time>
            <i className="pin" />
            <div className="ticket">
              <b>Blood pressure</b>
              <span className="stamp">Taken</span>
            </div>
          </li>
          <li className="ev">
            <span className="thread" />
            <time>10:42</time>
            <i className="pin" />
            <div className="ticket">
              <b>A trick turned away</b>
              <span className="sub">Fake bank text</span>
            </div>
          </li>
          <li className="ev later last">
            <span className="thread" />
            <time>18:00</time>
            <i className="pin" />
            <div className="ticket">
              <b>Metformin</b>
              <span className="stamp">Later</span>
            </div>
          </li>
        </ol>
      </section>

      <footer className="land-foot">
        <p>
          The voice, the words she says, and any message she checks are used once and never kept. Built on the idea of{" "}
          <a href="https://github.com/SiddarthAA/maga" rel="noopener">
            Maga by Sidd
          </a>{" "}
          (MIT). Made with Kiro for Kiroween 2026.
        </p>
      </footer>
    </div>
  );
}
