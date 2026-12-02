"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A settings card that folds open like paper (family.css `.fold`). The body stays mounted while closed, so
 * unsaved form state survives. A link to an id inside it (for example `#meds-editor`) opens it.
 * `autoOpen` opens it once, unless the person has already used the summary.
 */
export function Disclosure({
  id,
  title,
  children,
  defaultOpen = false,
  autoOpen = false,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  autoOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const touched = useRef(false);
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (autoOpen && !touched.current) setOpen(true);
  }, [autoOpen]);

  useEffect(() => {
    const check = () => {
      const hash = decodeURIComponent(window.location.hash.slice(1));
      if (!hash) return;
      const el = document.getElementById(hash);
      if (el && ref.current?.contains(el)) setOpen(true);
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);

  return (
    <details
      ref={ref}
      id={id}
      className="card fold"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary
        className="fold-summary"
        onClick={() => {
          touched.current = true;
        }}
      >
        <span className="fold-title">{title}</span>
        <svg className="fold-chevron" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}
