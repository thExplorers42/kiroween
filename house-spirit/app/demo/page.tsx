import type { Metadata } from "next";
import { DemoSplit } from "@/components/landing/DemoSplit";
import "./demo.css";

export const metadata: Metadata = {
  title: "The House Spirit · demo house",
  description: "Both sides of The House Spirit at once: the kitchen machine and the family dashboard.",
};

export default function DemoPage() {
  return <DemoSplit />;
}
