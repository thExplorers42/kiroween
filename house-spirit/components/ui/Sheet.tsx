"use client";

import { useEffect, useRef } from "react";

/**
 * A bottom sheet on phones and a centred dialog on wide screens. Escape and the backdrop close it (unless `locked`),
 * focus moves into it on open and returns to where it was on close, and the page behind does not scroll.
 */
export function Sheet({
  open,
  onClose,
  label,
  locked = false,
  className = "",
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  locked?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const first = el?.querySelector<HTMLElement>("[data-autofocus], button, a[href], textarea, input");
    first?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !locked) onClose();
      if (e.key === "Tab" && el) {
        const items = [...el.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], textarea, input, select")];
        if (!items.length) return;
        const a = items[0];
        const z = items[items.length - 1];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      back.current?.focus?.({ preventScroll: true });
    };
  }, [open, locked, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-back" onMouseDown={(e) => !locked && e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`sheet ${className}`} role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </div>
    </div>
  );
}
