import type { Metadata } from "next";
import { DemoSplit } from "@/components/landing/DemoSplit";
import "./demo.css";

export const metadata: Metadata = {
  title: "Both screens · House Spirit",
  description: "The kitchen tablet and the family phone, side by side.",
};

export default function DemoPage() {
  return <DemoSplit />;
}
