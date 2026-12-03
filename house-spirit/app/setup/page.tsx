import type { Metadata } from "next";
import { SetupWizard } from "@/components/setup/SetupWizard";
import "../family/family.css";
import "./setup.css";

export const metadata: Metadata = {
  title: "Set up · House Spirit",
  description: "Three short steps: who it is for, who you are, and her medicines. Then pair her phone.",
};

export default function SetupPage() {
  return (
    <main id="main" className="setup-page">
      <SetupWizard />
    </main>
  );
}
