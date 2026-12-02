"use client";

import { useEffect, useRef, useState } from "react";
import { LANGS, type Lang, RELATIONS, type Relation } from "@/lib/types";
import { possessive, rememberLastCode } from "@/lib/client/format";
import { fromDrafts, MedRows, validateMeds, type MedDraft } from "@/components/family/MedRows";
import { DEFAULT_RULES } from "@/components/family/RuleSentences";
import { DeviceLink } from "@/components/family/DeviceLink";
import { Icon } from "@/components/paper/Icons";

const LANG_NAMES: Record<Lang, string> = { en: "English", hi: "हिन्दी (Hindi)", es: "Español (Spanish)", pl: "Polski (Polish)" };

type Step = 1 | 2;
const STEP_TITLES: Record<Step, string> = {
  1: "Whose house is it?",
  2: "Their medicines",
};

const DRAFT_KEY = "hs:setup-draft";

export function SetupWizard() {
  const [step, setStep] = useState<Step>(1);
  const [elderName, setElderName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [phone, setPhone] = useState("");
  const [relation, setRelation] = useState<Relation>("daughter");
  const [lang, setLang] = useState<Lang>("en");
  const [meds, setMeds] = useState<MedDraft[]>(() => [
    { key: "first", name: "", doseLabel: "", times: ["08:00"], active: true },
  ]);
  const rules = DEFAULT_RULES;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [medErrors, setMedErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [deviceCode, setDeviceCode] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const restored = useRef(false);

  // Keep the draft through a refresh or the browser's Back button (sessionStorage only, cleared once created).
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
      if (d) {
        setElderName(d.elderName ?? "");
        setFamilyName(d.familyName ?? "");
        setPhone(d.phone ?? "");
        if (d.relation) setRelation(d.relation);
        if (d.lang) setLang(d.lang);
        if (Array.isArray(d.meds) && d.meds.length) setMeds(d.meds);
        if (window.history.state?.hsStep === 2 && d.elderName && d.familyName) setStep(2);
      }
    } catch {}
    restored.current = true;
    const onPop = (e: PopStateEvent) => setStep(e.state?.hsStep === 2 ? 2 : 1);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    if (!restored.current || created) return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ elderName, familyName, phone, relation, lang, meds }));
    } catch {}
  }, [elderName, familyName, phone, relation, lang, meds, created]);

  // Move focus to the new step's heading so screen readers hear where they are.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step, created]);

  const elder = elderName.trim();

  const next = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      const errs: Record<string, string> = {};
      if (!elderName.trim()) errs.elderName = "Add the name the tablet should greet them by.";
      if (!familyName.trim()) errs.familyName = "Add your first name, so your notes say who they are from.";
      if (phone.trim() && !/^\+?[\d\s().-]{6,}$/.test(phone.trim())) errs.phone = "That does not look like a phone number. Use digits, or leave it empty.";
      setErrors(errs);
      if (Object.keys(errs).length === 0) {
        try {
          window.history.pushState({ ...(window.history.state ?? {}), hsStep: 2 }, "");
        } catch {}
        setStep(2);
      }
      return;
    }
    void create();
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
          elderName: elderName.trim(),
          familyName: familyName.trim(),
          familyRelation: relation,
          phone: phone.trim(),
          lang,
          tz,
          meds: fromDrafts(filled),
          ...rules,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.code) throw new Error(body?.error || "Could not create the house. Try again.");
      rememberLastCode(body.code);
      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {}
      setCreated(body.code);
      setDeviceCode(body.deviceCode ?? body.code);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not create the house. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    const who = elderName.trim();
    return (
      <div className="setup">
        <header className="setup-head">
          <a className="ticket ticket-white brand" href="/">
            <Icon name="home" size={28} /> House Spirit
          </a>
        </header>
        <section className="ticket setup-card setup-done" aria-labelledby="done-title">
          <p className="setup-step">Last step</p>
          <h1 id="done-title" ref={headingRef} tabIndex={-1}>
            Now set up {possessive(who)} tablet
          </h1>
          <p className="section-intro">
            On the tablet or old phone that will stay in {possessive(who)} kitchen, scan this code or open the link. Leave it plugged in, with the screen on.
          </p>
          <DeviceLink code={deviceCode ?? created} />
          <div className="setup-nav setup-nav-done">
            <a className="btn btn-primary" href={`/family/${created}`}>
              Open {possessive(who)} day
            </a>
            <a className="btn" href={`/home/${deviceCode ?? created}`}>
              Use this device as the tablet
            </a>
          </div>
          <p className="hint">Your page is saved on this phone. Share its link only with family.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="setup">
      <header className="setup-head">
        <a className="ticket ticket-white brand" href="/">
          <Icon name="home" size={28} /> House Spirit
        </a>
        <p className="setup-progress" aria-hidden="true">
          {[1, 2].map((n) => (
            <span key={n} className={`setup-pip${n <= step ? " is-on" : ""}`} />
          ))}
        </p>
      </header>

      <form className="ticket setup-card" onSubmit={next} noValidate aria-labelledby="step-title">
        <p className="setup-step">Step {step} of 2</p>
        <h1 id="step-title" ref={headingRef} tabIndex={-1}>
          {STEP_TITLES[step]}
        </h1>

        {step === 1 && (
          <div className="setup-fields">
            <div className="field">
              <label htmlFor="elder">What you call them</label>
              <input
                id="elder"
                className="input"
                value={elderName}
                maxLength={40}
                autoComplete="off"
                placeholder="Mum"
                aria-invalid={errors.elderName ? true : undefined}
                aria-describedby={errors.elderName ? "elder-err" : "elder-hint"}
                onChange={(e) => setElderName(e.target.value)}
              />
              {errors.elderName ? (
                <p id="elder-err" className="form-error">
                  {errors.elderName}
                </p>
              ) : (
                <p id="elder-hint" className="hint">
                  The tablet says &ldquo;Good morning, Mum&rdquo;. A first name works too.
                </p>
              )}
            </div>
            <div className="field">
              <label htmlFor="family">Your first name</label>
              <input
                id="family"
                className="input"
                value={familyName}
                maxLength={40}
                autoComplete="given-name"
                placeholder="Sam"
                aria-invalid={errors.familyName ? true : undefined}
                aria-describedby={errors.familyName ? "family-err" : undefined}
                onChange={(e) => setFamilyName(e.target.value)}
              />
              {errors.familyName && (
                <p id="family-err" className="form-error">
                  {errors.familyName}
                </p>
              )}
            </div>
            <div className="field">
              <label htmlFor="relation">You are {elder ? possessive(elder) : "their"}</label>
              <select id="relation" className="input" value={relation} onChange={(e) => setRelation(e.target.value as Relation)}>
                {RELATIONS.map((r) => (
                  <option key={r} value={r}>
                    {r === "family" ? "family member" : r}
                  </option>
                ))}
              </select>
              
            </div>
            <div className="field">
              <label htmlFor="lang">Language on the tablet</label>
              <select id="lang" className="input" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
                {LANGS.map((l) => (
                  <option key={l} value={l}>
                    {LANG_NAMES[l]}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="phone">{elder ? possessive(elder) : "Their"} phone number (optional)</label>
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
                aria-describedby={errors.phone ? "phone-err" : undefined}
              />
              {errors.phone && (
                <p className="form-error" id="phone-err">
                  {errors.phone}
                </p>
              )}
              <p className="hint">So you can call in one tap if a dose is missed. Never shown on the tablet.</p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="setup-fields">
            <p className="section-intro">
              Copy the names and times from the box. The tablet reminds {elder} at each time. No medicines? Skip this.
            </p>
            <MedRows
              rows={meds}
              onChange={(r) => {
                setMeds(r);
                if (Object.keys(medErrors).length) setMedErrors(validateMeds(r));
              }}
              errors={medErrors}
            />
            {meds.length === 0 && <p className="hint">No medicines for now. You can add them later in Settings.</p>}
          </div>
        )}

        {submitError && (
          <p className="form-error" role="alert">
            {submitError}
          </p>
        )}

        <div className="setup-nav">
          {step > 1 ? (
            <button type="button" className="btn" onClick={() => {
                  if (window.history.state?.hsStep === 2) window.history.back();
                  else setStep(1);
                }} disabled={submitting}>
              Back
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {step < 2 ? "Next" : submitting ? "Setting up" : filled.length ? "Finish" : "Skip and finish"}
          </button>
        </div>
      </form>
    </div>
  );
}
