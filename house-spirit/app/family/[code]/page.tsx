import type { Metadata } from "next";
import { FamilyDashboard } from "@/components/family/FamilyDashboard";
import "../family.css";
import "../paper-day.css";

export const metadata: Metadata = {
  title: "Today · House Spirit",
  robots: { index: false, follow: false },
};

export default async function FamilyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const clean = decodeURIComponent(code).toUpperCase().replace(/[^A-Z0-9]/g, "");
  return <FamilyDashboard code={clean} />;
}
