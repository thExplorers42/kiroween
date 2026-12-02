import type { ConfirmResult } from "./doses";
import { t } from "./i18n";
import type { Lang } from "./types";

/** The spoken answer to "I took it", built from what was actually recorded. */
export function doseLine(lang: Lang, c: ConfirmResult): string {
  const d = t(lang);
  if (c.confirmed.length > 0) {
    const names = [...new Set(c.confirmed.map((s) => s.medName))].join(", ");
    return c.late ? d.tookLate(names) : d.tookAck(names);
  }
  return c.next ? d.nothingDue(c.next.medName, c.next.slot) : d.nothingDueAll;
}
