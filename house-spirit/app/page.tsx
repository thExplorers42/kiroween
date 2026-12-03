import Link from "next/link";
import { ReturnLink } from "@/components/landing/ReturnLink";
import { Icon } from "@/components/paper/Icons";
import { Spirit } from "@/components/paper/Spirit";
import "./family/paper-day.css";
import "./landing.css";

export default function Landing() {
  return (
    <div className="land-wrap">
      <header className="land-top">
        <Link className="ticket ticket-white brand" href="/">
          <Icon name="home" size={28} /> House Spirit
        </Link>
        <ReturnLink className="ticket ticket-white top-link" />
      </header>

      <main id="main">
        <section className="land">
          <div className="land-copy">
            <h1>Know Mum&rsquo;s day is going&nbsp;well.</h1>
            <p className="lede">
              Her kitchen tablet reminds her about medicines. You see each one taken, and hear if the house goes quiet.
            </p>
            <Link className="btn btn-primary land-cta" href="/setup">
              Set up Mum&rsquo;s house
            </Link>
            <p className="land-alt">
              Free. Takes two minutes. Any old tablet or phone works.
            </p>
          </div>

          <div className="stage" aria-hidden="true">
            <figure className="plate big-plate">
              <div className="crop">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/paper/house-day.webp" alt="" />
              </div>
              <i className="corner tl" />
              <i className="corner br" />
            </figure>
            <div className="ticket mini">
              <ul>
                <li className="ev">
                  <span className="thread" />
                  <time>8:04</time>
                  <i className="pin" />
                  <div className="ticket">
                    <span className="chip c-sage">
                      <Icon name="pill" />
                    </span>
                    <div className="ev-words">
                      <b>Blood pressure</b>
                    </div>
                    <span className="stamp stamp-ok">
                      <Icon name="tick" size={14} className="" />
                      Taken
                    </span>
                  </div>
                </li>
                <li className="ev">
                  <span className="thread" />
                  <time>10:42</time>
                  <i className="pin" />
                  <div className="ticket">
                    <span className="chip c-butter">
                      <Icon name="note" />
                    </span>
                    <div className="ev-words">
                      <b>Your note played</b>
                    </div>
                  </div>
                </li>
                <li className="ev later last">
                  <span className="thread" />
                  <time>18:00</time>
                  <i className="pin" />
                  <div className="ticket">
                    <span className="chip c-blind">
                      <Icon name="pill" />
                    </span>
                    <div className="ev-words">
                      <b>Metformin</b>
                    </div>
                    <span className="stamp stamp-later">Later</span>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className="how" aria-labelledby="how-title">
          <h2 id="how-title">How it works</h2>
          <ol className="how-list">
            <li className="ticket how-card">
              <span className="how-n">1</span>
              <h3>You set up her house</h3>
              <p>Her name and her medicines. Two minutes on your phone.</p>
            </li>
            <li className="ticket how-card how-tablet">
              <span className="how-n">2</span>
              <h3>Her tablet says when</h3>
              <p>One huge button: &ldquo;I took it&rdquo;. She can also just say it.</p>
              <div className="how-spirit">
                <Spirit pose="wave" />
              </div>
            </li>
            <li className="ticket how-card">
              <span className="how-n">3</span>
              <h3>You see her day</h3>
              <p>Every dose, every chat. A nudge on your phone if one is missed or the house goes too quiet.</p>
            </li>
          </ol>
        </section>
      </main>

      <footer className="land-foot">
        <Link href="/demo">See both screens side by side</Link>
        <Link href="/pair">Already set up? Connect the kitchen tablet</Link>
        <a href="https://github.com/thExplorers42/house-spirit">How it&rsquo;s built</a>
      </footer>
    </div>
  );
}
