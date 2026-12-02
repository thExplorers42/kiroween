import type { Metadata } from "next";
import { SetupWizard } from "@/components/setup/SetupWizard";
import "../family/family.css";
import "./setup.css";

export const metadata: Metadata = {
  title: "Set up a house · The House Spirit",
  description: "Three short steps: who the spirit watches over, their language, and their medicines.",
};

export default function SetupPage() {
  return (
    <main id="main">
      <SetupWizard />
    </main>
  );
}
