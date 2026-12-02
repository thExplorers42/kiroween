"use client";

import { useEffect, useRef, useState } from "react";
import type { HouseState } from "@/lib/house";
import { fromDrafts, medsSignature, MedRows, toDrafts, validateMeds, type MedDraft } from "./MedRows";
import { patchHouse } from "./useHouse";
import { spiritFor } from "@/lib/spirits";

type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved" } | { kind: "error"; message: string };

export function MedsEditor({ data, onSaved }: { data: HouseState; onSaved: (s: HouseState) => void }) {
  const serverSig = medsSignature(fromDrafts(toDrafts(data.meds)));
  const [rows, setRows] = useState<MedDraft[]>(() => toDrafts(data.meds));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const baseSig = useRef(serverSig);
  const dirty = medsSignature(fromDrafts(rows)) !== baseSig.current;

  // Follow the server while there are no unsaved edits.
  useEffect(() => {
    if (!dirty && serverSig !== baseSig.current) {
      baseSig.current = serverSig;
      setRows(toDrafts(data.meds));
    }
  }, [serverSig]);

  useEffect(() => {
    if (save.kind !== "saved") return;
    const t = setTimeout(() => setSave({ kind: "idle" }), 3000);
    return () => clearTimeout(t);
  }, [save]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateMeds(rows);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setSave({ kind: "error", message: "Some medicines need a name or a time." });
      return;
    }
    setSave({ kind: "saving" });
    try {
      const fresh = await patchHouse(data.house.id, { meds: fromDrafts(rows) });
      baseSig.current = medsSignature(fromDrafts(toDrafts(fresh.meds)));
      setRows(toDrafts(fresh.meds));
      onSaved(fresh);
      setSave({ kind: "saved" });
    } catch (err) {
      setSave({ kind: "error", message: err instanceof Error ? err.message : "Could not save." });
    }
  };

  const discard = () => {
    setRows(toDrafts(data.meds));
    baseSig.current = serverSig;
    setErrors({});
    setSave({ kind: "idle" });
  };

  return (
    <section className="card section" id="meds-editor" aria-labelledby="meds-editor-title" tabIndex={-1}>
      <div className="section-head">
        <h2 id="meds-editor-title">Medicines</h2>
      </div>
      <p className="section-intro">
        {data.house.spiritName} reminds {data.house.elderName} at each time, in {spiritFor(data.house.lang).station}. Times
        are local to the house.
      </p>
      <form onSubmit={submit} noValidate>
        <MedRows
          rows={rows}
          onChange={(r) => {
            setRows(r);
            if (Object.keys(errors).length) setErrors(validateMeds(r));
          }}
          errors={errors}
          showActive
          elderName={data.house.elderName}
        />
        <div className="savebar">
          <button type="submit" className="btn btn-primary" disabled={!dirty || save.kind === "saving"}>
            {save.kind === "saving" ? "Saving" : "Save medicines"}
          </button>
          {dirty && save.kind !== "saving" && (
            <button type="button" className="linkbtn" onClick={discard}>
              Undo changes
            </button>
          )}
          <p
            className={save.kind === "error" ? "form-error" : "form-ok"}
            role="status"
            aria-live="polite"
          >
            {save.kind === "saved" ? "Saved" : save.kind === "error" ? save.message : dirty ? "Unsaved changes" : ""}
          </p>
        </div>
      </form>
    </section>
  );
}
