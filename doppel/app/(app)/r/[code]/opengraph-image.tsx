import { ImageResponse } from "next/og";
import { cleanCode, LINE, TITLE } from "@/lib/share";

const BG = "#ece3cf";
const TWIN = "#1d4e74";
const TEXT = "#1f1b16";

export const alt = "Who's real? One of these is your friend. One is their twin.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const code = cleanCode(raw);
  const [before, after] = LINE.split("their twin");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: BG,
          color: TEXT,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 120, color: TEXT }}>{TITLE}</div>
          <div style={{ display: "flex", fontSize: 48, marginTop: 32, color: TEXT }}>
            <span>{before}</span>
            <span style={{ color: TWIN }}>their twin</span>
            <span>{after}</span>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 64, color: TWIN, fontFamily: "monospace" }}>
          {code ?? ""}
        </div>
      </div>
    ),
    { ...size },
  );
}
