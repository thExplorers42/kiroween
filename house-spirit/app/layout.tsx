import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Fraunces } from "next/font/google";
import "./globals.css";
import "../components/paper/paper.css";

/* Atkinson Hyperlegible was drawn for low-vision readers: every word she reads is set in it. Fraunces is the one
   display face, used for greetings and headlines only (haunted-ui: one face for content, one with character). */
const body = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-body", display: "swap" });
const display = Fraunces({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  title: "House Spirit",
  description:
    "A lantern spirit for your mum's phone. She talks to it in her own language; it reminds her about her tablets, turns away scam messages, calls you for her, and tells you when something is off.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
  openGraph: {
    title: "House Spirit",
    description: "A lantern spirit for your mum's phone. It keeps the tricksters away.",
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#15111c",
};

/* Runs before first paint so the effects tier never flashes. Stored choice wins; otherwise off when the person asked
   for less motion or more contrast (haunted-ui section 3). */
const HAUNT_SCRIPT = `(function(){var d=document.documentElement,s=null;try{try{s=localStorage.getItem("hs:haunt")}catch(e){}if(s!=="full"&&s!=="calm"&&s!=="off"){var m=function(q){return!!(window.matchMedia&&window.matchMedia(q).matches)};s=m("(prefers-reduced-motion: reduce)")||m("(prefers-contrast: more)")?"off":"full"}}catch(e){s="off"}d.dataset.haunt=s})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: HAUNT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
