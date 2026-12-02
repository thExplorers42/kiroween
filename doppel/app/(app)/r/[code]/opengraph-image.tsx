import { ImageResponse } from "next/og";
import { cleanCode } from "@/lib/share";

export const alt = "Is it really them? One answer is your friend. One is their twin.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The card a group chat shows when someone drops a room link. */
export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const code = cleanCode(raw);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#f6f3ee", color: "#111" }}>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700 }}>Doppel</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 700, letterSpacing: -4, lineHeight: 1 }}>Which one is really me?</div>
          <div style={{ display: "flex", gap: 20 }}>
            <div style={{ display: "flex", background: "#111", color: "#fff", borderRadius: 28, padding: "18px 26px", fontSize: 34 }}>Ask me anything</div>
            <div style={{ display: "flex", background: "#e9eeff", color: "#0c2a8a", borderRadius: 28, padding: "18px 26px", fontSize: 34 }}>then guess which answer is mine</div>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#2f5bff" }}>{code ? `Room ${code}` : "Play a round"}</div>
      </div>
    ),
    { ...size },
  );
}
