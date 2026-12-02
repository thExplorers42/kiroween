import Link from "next/link";
import { HeroMachine } from "@/components/landing/HeroMachine";
import { SPIRIT_CUT_CREDITS, SpiritCut } from "@/components/paper/SpiritCut";
import { ReturnLink } from "@/components/landing/ReturnLink";
import { SPIRITS } from "@/lib/spirits";
import { LANGS } from "@/lib/types";
import "./landing.css";

const LORE_SOURCE: Record<string, { label: string; href: string }> = {
  en: { label: "Hob and brownie, northern English and Scottish folklore", href: "https://en.wikipedia.org/wiki/Brownie_(folklore)" },
  hi: { label: "Inspired by the household guardian traditions of India, not a deity", href: "https://en.wikipedia.org/wiki/Kuladevata" },
  es: { label: "Duende, from \"dueño de casa\", owner of the house (RAE)", href: "https://dle.rae.es/duende" },
  pl: { label: "Domowik, the Slavic domovoi (Britannica)", href: "https://www.britannica.com/topic/domovoy" },
};

export default function Landing() {
  return (
    <main className="landing">
      <section className="hero">
        <div className="hero-copy">
          <p className="hero-kicker">The House Spirit</p>
          <h1>In old stories, every home had a spirit that kept watch.</h1>
          <p className="hero-sub">
            We brought one back, inside the machine your grandmother already knows how to use. It reminds her about her medicines in her
            own language, plays your messages when the red light blinks, and tells you if the house goes too quiet.
          </p>
          <div className="hero-ctas">
            <Link className="cta cta-main" href="/demo">
              Try the demo house
            </Link>
            <Link className="cta cta-ghost" href="/setup">
              Set it up for your family
            </Link>
          </div>
          <ReturnLink />
        </div>
        <div className="hero-machine">
          <HeroMachine />
        </div>
      </section>

      <section className="who">
        <h2>For elders who live alone, and the family who lives far away.</h2>
        <div className="stats">
          <a className="stat" href="https://www.acl.gov/sites/default/files/Profile%20of%20OA/ACL_ProfileOlderAmericans2023_508.pdf">
            <strong>28%</strong>
            <span>of Americans 65 and over live alone. For women over 75 it is 42%.</span>
            <small>ACL, Profile of Older Americans, 2023</small>
          </a>
          <a
            className="stat"
            href="https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/ageing/articles/profileoftheolderpopulationlivinginenglandandwalesin2021andchangessince2011/2023-04-03"
          >
            <strong>3.3 million</strong>
            <span>people 65 and over live alone in England and Wales, 30.1% of that age group.</span>
            <small>ONS, Census 2021</small>
          </a>
          <a className="stat" href="https://www.who.int/news/item/30-06-2025-social-connection-linked-to-improved-heath-and-reduced-risk-of-early-death">
            <strong>1 in 3</strong>
            <span>older adults may be affected by social isolation.</span>
            <small>WHO Commission on Social Connection, 2025</small>
          </a>
        </div>
      </section>

      <section className="how">
        <div className="how-step">
          <span className="how-n">1</span>
          <h3>On the kitchen counter</h3>
          <p>
            An old tablet becomes an answering machine and kitchen radio. The dial picks the language. The red light means a message is
            waiting. One big button: talk, or &ldquo;I took it&rdquo;.
          </p>
        </div>
        <div className="how-step">
          <span className="how-n">2</span>
          <h3>It listens for life, not words</h3>
          <p>
            The machine counts seconds of voice in the room each minute. The count leaves the device. The sound does not. Nothing from the
            house is recorded or stored.
          </p>
        </div>
        <div className="how-step">
          <span className="how-n">3</span>
          <h3>On your phone</h3>
          <p>
            You see today&rsquo;s doses, the last voice heard and an hour-by-hour strip. If a dose is missed or the house goes quiet, your
            phone gets a notification. You leave a voice message; the light starts blinking.
          </p>
        </div>
      </section>

      <section className="stations">
        <h2>Four stations, four spirits</h2>
        <p className="section-sub">Each language on the dial has its own household spirit from that culture&rsquo;s folklore.</p>
        <div className="station-cards">
          {LANGS.map((l) => (
            <article key={l} className="station-card" lang={l}>
              <SpiritCut lang={l} className="sc-art" rise />
              <p className="sc-freq">{SPIRITS[l].frequency} FM · {SPIRITS[l].station}</p>
              <h3>{SPIRITS[l].name}</h3>
              <p className="sc-lore">{SPIRITS[l].lore}</p>
              <p className="sc-cut" lang="en">
                Cut as {SPIRIT_CUT_CREDITS[l].tradition.toLowerCase().startsWith("wycinanka") ? "a " : ""}
                {SPIRIT_CUT_CREDITS[l].tradition}, {SPIRIT_CUT_CREDITS[l].origin}.
              </p>
              <a className="sc-src" href={LORE_SOURCE[l].href} lang="en">
                {LORE_SOURCE[l].label}
              </a>
            </article>
          ))}
        </div>
      </section>

      <section className="rules">
        <h2>Rules you can read</h2>
        <p className="section-sub">No black box. The family sees these sentences and changes the numbers.</p>
        <ul>
          <li>Tell me if no voice is heard for <b>4 hours</b> between <b>8:00</b> and <b>21:00</b>.</li>
          <li>Tell me if a dose is not confirmed <b>60 minutes</b> after its time.</li>
          <li>Tell me at once if she says &ldquo;help&rdquo; or &ldquo;I fell&rdquo;, in any of the four languages.</li>
          <li>Tell me if the machine stops checking in for 45 minutes while she is usually awake.</li>
        </ul>
      </section>

      <section className="limits">
        <div>
          <h3>What is stored</h3>
          <p>Doses taken, seconds of voice per minute, how many chats happened, and the messages the family leaves.</p>
        </div>
        <div>
          <h3>What is never stored</h3>
          <p>No recordings from the house. No conversation text. Speech is sent once to be understood, then dropped.</p>
        </div>
        <div>
          <h3>What it is not</h3>
          <p>Not a medical device. Reminders do not replace a carer, a doctor or emergency services.</p>
        </div>
      </section>

      <footer className="foot">
        <p>
          Made for Kiroween 2026 with <a href="https://kiro.dev">Kiro</a>: specs, steering per language, hooks and a custom agent live in{" "}
          <a href="https://github.com/thExplorers42/house-spirit/tree/main/.kiro">.kiro</a>.
        </p>
        <p>
          <a href="https://github.com/thExplorers42/house-spirit">Source on GitHub</a> · <a href="https://github.com/thExplorers42/house-spirit/blob/main/docs/PAPERCUT_TRADITIONS.md">Paper-cutting traditions and credits</a> · <Link href="/pair">Pair a kitchen device</Link>
        </p>
      </footer>
    </main>
  );
}
