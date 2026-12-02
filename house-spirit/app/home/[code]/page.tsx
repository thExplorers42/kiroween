import type { Metadata } from "next";
import { Device } from "@/components/machine/Device";
import { normalizeCode } from "@/lib/codes";
import "../home.css";
import "@/components/stage/stage.css";

export const metadata: Metadata = {
  title: "The House Spirit · kitchen machine",
  robots: { index: false },
};

export default async function HomeDevicePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ embed?: string }>;
}) {
  const { code } = await params;
  const { embed } = await searchParams;
  return <Device code={normalizeCode(code) ?? code} embedded={embed === "1"} />;
}
