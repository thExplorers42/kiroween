import Link from "next/link";
import { ReturnLink } from "@/components/landing/ReturnLink";
import { FoldedHouse } from "@/components/paper/FoldedHouse";
import { Lantern } from "@/components/spirit/Lantern";
import { NightWindow } from "@/components/spirit/NightWindow";
import "./landing.css";

export default function Landing() {
  return (
    <div className="land">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="land-top">
        <Link className="land-brand" href="/">
          <span className="land-brand-mark" aria-hidden="true">
            <Lantern mood="idle" />
          </span>
          House Spirit
        </Link>
        <ReturnLink className="land-toplink" />
      </header>

      <main id="main">
        <section className="hero" aria-labelledby="hero-h">
          <div className="hero-copy">
            <p className="hero-kicker">A lantern for her phone</p>
            <h1 id="hero-h">The tricksters knock every day. Now she has a lantern in the window.</h1>
            <p className="hero-lede">
              House Spirit is a talking lantern on Mum&rsquo;s phone. It unmasks scam messages before she taps a link,
              reminds her about her tablets with one big Yes, and calls you when she asks. You see her day in one line.
            </p>
            <div className="hero-ctas">
              <Link className="btn btn-ember btn-lg" href="/setup">
                Set up Mum&rsquo;s phone
              </Link>
              <Link className="btn btn-night btn-lg" href="/demo">
                Try it, both screens
              </Link>
            </div>
            <p className="hero-small">Free. No accounts or passwords. Speaks English, हिंदी, ಕನ್ನಡ and Español.</p>
          </div>

          <figure className="story" aria-label="A folded paper house with a lantern in the window. A message says her bank account will be blocked. The lantern pulls off its mask: it is a trick.">
            <div className="story-house">
              <FoldedHouse trickster />
            </div>
            <div className="story-phone" aria-hidden="true">
              <div className="story-window">
                <NightWindow trick night />
                <div className="story-lantern">
                  <Lantern mood="fierce" />
                </div>
              </div>
              <div className="story-msg">
                <p className="story-from">VK-BNKALRT</p>
                <p className="story-text">Dear customer, your account will be BLOCKED today. Update KYC now: bit.ly/kyc-upd8</p>
                <svg className="story-mask" viewBox="0 0 200 90">
                  <path d="M10 30 Q30 8 70 14 Q100 20 130 14 Q170 8 190 30 Q192 62 160 72 Q130 80 112 58 Q100 46 88 58 Q70 80 40 72 Q8 62 10 30 Z" fill="#1e1828" />
                  <ellipse cx="62" cy="40" rx="20" ry="11" fill="#f6ecd9" />
                  <ellipse cx="138" cy="40" rx="20" ry="11" fill="#f6ecd9" />
                  <ellipse cx="62" cy="40" rx="7" ry="6" fill="#1e1828" />
                  <ellipse cx="138" cy="40" rx="7" ry="6" fill="#1e1828" />
                </svg>
              </div>
              <div className="story-verdict">
                <b>This is a trick.</b>
                <span>A fake bank warning. Banks never ask for KYC by text. Do not tap the link.</span>
              </div>
            </div>
            <figcaption>
              She asks <i>&ldquo;Is this a trick?&rdquo;</i> and the spirit pulls the mask off. You get a note; the message itself is never kept.
            </figcaption>
          </figure>
        </section>

        <section className="land-paper" aria-labelledby="what-h">
          <div className="land-inner">
            <h2 id="what-h" className="land-h2">
              Scary on the outside. Easy for her.
            </h2>
            <div className="feats">
              <article className="feat feat-trick">
                <h3>Tricks, unmasked</h3>
                <p>
                  She pastes a message, shares it, or reads it out. The spirit spots the fake bank, the prize, the &ldquo;grandson in trouble&rdquo;
                  and tells her, in plain words, what to do.
                </p>
              </article>
              <article className="feat">
                <h3>One tap for medicine</h3>
                <p>At each time her phone shows the tablet and says it aloud. Yes, or Later. The spirit never tells her to skip or double a dose.</p>
              </article>
              <article className="feat">
                <h3>Nothing without her yes</h3>
                <p>
                  &ldquo;Call Ravi.&rdquo; &ldquo;Play bhajans.&rdquo; &ldquo;The way to the temple.&rdquo; The spirit asks first, then opens her phone&rsquo;s
                  own call, YouTube or Maps.
                </p>
              </article>
              <article className="feat">
                <h3>Treats from you</h3>
                <p>Leave a voice note or a few words. The lantern glows until she hears it, and you see when she has.</p>
              </article>
            </div>

            <div className="fam-peek">
              <div className="fam-peek-words">
                <h2 className="land-h2">For you: her day in one line.</h2>
                <p>
                  &ldquo;Amma is well. Morning tablets taken; one trick turned away at 10:42.&rdquo; Below it, her day on one arc, and a box where
                  you can ask: <i>did she take the evening tablet?</i> The answer comes from what happened, with what it looked at.
                </p>
                <p>If a dose is missed, a trick gets close, or the house goes quiet, your phone buzzes. One tap reminds her or asks if all is well.</p>
              </div>
              <ol className="steps" aria-label="How to start">
                <li>
                  <b>Set up the house</b>
                  <span>Her name, her language, her tablets. Two minutes, on your phone.</span>
                </li>
                <li>
                  <b>Open the link on her phone</b>
                  <span>Or type 8 digits. Add it to her home screen; it opens like an app.</span>
                </li>
                <li>
                  <b>She taps the lantern and talks</b>
                  <span>Or uses the big buttons. Either works.</span>
                </li>
              </ol>
            </div>

            <div className="land-final">
              <Link className="btn btn-primary btn-lg" href="/setup">
                Set up Mum&rsquo;s phone
              </Link>
              <Link className="btn btn-ghost btn-lg" href="/demo">
                Try the sample house
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="land-foot">
        <p>
          The voice and the words she says are never kept, and neither is any message she checks. Built on the idea of{" "}
          <a href="https://github.com/SiddarthAA/maga" rel="noopener">
            Maga by Sidd
          </a>{" "}
          (MIT): a voice companion for an elder and a day view for the family. House Spirit adds the lantern that keeps tricksters
          from the door. Made with Kiro for Kiroween 2026.
        </p>
      </footer>
    </div>
  );
}
