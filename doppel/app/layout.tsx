import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IM_Fell_English, IM_Fell_English_SC, Libre_Caslon_Text } from "next/font/google";
import "./globals.css";

const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400"], variable: "--f-mono", display: "swap" });
const fell = IM_Fell_English({ subsets: ["latin"], weight: ["400"], style: ["normal", "italic"], variable: "--f-fell", display: "swap" });
const fellSc = IM_Fell_English_SC({ subsets: ["latin"], weight: ["400"], variable: "--f-fell-sc", display: "swap" });
const caslon = Libre_Caslon_Text({ subsets: ["latin"], weight: ["400", "700"], style: ["normal", "italic"], variable: "--f-caslon", display: "swap" });

// Set the haunt tier before first paint so effects never flash for people who turned them off.
const HAUNT_INIT = `try{var h=localStorage.getItem("doppel.haunt.v1");var m=function(q){return window.matchMedia&&matchMedia(q).matches};if(h!=="full"&&h!=="calm"&&h!=="off"){if(m("(prefers-reduced-motion: reduce)")||m("(prefers-contrast: more)"))h="off";else{var c=document.createElement("canvas");h=(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)||!c.getContext("webgl2")?"calm":"full"}}document.documentElement.dataset.haunt=h}catch(e){document.documentElement.dataset.haunt="calm"}`;

export const metadata: Metadata = {
  metadataBase: new URL("https://kiroween-doppel.vercel.app"),
  title: "Doppel: the twin that takes your place",
  description: "Feed it your words. It learns to be you. Then your friends have to guess which one is real.",
  applicationName: "Doppel",
  openGraph: {
    title: "Doppel",
    description: "Feed it your words. It learns to be you. Then your friends have to guess which one is real.",
    type: "website",
    images: [{ url: "/specimen/og.jpg", width: 1200, height: 630, alt: "A spirit photograph: a sitter and a faint double behind them" }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#ece3cf",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${mono.variable} ${fell.variable} ${fellSc.variable} ${caslon.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: HAUNT_INIT }} />
      </head>
      <body>
        <a href="#main" className="skip">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
