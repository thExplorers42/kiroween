import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";

const body = Nunito({ subsets: ["latin"], weight: ["600", "700", "800", "900"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: "House Spirit",
  description: "Know Mum's day is going well. Medicine reminders on her kitchen tablet, and a word to you if a dose is missed or the house goes quiet.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
  openGraph: {
    title: "House Spirit",
    description: "Know Mum's day is going well.",
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#eadcbf",
};

/* Runs before first paint so the effects tier never flashes. Stored choice wins; otherwise off when the person asked
   for less motion or more contrast, or the device is low-power (haunted-ui section 3). Mirrors HAUNT_KEY. */
const HAUNT_SCRIPT = `(function(){var d=document.documentElement,s=null;try{try{s=localStorage.getItem("hs:haunt")}catch(e){}if(s!=="full"&&s!=="calm"&&s!=="off"){var m=function(q){return!!(window.matchMedia&&window.matchMedia(q).matches)};s=m("(prefers-reduced-motion: reduce)")||m("(prefers-contrast: more)")||(navigator.hardwareConcurrency||8)<=4?"off":"full"}}catch(e){s="off"}d.dataset.haunt=s})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={body.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: HAUNT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
