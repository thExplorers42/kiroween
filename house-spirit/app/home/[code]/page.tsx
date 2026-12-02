import type { Metadata } from "next";
import { Device } from "@/components/machine/Device";
import { normalizeCode } from "@/lib/codes";
import "../elder.css";

export const metadata: Metadata = {
  title: "House Spirit",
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
