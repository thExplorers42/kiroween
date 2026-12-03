"use client";

import { useEffect, useRef, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { Lantern } from "@/components/spirit/Lantern";
import { NightWindow } from "@/components/spirit/NightWindow";
import type { Dict } from "@/lib/i18n";
import type { TrickKind, TrickSignal, TrickVerdict } from "@/lib/guard";

export interface TrickVerdictView {
  verdict: TrickVerdict;
  kind: TrickKind | null;
  signals: TrickSignal[];
}

type Step = { kind: "input" } | { kind: "checking" } | { kind: "result"; v: TrickVerdictView; text: string } | { kind: "error"; message: string };

/**
 * "Is this a trick?" She pastes, types or reads out a message; the spirit looks behind its mask. A trick shows the
 * message with its mask falling away, one plain reason, and what to do. Nothing she pastes is kept.
 */
export function TrickSheet({
  open,
  d,
  familyName,
  initialText,
  initialVia,
  onClose,
  onCheck,
  onListen,
  onVerdict,
}: {
  open: boolean;
  d: Dict;
  familyName: string;
  initialText: string;
  initialVia: "share" | "voice" | null;
  onClose: () => void;
  /** Sends the text to /api/trick; resolves to the verdict or throws. */
  onCheck: (text: string, via: "paste" | "share" | "voice" | "type") => Promise<TrickVerdictView>;
  /** Records her reading the message aloud and resolves to the words, or null. */
  onListen: () => Promise<string | null>;
  /** Called once when a verdict is shown: the spirit says it aloud and, for a trick, the window flares. */
  onVerdict: (v: TrickVerdictView) => void;
}) {
  const [text, setText] = useState("");
  const [via, setVia] = useState<"paste" | "share" | "voice" | "type">("type");
  const [step, setStep] = useState<Step>({ kind: "input" });
  const [note, setNote] = useState("");
  const [listening, setListening] = useState(false);
  const autoRan = useRef(false);

  useEffect(() => {
    if (!open) {
      autoRan.current = false;
      return;
    }
    setText(initialText);
    setVia(initialVia ?? "type");
    setStep({ kind: "input" });
    setNote("");
  }, [open, initialText, initialVia]);

  const run = async (t: string, v: typeof via) => {
    const clean = t.trim();
    if (!clean) {
      setNote(d.trickPlaceholder);
      return;
    }
    setStep({ kind: "checking" });
    const started = Date.now();
    try {
      const res = await onCheck(clean, v);
      // A short beat behind the mask, so the answer feels considered rather than instant.
      await new Promise((r) => setTimeout(r, Math.max(0, 900 - (Date.now() - started))));
      setStep({ kind: "result", v: res, text: clean });
      onVerdict(res);
    } catch (err) {
      setStep({ kind: "error", message: err instanceof Error ? err.message : d.offline });
    }
  };

  // A message shared into the app is checked at once.
  useEffect(() => {
    if (open && initialVia === "share" && initialText && !autoRan.current) {
      autoRan.current = true;
      void run(initialText, "share");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialVia, initialText]);

  const paste = async () => {
    setNote("");
    try {
      const got = await navigator.clipboard.readText();
      if (got && got.trim()) {
        setText(got);
        setVia("paste");
        return;
      }
      setNote(d.pasteFailed);
    } catch {
      setNote(d.pasteFailed);
    }
  };

  const listen = async () => {
    setNote("");
    setListening(true);
    const words = await onListen();
    setListening(false);
    if (words) {
      setText(words);
      setVia("voice");
    }
  };

  const result = step.kind === "result" ? step.v : null;
  return (
    <Sheet open={open} onClose={onClose} label={d.isThisTrick} className={`trick-sheet${result ? ` is-${result.verdict}` : ""}`}>
      {step.kind === "input" || step.kind === "error" ? (
        <form
          className="trick-form"
          onSubmit={(e) => {
            e.preventDefault();
            void run(text, via);
          }}
        >
          <h2 className="sheet-title">{d.isThisTrick}</h2>
          <p className="sheet-lead">{d.trickHelp}</p>
          <label className="sr-only" htmlFor="trick-text">
            {d.trickPlaceholder}
          </label>
          <textarea
            id="trick-text"
            className="textarea trick-text"
            value={text}
            placeholder={d.trickPlaceholder}
            onChange={(e) => {
              setText(e.target.value);
              if (via !== "paste") setVia("type");
            }}
            rows={5}
            data-autofocus
          />
          {note ? (
            <p className="hint" role="status">
              {note}
            </p>
          ) : null}
          {step.kind === "error" ? (
            <p className="error" role="alert">
              {step.message}
            </p>
          ) : null}
          <div className="trick-tools">
            <button type="button" className="btn btn-ghost" onClick={paste}>
              <ClipIcon /> {d.paste}
            </button>
            <button type="button" className="btn btn-ghost" onClick={listen} disabled={listening} aria-live="polite">
              <MicIcon /> {listening ? d.listening : d.readItToMe}
            </button>
          </div>
          <button type="submit" className="btn btn-ember btn-lg btn-block">
            {d.check}
          </button>
          <button type="button" className="btn btn-link btn-block" onClick={onClose}>
            {d.close}
          </button>
        </form>
      ) : null}

      {step.kind === "checking" ? (
        <div className="trick-checking" role="status">
          <MaskedMessage text={text} unmasked={false} label={d.maskLabel} />
          <p className="sheet-lead">{d.checking}</p>
        </div>
      ) : null}

      {step.kind === "result" && result ? (
        <div className="trick-result" role="alert">
          {result.verdict === "trick" ? (
            <div className="trick-scene" aria-hidden="true">
              <NightWindow trick night />
              <div className="trick-scene-lantern">
                <Lantern mood="fierce" />
              </div>
            </div>
          ) : null}
          <MaskedMessage text={step.text} unmasked={result.verdict === "trick"} label={d.maskLabel} />
          <h2 className={`verdict verdict-${result.verdict}`}>
            {result.verdict === "trick" ? d.verdictTrick : result.verdict === "careful" ? d.verdictCareful : d.verdictSafe}
          </h2>
          <p className="verdict-why">
            {result.verdict === "trick"
              ? d.reason[result.kind ?? "other"]
              : result.verdict === "careful"
                ? result.signals.includes("contains_code")
                  ? d.carefulCode
                  : result.signals.includes("link")
                    ? d.carefulLink
                    : d.carefulOther
                : ""}
          </p>
          <div className="todo">
            <h3>{d.whatToDo}</h3>
            <p>{result.verdict === "trick" ? d.trickDo : result.verdict === "careful" ? d.carefulDo : d.safeDo}</p>
          </div>
          {result.verdict === "trick" ? <p className="told">{d.familyTold(familyName)}</p> : null}
          <button type="button" className="btn btn-ember btn-lg btn-block" onClick={onClose} data-autofocus>
            {result.verdict === "trick" ? d.wontShare : d.ok}
          </button>
          <button
            type="button"
            className="btn btn-link btn-block"
            onClick={() => {
              setText("");
              setVia("type");
              setStep({ kind: "input" });
            }}
          >
            {d.checkAnother}
          </button>
        </div>
      ) : null}
    </Sheet>
  );
}

/** The checked message as a card, with a carnival mask over it that falls away when the trick is exposed. */
function MaskedMessage({ text, unmasked, label }: { text: string; unmasked: boolean; label: string }) {
  return (
    <div className={`masked${unmasked ? " is-unmasked" : ""}`}>
      <p className="masked-text">{text.length > 220 ? `${text.slice(0, 220)}…` : text}</p>
      <svg className="masked-mask" viewBox="0 0 200 90" role="img" aria-label={label}>
        <path
          d="M10 30 Q30 8 70 14 Q100 20 130 14 Q170 8 190 30 Q192 62 160 72 Q130 80 112 58 Q100 46 88 58 Q70 80 40 72 Q8 62 10 30 Z"
          fill="#1e1828"
        />
        <ellipse cx="62" cy="40" rx="20" ry="11" fill="#f6ecd9" opacity="0.95" />
        <ellipse cx="138" cy="40" rx="20" ry="11" fill="#f6ecd9" opacity="0.95" />
        <ellipse cx="62" cy="40" rx="7" ry="6" fill="#1e1828" />
        <ellipse cx="138" cy="40" rx="7" ry="6" fill="#1e1828" />
        <path d="M14 30 Q0 22 4 10" stroke="#1e1828" strokeWidth="3" fill="none" />
        <path d="M186 30 Q200 22 196 10" stroke="#1e1828" strokeWidth="3" fill="none" />
      </svg>
    </div>
  );
}

function ClipIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="6" y="4" width="12" height="17" rx="2" />
      <path d="M9 4.5h6V3H9z" />
    </svg>
  );
}

export function MicIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}
