"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Lantern } from "@/components/spirit/Lantern";
import { rememberPhoneCode } from "@/lib/client/format";

/** Pairing codes are 8 digits (lib/codes.ts). The keypad is a plain number pad, laid out like a phone's. */
const PAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const LEN = 8;

type Check =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "found"; name: string }
  | { kind: "missing" }
  | { kind: "error"; message: string };

/**
 * New codes are digits only. Houses made before numeric codes have letter-and-number codes; those still work
 * when they arrive in a link (?code=) or are typed on a hardware keyboard, so letters are not thrown away here.
 */
function clean(raw: string): { code: string; dropped: boolean } {
  const up = raw.toUpperCase().replace(/[\s-]/g, "");
  const code = up.replace(/[^A-Z0-9]/g, "").slice(0, LEN);
  return { code, dropped: code.length < Math.min(up.length, LEN) };
}

export function PairPad() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [check, setCheck] = useState<Check>({ kind: "idle" });
  const [typedNote, setTypedNote] = useState(false);
  const lastChecked = useRef("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("code");
    if (q) setCode(clean(q).code);
  }, []);

  const verify = useCallback(
    async (c: string) => {
      lastChecked.current = c;
      setCheck({ kind: "checking" });
      try {
        const res = await fetch(`/api/household/${c}`, { cache: "no-store" });
        if (lastChecked.current !== c) return;
        if (res.status === 404) {
          setCheck({ kind: "missing" });
          return;
        }
        if (!res.ok) throw new Error();
        const data = await res.json();
        setCheck({ kind: "found", name: data?.house?.elderName ?? "" });
        rememberPhoneCode(c);
        router.replace(`/home/${c}`);
      } catch {
        if (lastChecked.current !== c) return;
        setCheck({ kind: "error", message: "No internet. Check the Wi-Fi and try again." });
      }
    },
    [router],
  );

  // Check automatically once all 8 characters are in.
  useEffect(() => {
    if (code.length === LEN && lastChecked.current !== code) void verify(code);
    if (code.length < LEN) {
      lastChecked.current = "";
      setCheck((c) => (c.kind === "idle" ? c : { kind: "idle" }));
    }
  }, [code, verify]);

  const press = (ch: string) => setCode((c) => (c.length < LEN ? c + ch : c));
  const del = () => setCode((c) => c.slice(0, -1));
  const clear = () => setCode("");

  const cells = Array.from({ length: LEN }, (_, i) => code[i] ?? "");
  const busy = check.kind === "checking" || check.kind === "found";

  let status = "";
  if (check.kind === "checking") status = "Looking for the house";
  else if (check.kind === "found") status = check.name ? `Found ${check.name}'s house. Lighting the lantern…` : "Found it. Lighting the lantern…";
  else if (check.kind === "missing") status = "No house has that code. Check the numbers on the family phone.";
  else if (check.kind === "error") status = check.message;
  else if (code.length === 0) status = "The family phone shows them on the last step of setup.";
  else status = `${LEN - code.length} more ${LEN - code.length === 1 ? "number" : "numbers"} to go.`;

  return (
    <div className="pair">
      <header className="pair-head">
        <a className="pair-brand" href="/" aria-label="House Spirit home">
          <span className="pair-lantern" aria-hidden="true">
            <Lantern mood={check.kind === "found" ? "happy" : check.kind === "missing" ? "worried" : "idle"} />
          </span>
        </a>
        <h1 className="pair-title">Bring the spirit to this phone</h1>
        <p className="pair-sub">Type the 8 numbers shown on the family phone.</p>
      </header>

      <div className={`lcd${check.kind === "missing" ? " lcd-bad" : ""}`} aria-hidden="true">
        {cells.map((ch, i) => (
          <span key={i} className={`lcd-cell${i === code.length && !busy ? " lcd-cursor" : ""}${i === 4 ? " lcd-gap" : ""}`}>
            {ch || "_"}
          </span>
        ))}
      </div>
      <p className={`pair-status pair-status-${check.kind}`} role="status" aria-live="polite">
        {status}
      </p>

      <div className="keypad" role="group" aria-label="Code keypad">
        {PAD.map((ch) => (
          <button
            key={ch}
            type="button"
            className="key"
            onClick={() => press(ch)}
            disabled={busy || code.length >= LEN}
            aria-label={ch}
          >
            {ch}
          </button>
        ))}
        <button type="button" className="key key-soft key-clear" onClick={clear} disabled={busy || code.length === 0}>
          Clear
        </button>
        <button type="button" className="key" onClick={() => press("0")} disabled={busy || code.length >= LEN} aria-label="0">
          0
        </button>
        <button type="button" className="key key-wide key-soft" onClick={del} disabled={busy || code.length === 0} aria-label="Delete last number">
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path d="M9 5h11v14H9l-6-7z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            <path d="M12.5 9.5l5 5M17.5 9.5l-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          Delete
        </button>
      </div>

      <form
        className="pair-type"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === LEN) void verify(code);
        }}
      >
        <label htmlFor="pair-input" className="pair-label">
          Or type it with the keyboard
        </label>
        <div className="pair-row">
          <input
            id="pair-input"
            className="pair-input"
            value={code.length > 4 ? `${code.slice(0, 4)} ${code.slice(4)}` : code}
            onChange={(e) => {
              const { code: c, dropped } = clean(e.target.value);
              setTypedNote(dropped);
              setCode(c);
            }}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            inputMode="numeric"
            maxLength={LEN + 3}
            placeholder="0000 0000"
            aria-describedby="pair-hint"
          />
          <button type="submit" className="pair-go" disabled={code.length < LEN || busy}>
            Open
          </button>
        </div>
        <p id="pair-hint" className="pair-hint">
          {typedNote ? "The code is 8 numbers. Check it and try again." : "8 numbers, like 4821 7730."}
        </p>
      </form>

      <p className="pair-new">
        No numbers yet? <a href="/setup">Set up the house</a> on a family member&rsquo;s phone first. It makes them.
      </p>
    </div>
  );
}
