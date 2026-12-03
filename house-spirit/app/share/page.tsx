import type { Metadata } from "next";
import { PhoneRedirect } from "@/components/elder/PhoneRedirect";

export const metadata: Metadata = { title: "Check a message · House Spirit", robots: { index: false } };

/** The installed app's share target (public/manifest.webmanifest): Share a worrying text to House Spirit. */
export default function SharePage() {
  return <PhoneRedirect share />;
}
