import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Instrument_Serif } from "next/font/google";
import { RegisterWorker } from "@/components/pwa";
import "./globals.css";

const sans = Instrument_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--f-sans", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: ["400"], style: ["italic"], variable: "--f-serif", display: "swap" });

const DESC = "Doppel learns how you text. Your friends ask a question, you and your twin both answer, and they guess which one is really you.";

export const metadata: Metadata = {
  metadataBase: new URL("https://kiroween-doppel.vercel.app"),
  title: "Doppel: which one is really you?",
  description: DESC,
  applicationName: "Doppel",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Doppel: which one is really you?",
    description: DESC,
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#f6f3ee",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`}>
      <body>
        <RegisterWorker />
        <a href="#main" className="skip">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
