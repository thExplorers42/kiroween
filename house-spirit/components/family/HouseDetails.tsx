"use client";

import { useEffect, useState } from "react";
import type { HouseState } from "@/lib/house";
import { possessive } from "@/lib/client/format";
import { Disclosure } from "./Disclosure";
import { patchHouse } from "./useHouse";
import { LANGS, type Lang } from "@/lib/types";

const LANG_NAMES: Record<Lang, string> = { en: "English", hi: "हिन्दी (Hindi)", es: "Español (Spanish)", pl: "Polski (Polish)" };

type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved" } | { kind: "error"; message: string };

/** House details: the phone number the dashboard turns into a Call button. Never sent to the kitchen tablet. */
export function HouseDetails({ data, onSaved }: { data: HouseState; onSaved: (s: HouseState) => void }) {
  const { house } = data;
  const [phone, setPhone] = useState(house.phone);
  const [name, setName] = useState(house.elderName);
  const [lang, setLang] = useState<Lang>(house.lang);
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const dirty = phone.trim() !== house.phone || (name.trim() !== "" && name.trim() !== house.elderName) || lang !== house.lang;

  useEffect(() => {
    if (save.kind !== "saved") return;
    const t = setTimeout(() => setSave({ kind: "idle" }), 3000);
    return () => clearTimeout(t);
  }, [save]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSave({ kind: "saving" });
    try {
      const fresh = await patchHouse(house.id, { phone: phone.trim(), elderName: name.trim(), lang });
      setPhone(fresh.house.phone);
      setName(fresh.house.elderName);
      setLang(fresh.house.lang);
      onSaved(fresh);
      setSave({ kind: "saved" });
    } catch (err) {
      setSave({ kind: "error", message: err instanceof Error ? err.message : "Could not save." });
    }
  };

  return (
    <Disclosure id="house-details" title="House details">
      <form onSubmit={submit} noValidate className="setup-fields">
        <div className="field">
          <label htmlFor="house-name">What you call them</label>
          <input id="house-name" className="input" maxLength={40} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="house-lang">Language on the tablet</label>
          <select id="house-lang" className="input" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {LANG_NAMES[l]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="house-phone">{possessive(house.elderName)} phone number</label>
          <input
            id="house-phone"
            className="input"
            type="tel"
            inputMode="tel"
            maxLength={24}
            autoComplete="off"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <p className="hint">
            Shown to you as a &ldquo;Call&rdquo; button when something needs a check. It is never shown on the kitchen
            tablet.
          </p>
        </div>
        <div className="savebar">
          <button type="submit" className="btn btn-primary" disabled={!dirty || save.kind === "saving"}>
            {save.kind === "saving" ? "Saving" : "Save"}
          </button>
          <p className={save.kind === "error" ? "form-error" : "form-ok"} role="status" aria-live="polite">
            {save.kind === "saved" ? "Saved" : save.kind === "error" ? save.message : dirty ? "Unsaved changes" : ""}
          </p>
        </div>
      </form>
    </Disclosure>
  );
}
