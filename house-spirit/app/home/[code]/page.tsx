import type { Metadata, Viewport } from "next";
import { ElderApp } from "@/components/elder/ElderApp";
import { normalizeCode } from "@/lib/codes";
import "../elder.css";

export const metadata: Metadata = {
  title: "House Spirit",
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#eadcbf" };

export default async function HerPhonePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ embed?: string }>;
}) {
  const { code } = await params;
  const { embed } = await searchParams;
  return <ElderApp code={normalizeCode(code) ?? code} embedded={embed === "1"} />;
}
