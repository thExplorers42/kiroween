import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Fraunces, VT323 } from "next/font/google";
import "./globals.css";

const body = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-body", display: "swap" });
const display = Fraunces({ subsets: ["latin"], variable: "--font-display", display: "swap", axes: ["SOFT", "WONK", "opsz"] });
const lcd = VT323({ subsets: ["latin"], weight: "400", variable: "--font-lcd", display: "swap" });

export const metadata: Metadata = {
  title: "The House Spirit",
  description:
    "A household spirit from folklore, back inside the answering machine your grandmother already knows. Medicine reminders in her language, and a quiet word to the family if the house goes silent.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
  openGraph: {
    title: "The House Spirit",
    description: "In old stories, every home had a spirit that kept watch. We brought one back.",
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4eee3" },
    { media: "(prefers-color-scheme: dark)", color: "#141017" },
  ],
};

/* Runs before first paint so the effects tier never flashes. Stored choice wins; otherwise off when the person asked
   for less motion or more contrast, or the device is low-power (haunted-ui section 3). Mirrors HAUNT_KEY. */
const HAUNT_SCRIPT = `(function(){var d=document.documentElement,s=null;try{try{s=localStorage.getItem("hs:haunt")}catch(e){}if(s!=="full"&&s!=="calm"&&s!=="off"){var m=function(q){return!!(window.matchMedia&&window.matchMedia(q).matches)};s=m("(prefers-reduced-motion: reduce)")||m("(prefers-contrast: more)")||(navigator.hardwareConcurrency||8)<=4?"off":"full"}}catch(e){s="off"}d.dataset.haunt=s})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${lcd.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: HAUNT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
