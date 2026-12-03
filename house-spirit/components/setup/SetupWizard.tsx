"use client";

import { useEffect, useRef, useState } from "react";
import { LANGS, type Lang, RELATIONS, type Relation } from "@/lib/types";
import { possessive, rememberLastCode } from "@/lib/client/format";
import { fromDrafts, MedRows, validateMeds, type MedDraft } from "@/components/family/MedRows";
import { DeviceLink } from "@/components/family/DeviceLink";
import { Lantern } from "@/components/spirit/Lantern";

const LANG_NAMES: Record<Lang, string> = { en: "English", hi: "हिन्दी (Hindi)", kn: "ಕನ್ನಡ (Kannada)", es: "Español (Spanish)" };
const PHONE_RE = /^\+?[\d\s().-]{6,}$/;

type Step = 1 | 2 | 3;
const STEPS = 3;
const DRAFT_KEY = "hs:setup-draft";

/**
 * Setting up a house, on the family member's phone: about her, about you, her medicines. The last step creates the
 * house (the server makes both codes) and then waits on screen until her phone is paired and the lantern is lit.
 */
export function SetupWizard() {
  const [step, setStep] = useState<Step>(1);
  const [elderName, setElderName] = useState("");
  const [lang, setLang] = useState<Lang>("en");
  const [phone, setPhone] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [relation, setRelation] = useState<Relation>("son");
  const [familyPhone, setFamilyPhone] = useState("");
  const [meds, setMeds] = useState<MedDraft[]>(() => [{ key: "first", name: "", doseLabel: "", times: ["08:00"], active: true }]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [medErrors, setMedErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ code: string; deviceCode: string } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const restored = useRef(false);

  // Keep the draft through a refresh or the browser's Back button (sessionStorage only, cleared once created).
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
      if (d) {
        setElderName(d.elderName ?? "");
        if (LANGS.includes(d.lang)) setLang(d.lang);
        setPhone(d.phone ?? "");
        setFamilyName(d.familyName ?? "");
        if (RELATIONS.includes(d.relation)) setRelation(d.relation);
        setFamilyPhone(d.familyPhone ?? "");
        if (Array.isArray(d.meds) && d.meds.length) setMeds(d.meds);
        const s = window.history.state?.hsStep;
        if ((s === 2 || s === 3) && d.elderName) setStep(s === 3 && d.familyName ? 3 : 2);
      }
    } catch {}
    restored.current = true;
    const onPop = (e: PopStateEvent) => {
      const s = e.state?.hsStep;
      setStep(s === 2 || s === 3 ? s : 1);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    if (!restored.current || created) return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ elderName, lang, phone, familyName, relation, familyPhone, meds }));
    } catch {}
  }, [elderName, lang, phone, familyName, relation, familyPhone, meds, created]);

  // Move focus to the new step's heading so screen readers hear where they are.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step, created]);

  const elder = elderName.trim();
  const her = elder ? possessive(elder) : "her";

  const go = (s: Step) => {
    try {
      window.history.pushState({ ...(window.history.state ?? {}), hsStep: s }, "");
    } catch {}
    setStep(s);
  };

  const next = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (step === 1) {
      if (!elder) errs.elderName = "Add the name the spirit should greet her by.";
      if (phone.trim() && !PHONE_RE.test(phone.trim())) errs.phone = "That does not look like a phone number. Use digits, or leave it empty.";
    } else if (step === 2) {
      if (!familyName.trim()) errs.familyName = "Add your first name, so she knows who the notes are from.";
      if (familyPhone.trim() && !PHONE_RE.test(familyPhone.trim())) errs.familyPhone = "That does not look like a phone number. Use digits, or leave it empty.";
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (step < 3) go((step + 1) as Step);
    else void create();
  };

  // A row left completely blank (no name, no dose) counts as skipped, not as an error.
  const filled = meds.filter((m) => m.name.trim() || m.doseLabel.trim());
  const create = async () => {
    const errs = validateMeds(filled);
    setMedErrors(errs);
    if (Object.keys(errs).length > 0) {
      setSubmitError("A medicine needs a name and a time. Fix it or remove it.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      let tz = "UTC";
      try {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      } catch {
        /* keep UTC */
      }
      const res = await fetch("/api/household", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          elderName: elder,
          familyName: familyName.trim(),
          familyRelation: relation,
          familyPhone: familyPhone.trim(),
          phone: phone.trim(),
          lang,
          tz,
          meds: fromDrafts(filled),
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.code) throw new Error(body?.error || "Could not create the house. Try again.");
      rememberLastCode(body.code);
      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {}
      setCreated({ code: body.code, deviceCode: body.deviceCode ?? body.code });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not create the house. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (created) return <Done elder={elder} code={created.code} deviceCode={created.deviceCode} headingRef={headingRef} />;

  const titles: Record<Step, string> = {
    1: "Who is the spirit for?",
    2: "And who are you?",
    3: `${elder ? possessive(elder) : "Her"} medicines`,
  };

  return (
    <div className="setup">
      <header className="setup-head">
        <a className="setup-brand" href="/">
          <span className="setup-mark" aria-hidden="true">
            <Lantern mood="idle" />
          </span>
          House Spirit
        </a>
        <p className="setup-progress" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <span key={n} className={`setup-pip${n <= step ? " is-on" : ""}`} />
          ))}
        </p>
      </header>

      <form className="card setup-card" onSubmit={next} noValidate aria-labelledby="step-title">
        <p className="setup-step">
          Step {step} of {STEPS}
        </p>
        <h1 id="step-title" ref={headingRef} tabIndex={-1}>
          {titles[step]}
        </h1>

        {step === 1 && (
          <div className="setup-fields">
            <Field id="elder" label="What you call her" error={errors.elderName} hint="The spirit says “Good morning, Amma”. A first name works too.">
              <input
                id="elder"
                className="input"
                value={elderName}
                maxLength={40}
                autoComplete="off"
                placeholder="Amma"
                aria-invalid={errors.elderName ? true : undefined}
                aria-describedby="elder-note"
                onChange={(e) => setElderName(e.target.value)}
              />
            </Field>
            <Field id="lang" label="The language the spirit speaks with her">
              <select id="lang" className="input" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
                {LANGS.map((l) => (
                  <option key={l} value={l}>
                    {LANG_NAMES[l]}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="phone" label={`${elder ? possessive(elder) : "Her"} phone number (optional)`} error={errors.phone} hint="So you can call her in one tap from your view if a dose is missed.">
              <input
                id="phone"
                className="input"
                type="tel"
                inputMode="tel"
                maxLength={24}
                autoComplete="off"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={errors.phone ? true : undefined}
                aria-describedby="phone-note"
              />
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="setup-fields">
            <Field id="family" label="Your first name" error={errors.familyName}>
              <input
                id="family"
                className="input"
                value={familyName}
                maxLength={40}
                autoComplete="given-name"
                placeholder="Ravi"
                aria-invalid={errors.familyName ? true : undefined}
                aria-describedby="family-note"
                onChange={(e) => setFamilyName(e.target.value)}
              />
            </Field>
            <Field id="relation" label={`You are ${her}`}>
              <select id="relation" className="input" value={relation} onChange={(e) => setRelation(e.target.value as Relation)}>
                {RELATIONS.map((r) => (
                  <option key={r} value={r}>
                    {r === "family" ? "family member" : r}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              id="fphone"
              label="Your phone number"
              error={errors.familyPhone}
              hint={`When ${elder || "she"} says “call ${familyName.trim() || "Ravi"}”, the spirit asks “Shall I call?” and dials this. You can add more people later.`}
            >
              <input
                id="fphone"
                className="input"
                type="tel"
                inputMode="tel"
                maxLength={24}
                autoComplete="tel"
                value={familyPhone}
                onChange={(e) => setFamilyPhone(e.target.value)}
                aria-invalid={errors.familyPhone ? true : undefined}
                aria-describedby="fphone-note"
              />
            </Field>
          </div>
        )}

        {step === 3 && (
          <div className="setup-fields">
            <p className="section-intro">
              Copy the names and times from the boxes. At each time {her} phone shows the medicine and asks for one tap. No medicines? Skip this.
            </p>
            <MedRows
              rows={meds}
              onChange={(r) => {
                setMeds(r);
                if (Object.keys(medErrors).length) setMedErrors(validateMeds(r));
              }}
              errors={medErrors}
              elderName={elder}
            />
            {meds.length === 0 && <p className="hint">No medicines for now. You can add them later from your view.</p>}
          </div>
        )}

        {submitError && (
          <p className="form-error" role="alert">
            {submitError}
          </p>
        )}

        <div className="setup-nav">
          {step > 1 ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                if (window.history.state?.hsStep === step) window.history.back();
                else setStep((step - 1) as Step);
              }}
              disabled={submitting}
            >
              Back
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {step < 3 ? "Next" : submitting ? "Setting up" : filled.length ? "Create the house" : "Skip and create"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <p id={`${id}-note`} className="form-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-note`} className="hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** The last step: pair her phone, and wait here until it says hello. */
function Done({ elder, code, deviceCode, headingRef }: { elder: string; code: string; deviceCode: string; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (connected) return;
    let stop = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/household/${code}`, { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!stop && body?.status?.lastSeenAt) setConnected(true);
      } catch {}
    };
    void tick();
    const t = window.setInterval(tick, 3000);
    return () => {
      stop = true;
      window.clearInterval(t);
    };
  }, [code, connected]);
  const her = possessive(elder);
  return (
    <div className="setup">
      <header className="setup-head">
        <a className="setup-brand" href="/">
          <span className="setup-mark" aria-hidden="true">
            <Lantern mood="idle" />
          </span>
          House Spirit
        </a>
      </header>
      <section className="card setup-card setup-done" aria-labelledby="done-title">
        <p className="setup-step">Last step</p>
        <h1 id="done-title" ref={headingRef} tabIndex={-1}>
          Now light the lantern on {her} phone
        </h1>
        <p className="section-intro">
          Three ways, pick one. When it opens, add it to {her} Home Screen so it opens like an app.
        </p>
        <DeviceLink code={deviceCode} />
        <div className={`setup-wait${connected ? " is-on" : ""}`} role="status" aria-live="polite">
          <span className="setup-wait-lantern" aria-hidden="true">
            <Lantern mood={connected ? "happy" : "asleep"} />
          </span>
          <p>{connected ? `Connected. The lantern is lit on ${her} phone.` : `Waiting for ${her} phone…`}</p>
        </div>
        <div className="setup-nav setup-nav-done">
          <a className={`btn ${connected ? "btn-ember" : "btn-primary"}`} href={`/family/${code}`}>
            Open {her} day
          </a>
          <a className="btn btn-ghost" href={`/pair?code=${deviceCode}`}>
            This is {her} phone
          </a>
        </div>
        <p className="hint">Your view is saved on this phone. Share its link only with family.</p>
      </section>
    </div>
  );
}
