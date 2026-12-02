"use client";

import { useEffect, useState } from "react";
import type { HouseState } from "@/lib/house";
import { possessive } from "@/lib/client/format";
import { Disclosure } from "./Disclosure";
import { patchHouse } from "./useHouse";

type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved" } | { kind: "error"; message: string };

/** House details: the phone number the dashboard turns into a Call button. Never sent to the kitchen machine. */
export function HouseDetails({ data, onSaved }: { data: HouseState; onSaved: (s: HouseState) => void }) {
  const { house } = data;
  const [phone, setPhone] = useState(house.phone);
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const dirty = phone.trim() !== house.phone;

  useEffect(() => {
    if (save.kind !== "saved") return;
    const t = setTimeout(() => setSave({ kind: "idle" }), 3000);
    return () => clearTimeout(t);
  }, [save]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSave({ kind: "saving" });
    try {
      const fresh = await patchHouse(house.id, { phone: phone.trim() });
      setPhone(fresh.house.phone);
      onSaved(fresh);
      setSave({ kind: "saved" });
    } catch (err) {
      setSave({ kind: "error", message: err instanceof Error ? err.message : "Could not save." });
    }
  };

  return (
    <Disclosure id="house-details" title="House details">
      <form onSubmit={submit} noValidate>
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
            machine.
          </p>
        </div>
        <div className="savebar">
          <button type="submit" className="btn btn-primary" disabled={!dirty || save.kind === "saving"}>
            {save.kind === "saving" ? "Saving" : "Save phone number"}
          </button>
          <p className={save.kind === "error" ? "form-error" : "form-ok"} role="status" aria-live="polite">
            {save.kind === "saved" ? "Saved" : save.kind === "error" ? save.message : dirty ? "Unsaved changes" : ""}
          </p>
        </div>
      </form>
    </Disclosure>
  );
}
