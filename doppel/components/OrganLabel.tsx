import type { Mode } from "@/lib/types";
import type { OrganId } from "@/lib/organs";
import { organLabel } from "@/lib/labels";

/** Plate caption naming the organ that made the output next to it. Shows the offline label when mode is offline. */
export function OrganLabel({ organ, mode = "model" }: { organ: OrganId; mode?: Mode }) {
  return <span className="label">{organLabel(organ, mode)}</span>;
}
