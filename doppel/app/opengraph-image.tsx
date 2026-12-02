import { ImageResponse } from "next/og";

export const alt = "Doppel: which one is really you?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#f6f3ee", color: "#111" }}>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700 }}>Doppel</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", fontSize: 100, fontWeight: 700, letterSpacing: -4, lineHeight: 1 }}>Which one is really you?</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", alignSelf: "flex-start", background: "#111", color: "#fff", borderRadius: 28, padding: "16px 24px", fontSize: 32 }}>dancing in the moonlight, every single time</div>
            <div style={{ display: "flex", alignSelf: "flex-start", background: "#e9eeff", color: "#0c2a8a", borderRadius: 28, padding: "16px 24px", fontSize: 32 }}>mr brightside obviously, i&apos;m genuinely unwell at the chorus</div>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#2f5bff" }}>Your friends guess. Your twin tries to fool them.</div>
      </div>
    ),
    { ...size },
  );
}
