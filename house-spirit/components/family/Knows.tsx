"use client";

import { useEffect, useMemo, useState } from "react";
import type { HouseState } from "@/lib/house";
import type { Memory } from "@/lib/types";
import { patchHouse } from "./useHouse";
import { Disclosure } from "./Disclosure";

const RELATION_CHOICES = ["son", "daughter", "grandson", "granddaughter", "spouse", "friend", "neighbour", "doctor", "carer", "family"];

type Save = { kind: "idle" } | { kind: "saving" } | { kind: "saved" } | { kind: "error"; message: string };

/**
 * "What the spirit knows": the people it can call, the places it can show the way to, and short notes it may use when
 * she talks to it. Written only by the family; the spirit never learns facts from her conversations.
 */
export function Knows({ data, onSaved }: { data: HouseState; onSaved: (s: HouseState) => void }) {
  const server = data.house.memory;
  const [m, setM] = useState<Memory>(server);
  const [notesText, setNotesText] = useState(server.notes.join("\n"));
  const [save, setSave] = useState<Save>({ kind: "idle" });
  const sig = JSON.stringify(server);
  useEffect(() => {
    setM(server);
    setNotesText(server.notes.join("\n"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  const next: Memory = useMemo(
    () => ({ ...m, notes: notesText.split("\n").map((s) => s.trim()).filter(Boolean) }),
    [m, notesText],
  );
  const dirty = JSON.stringify(next) !== sig;
  const name = data.house.elderName;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSave({ kind: "saving" });
    try {
      onSaved(await patchHouse(data.house.id, { memory: next }));
      setSave({ kind: "saved" });
    } catch (err) {
      setSave({ kind: "error", message: err instanceof Error ? err.message : "Could not save." });
    }
  };

  const setPerson = (i: number, k: "name" | "relation" | "phone", v: string) =>
    setM((x) => ({ ...x, people: x.people.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }));
  const setPlace = (i: number, k: "name" | "address", v: string) =>
    setM((x) => ({ ...x, places: x.places.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }));
  const routines = m.routines ?? [];
  const setRoutine = (i: number, k: "name" | "when", v: string) =>
    setM((x) => ({ ...x, routines: (x.routines ?? []).map((p, j) => (j === i ? { ...p, [k]: v } : p)) }));

  return (
    <Disclosure id="knows" title="What the spirit knows">
      <form onSubmit={submit} className="knows" noValidate>
        <p className="section-intro">
          The spirit only knows what you write here. {name} can say &ldquo;call {m.people[0]?.name || "Ravi"}&rdquo; or &ldquo;the way to{" "}
          {m.places[0]?.name || "the temple"}&rdquo;, and it always asks for a yes before it calls or opens anything.
        </p>

        <fieldset className="knows-group">
          <legend>People the spirit can call</legend>
          {m.people.length === 0 ? <p className="empty">The spirit&rsquo;s memory is a blank sheet. Add the people {name} calls most.</p> : null}
          {m.people.map((p, i) => (
            <div key={i} className="knows-row">
              <label className="field">
                <span>Name</span>
                <input className="input" value={p.name} maxLength={40} onChange={(e) => setPerson(i, "name", e.target.value)} />
              </label>
              <label className="field">
                <span>Who they are</span>
                <select className="input" value={RELATION_CHOICES.includes(p.relation) ? p.relation : "family"} onChange={(e) => setPerson(i, "relation", e.target.value)}>
                  {RELATION_CHOICES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Phone</span>
                <input className="input" type="tel" inputMode="tel" value={p.phone} maxLength={24} onChange={(e) => setPerson(i, "phone", e.target.value)} />
              </label>
              <button type="button" className="linkbtn linkbtn-danger" onClick={() => setM((x) => ({ ...x, people: x.people.filter((_, j) => j !== i) }))}>
                Remove {p.name || "this person"}
              </button>
            </div>
          ))}
          {m.people.length < 12 ? (
            <button type="button" className="btn btn-ghost" onClick={() => setM((x) => ({ ...x, people: [...x.people, { name: "", relation: "family", phone: "" }] }))}>
              Add a person
            </button>
          ) : null}
          <p className="hint">The first person is the big &ldquo;Call&rdquo; button on {name}&rsquo;s phone.</p>
        </fieldset>

        <fieldset className="knows-group">
          <legend>Places</legend>
          {m.places.length === 0 ? <p className="empty">No places yet. The temple, the doctor, the market.</p> : null}
          {m.places.map((p, i) => (
            <div key={i} className="knows-row knows-row-2">
              <label className="field">
                <span>Name {name} uses</span>
                <input className="input" value={p.name} maxLength={40} placeholder="the temple" onChange={(e) => setPlace(i, "name", e.target.value)} />
              </label>
              <label className="field">
                <span>Address</span>
                <input className="input" value={p.address} maxLength={160} onChange={(e) => setPlace(i, "address", e.target.value)} />
              </label>
              <button type="button" className="linkbtn linkbtn-danger" onClick={() => setM((x) => ({ ...x, places: x.places.filter((_, j) => j !== i) }))}>
                Remove {p.name || "this place"}
              </button>
            </div>
          ))}
          {m.places.length < 12 ? (
            <button type="button" className="btn btn-ghost" onClick={() => setM((x) => ({ ...x, places: [...x.places, { name: "", address: "" }] }))}>
              Add a place
            </button>
          ) : null}
        </fieldset>

        <fieldset className="knows-group">
          <legend>Routines</legend>
          {routines.length === 0 ? <p className="empty">No routines yet. A morning bhajan, a walk, the evening call. The spirit does not invent these.</p> : null}
          {routines.map((p, i) => (
            <div key={i} className="knows-row knows-row-2">
              <label className="field">
                <span>What she does</span>
                <input className="input" value={p.name} maxLength={60} onChange={(e) => setRoutine(i, "name", e.target.value)} />
              </label>
              <label className="field">
                <span>When</span>
                <input className="input" value={p.when} maxLength={80} placeholder="after tea" onChange={(e) => setRoutine(i, "when", e.target.value)} />
              </label>
              <button type="button" className="linkbtn linkbtn-danger" onClick={() => setM((x) => ({ ...x, routines: (x.routines ?? []).filter((_, j) => j !== i) }))}>
                Remove {p.name || "this routine"}
              </button>
            </div>
          ))}
          {routines.length < 12 ? (
            <button type="button" className="btn btn-ghost" onClick={() => setM((x) => ({ ...x, routines: [...(x.routines ?? []), { name: "", when: "" }] }))}>
              Add a routine
            </button>
          ) : null}
        </fieldset>

        <label className="field knows-group">
          <span>Notes, one per line</span>
          <textarea
            className="input textarea"
            value={notesText}
            rows={4}
            placeholder={"Likes Hanuman Chalisa in the morning\nDr Sharma is the doctor"}
            onChange={(e) => setNotesText(e.target.value)}
          />
          <span className="hint">Used when {name} asks the spirit something. Never medical instructions: the spirit sends dose questions to the doctor.</span>
        </label>

        <div className="savebar">
          <button type="submit" className="btn btn-primary" disabled={!dirty || save.kind === "saving"}>
            {save.kind === "saving" ? "Saving" : "Save"}
          </button>
          <p className={save.kind === "error" ? "form-error" : "form-ok"} role="status" aria-live="polite">
            {save.kind === "saved" && !dirty ? "Saved" : save.kind === "error" ? save.message : dirty ? "Unsaved changes" : ""}
          </p>
        </div>
      </form>
    </Disclosure>
  );
}
