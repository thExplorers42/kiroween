import type { Metadata, Viewport } from "next";
import { PairPad } from "./PairPad";
import "./pair.css";

export const metadata: Metadata = {
  title: "Kitchen tablet · House Spirit",
  description: "Type the pairing code from the family phone to connect the kitchen tablet.",
};

export const viewport: Viewport = {
  themeColor: "#eadcbf",
};

export default function PairPage() {
  return (
    <main id="main" className="pair-page">
      <PairPad />
    </main>
  );
}
