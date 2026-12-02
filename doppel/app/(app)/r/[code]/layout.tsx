import type { Metadata } from "next";
import { getRoom } from "@/lib/server/rooms";
import { cleanCode } from "@/lib/share";

/** The group-chat unfurl names the host: "Is it really Jo?". Falls back to the generic title. */
export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const code = cleanCode((await params).code);
  if (!code) return {};
  try {
    const room = await getRoom(code);
    const host = room.hostName?.trim();
    if (!host) return {};
    const title = `Is it really ${host}?`;
    const description = `${host} made a twin that texts like them. Ask ${host} anything, two answers come back, pick the real one.`;
    return { title, description, openGraph: { title, description }, twitter: { title, description } };
  } catch {
    return {};
  }
}

export default function RoomLayout({ children }: { children: React.ReactNode }) {
  return children;
}
