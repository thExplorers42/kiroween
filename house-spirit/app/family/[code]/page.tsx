import type { Metadata } from "next";
import { FamilyApp } from "@/components/family/FamilyApp";
import "../family.css";

export const metadata: Metadata = {
  title: "Today · House Spirit",
  robots: { index: false, follow: false },
};

export default async function FamilyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const clean = decodeURIComponent(code).toUpperCase().replace(/[^A-Z0-9]/g, "");
  return <FamilyApp code={clean} />;
}
