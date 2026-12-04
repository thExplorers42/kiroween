import type { Metadata, Viewport } from "next";
import { PairPad } from "./PairPad";
import "./pair.css";

export const metadata: Metadata = {
  title: "Pair her phone · House Spirit",
  description: "Type the 8 numbers from the family phone to bring the house spirit to this phone.",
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
