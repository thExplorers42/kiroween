import { notFound } from "next/navigation";
import DioramaLab from "@/components/diorama/DioramaLab";

export const dynamic = "force-dynamic";

/** Dev-only test page for the house diorama: every state side by side, with controls. */
export default async function DioramaLabPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return <DioramaLab capture={one(sp.capture)} grid={one(sp.grid)} />;
}
