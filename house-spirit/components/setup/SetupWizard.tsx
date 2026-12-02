"use client";

import { useEffect, useRef, useState } from "react";
import { LANGS, type Lang, RELATIONS, type Relation } from "@/lib/types";
import { SPIRITS } from "@/lib/spirits";
import { possessive, rememberLastCode } from "@/lib/client/format";
import { fromDrafts, MedRows, validateMeds, type MedDraft } from "@/components/family/MedRows";
import { DEFAULT_RULES, RuleSentences, type Rules } from "@/components/family/RuleSentences";
import { DeviceLink } from "@/components/family/DeviceLink";

type Step = 1 | 2 | 3;
const STEP_TITLES: Record<Step, string> = {
  1: "Who is the spirit watching over?",
  2: "Their language",
  3: "Medicines and alerts",
};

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
  const [rules, setRules] = useState<Rules>(DEFAULT_RULES);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [medErrors, setMedErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [deviceCode, setDeviceCode] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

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
      if (!elderName.trim()) errs.elderName = "Add their first name. The spirit greets them by it.";
      if (!familyName.trim()) errs.familyName = "Add your first name, so messages say who they are from.";
      setErrors(errs);
      if (Object.keys(errs).length === 0) setStep(2);
      return;
    }
    if (step === 2) {
      setStep(3);
      return;
    }
    void create();
  };

  const create = async () => {
    const errs = validateMeds(meds);
    setMedErrors(errs);
    if (Object.keys(errs).length > 0) {
      setSubmitError("Some medicines need a name or a time. Fix them or remove them.");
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
          meds: fromDrafts(meds),
          ...rules,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.code) throw new Error(body?.error || "Could not create the house. Try again.");
      rememberLastCode(body.code);
      setCreated(body.code);
      setDeviceCode(body.deviceCode ?? body.code);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not create the house. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <div className="setup">
        <section className="card section setup-done" aria-labelledby="done-title">
          <p className="eyebrow">The house is ready</p>
          <h1 id="done-title" ref={headingRef} tabIndex={-1}>
            {SPIRITS[lang].name} has moved into {possessive(elderName.trim())} kitchen
          </h1>
          <p className="section-intro">
            Next, set up the device that will stay on the counter. Keep this page open while you do, or come back to
            the dashboard any time.
          </p>
          <DeviceLink code={deviceCode ?? created} />
          <div className="btnrow">
            <a className="btn btn-primary" href={`/family/${created}`}>
              Open {possessive(elderName.trim())} dashboard
            </a>
          </div>
          <p className="hint">Bookmark the dashboard. Anyone with its link can see the house, so share it only with family.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="setup">
      <header className="setup-head">
        <a className="eyebrow fam-brand" href="/">
          The House Spirit
        </a>
        <p className="setup-progress" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <span key={n} className={`setup-pip${n <= step ? " is-on" : ""}`} />
          ))}
        </p>
      </header>

      <form className="card section setup-card" onSubmit={next} noValidate aria-labelledby="step-title">
        <p className="setup-step">Step {step} of 3</p>
        <h1 id="step-title" ref={headingRef} tabIndex={-1}>
          {STEP_TITLES[step]}
        </h1>

        {step === 1 && (
          <div className="setup-fields">
            <div className="field">
              <label htmlFor="elder">Their first name</label>
              <input
                id="elder"
                className="input"
                value={elderName}
                maxLength={40}
                autoComplete="off"
                placeholder="Asha"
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
                  The name the spirit will call them. &ldquo;Ma&rdquo; or &ldquo;Nani&rdquo; works too.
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
                placeholder="Priya"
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
              <p className="hint">The spirit says &ldquo;Your granddaughter Priya left you a message&rdquo;.</p>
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
              />
              <p className="hint">Shown to you as a &ldquo;Call&rdquo; button when something needs a check. It is never shown on the kitchen machine.</p>
            </div>
          </div>
        )}

        {step === 2 && (
          <fieldset className="langs">
            <legend className="section-intro">
              Pick the station {elder} understands best. Each one has its own spirit from that folklore. You can change it
              later with the dial.
            </legend>
            {LANGS.map((l) => {
              const s = SPIRITS[l];
              return (
                <label key={l} className={`langcard${lang === l ? " is-on" : ""}`}>
                  <input
                    type="radio"
                    name="lang"
                    value={l}
                    checked={lang === l}
                    onChange={() => setLang(l)}
                    className="sr-only"
                  />
                  <span className="langcard-top">
                    <span className="langcard-station" lang={l}>
                      {s.station}
                    </span>
                    <span className="langcard-freq">{s.frequency}</span>
                  </span>
                  <span className="langcard-name" lang={l}>
                    {s.name}
                  </span>
                  <span className="langcard-lore" lang={l}>
                    {s.lore}
                  </span>
                  <span className="langcard-check" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="18" height="18">
                      <path d="M6 12.5l4 4L18 8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </label>
              );
            })}
          </fieldset>
        )}

        {step === 3 && (
          <div className="setup-fields">
            <p className="section-intro">
              Add the medicines {elder} takes and when. The spirit reminds them at each time. You can skip this and add
              them later.
            </p>
            <p className="fine-print">
              Copy names and times from the prescription. The House Spirit is not a medical device and does not replace a
              carer, a pharmacist or a doctor.
            </p>
            <MedRows
              rows={meds}
              onChange={(r) => {
                setMeds(r);
                if (Object.keys(medErrors).length) setMedErrors(validateMeds(r));
              }}
              errors={medErrors}
            />
            {meds.length === 0 && (
              <p className="hint">No medicines for now. The spirit will still chat and keep watch.</p>
            )}
            <h2 className="subhead">When should we tell you?</h2>
            <RuleSentences value={rules} onChange={setRules} idPrefix="setup-rule" />
          </div>
        )}

        {submitError && (
          <p className="form-error" role="alert">
            {submitError}
          </p>
        )}

        <div className="setup-nav">
          {step > 1 ? (
            <button type="button" className="btn" onClick={() => setStep((s) => (s - 1) as Step)} disabled={submitting}>
              Back
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {step < 3 ? "Continue" : submitting ? "Creating the house" : "Create the house"}
          </button>
        </div>
      </form>
    </div>
  );
}
