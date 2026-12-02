/**
 * Dev-only lab for the four spirit portraits (components/paper/SpiritCut.tsx). 404 in production.
 * Shows each cut at 320, 200 and 120 px on the light and dark page, with its credit line.
 * ?haunt=full|calm|off sets html[data-haunt]; "Replay" remounts the cuts so the rise plays again.
 */
import { notFound } from "next/navigation";
import { SPIRIT_CUT_CREDITS, SpiritCut } from "@/components/paper/SpiritCut";
import { LANGS } from "@/lib/types";
import { SPIRITS } from "@/lib/spirits";

export const dynamic = "force-dynamic";

const HAUNTS = ["full", "calm", "off"] as const;

export default async function CutsLab({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const sp = await searchParams;
  const haunt = HAUNTS.find((h) => h === sp.haunt) ?? "full";
  const run = Number(sp.run ?? 0) || 0;
  const link = (h: string, r = run) => `/cuts-lab?haunt=${h}&run=${r}`;

  return (
    <main style={{ padding: "24px 16px 64px", maxWidth: 1400, margin: "0 auto", fontFamily: "Georgia, 'Times New Roman', serif" }}>
      <script dangerouslySetInnerHTML={{ __html: `document.documentElement.dataset.haunt=${JSON.stringify(haunt)};` }} />
      <h1 style={{ fontSize: 28, margin: "0 0 4px" }}>Spirit cuts lab</h1>
      <p style={{ margin: "0 0 16px", opacity: 0.8 }}>
        Haunt:{" "}
        {HAUNTS.map((h) => (
          <a key={h} href={link(h)} style={{ marginRight: 12, fontWeight: h === haunt ? 700 : 400 }}>
            {h}
          </a>
        ))}
        <a href={link(haunt, run + 1)}>Replay the rise</a>
      </p>

      <section key={run} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 24 }}>
        {LANGS.map((lang) => (
          <figure key={lang} style={{ margin: 0 }}>
            <div style={{ maxWidth: 320 }}>
              <SpiritCut lang={lang} rise />
            </div>
            <figcaption style={{ marginTop: 8, fontSize: 15, lineHeight: 1.45 }}>
              <strong>
                {SPIRITS[lang].frequency} {SPIRITS[lang].station}: {SPIRITS[lang].name}
              </strong>
              <br />
              {SPIRIT_CUT_CREDITS[lang].tradition}. {SPIRIT_CUT_CREDITS[lang].origin}.
              <br />
              <span style={{ opacity: 0.75 }}>{SPIRIT_CUT_CREDITS[lang].credit}</span>
            </figcaption>
          </figure>
        ))}
      </section>

      <h2 style={{ fontSize: 20, margin: "40px 0 12px" }}>Small sizes</h2>
      {[
        ["#f4eee3", "light page"],
        ["#141017", "dark page"],
      ].map(([bg, label]) => (
        <div key={bg} style={{ background: bg, padding: 16, borderRadius: 8, marginBottom: 16 }}>
          <p style={{ margin: "0 0 8px", color: bg === "#141017" ? "#f3ece0" : "#1f1a24" }}>{label}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-end" }}>
            {LANGS.flatMap((lang) =>
              [200, 120].map((w) => (
                <div key={`${lang}-${w}`} style={{ width: w }}>
                  <SpiritCut lang={lang} />
                </div>
              )),
            )}
          </div>
        </div>
      ))}
    </main>
  );
}
