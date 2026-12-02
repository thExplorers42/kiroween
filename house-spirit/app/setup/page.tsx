import type { Metadata } from "next";
import { SetupWizard } from "@/components/setup/SetupWizard";
import "../family/family.css";
import "../family/paper-day.css";
import "./setup.css";

export const metadata: Metadata = {
  title: "Set up · House Spirit",
  description: "Two short steps: who it is for, and their medicines.",
};

export default function SetupPage() {
  return (
    <main id="main">
      <SetupWizard />
    </main>
  );
}
