import type { Metadata } from "next";
import { DemoSplit } from "@/components/landing/DemoSplit";
import "./demo.css";

export const metadata: Metadata = {
  title: "Both screens · House Spirit",
  description: "Her phone and your view of a sample house, side by side.",
};

export default function DemoPage() {
  return <DemoSplit />;
}
