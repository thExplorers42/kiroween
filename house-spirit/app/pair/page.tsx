import type { Metadata, Viewport } from "next";
import { PairPad } from "./PairPad";
import "./pair.css";

export const metadata: Metadata = {
  title: "Pair the machine · The House Spirit",
  description: "Enter the 8-character code to turn this tablet into the kitchen machine.",
};

export const viewport: Viewport = {
  themeColor: "#141017",
};

export default function PairPage() {
  return (
    <main id="main" className="pair-page">
      <PairPad />
    </main>
  );
}
