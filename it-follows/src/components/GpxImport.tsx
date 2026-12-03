import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { Origin, Settings, Stall, Walk } from '../lib/types';
import {
  candidatesToWalks, dedupeAcrossFiles, MAX_FILE_BYTES, parseGpxFile,
  type Candidate,
} from '../lib/gpx';
import { buildTrail, originAfterImport, simulate } from '../lib/follower';
import { importAddedLine, importImpactLines } from '../lib/copy';
import { fmtDist, fmtInt, stepsFromDistance } from '../lib/stats';

interface Props {
  existingWalks: Walk[];
  settings: Settings;
  /** Shared clock time. */
  now: number;
  stalls: Stall[];
  origin?: Origin;
  onImport: (walks: Walk[]) => void;
}

interface FileProblem { name: string; message: string }
interface Results { candidates: Candidate[]; problems: FileProblem[]; multi: boolean }

const when = (t: number) =>
  t > 0
    ? new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : 'No date';

const yieldToBrowser = () => new Promise<void>((r) => window.setTimeout(r, 0));

export function GpxImport({ existingWalks, settings, now, stalls, origin, onImport }: Props) {
  const [open, setOpen] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [results, setResults] = useState<Results | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const run = useRef(0);

  const hasResults = results !== null;
  useEffect(() => {
    if (hasResults) panelRef.current?.focus();
  }, [hasResults]);

  const close = () => {
    run.current++;
    setOpen(false);
    setParsing(false);
    setResults(null);
    setSelected(new Set());
    if (inputRef.current) inputRef.current.value = '';
    buttonRef.current?.focus();
  };

  const onFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    const id = ++run.current;
    setParsing(true);
    setResults(null);
    const problems: FileProblem[] = [];
    let all: Candidate[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (f.size > MAX_FILE_BYTES) {
        problems.push({ name: f.name, message: 'This file is too large to import.' });
        continue;
      }
      let text: string;
      try {
        text = await f.text();
      } catch {
        problems.push({ name: f.name, message: 'This file could not be read.' });
        continue;
      }
      if (id !== run.current) return;
      await yieldToBrowser();
      const parsed = parseGpxFile(text, f.name, { now, existingWalks, settings, keyPrefix: `${i}:` });
      if (parsed.error) problems.push({ name: f.name, message: parsed.error });
      else all = all.concat(parsed.candidates ?? []);
    }
    if (id !== run.current) return;
    const candidates = dedupeAcrossFiles(all).sort((a, b) => b.start - a.start);
    setResults({ candidates, problems, multi: files.length > 1 });
    setSelected(new Set(candidates.filter((c) => c.status === 'ready').map((c) => c.key)));
    setParsing(false);
  };

  const ready = useMemo(() => results?.candidates.filter((c) => c.status === 'ready') ?? [], [results]);
  const picked = useMemo(() => ready.filter((c) => selected.has(c.key)), [ready, selected]);
  const existingIds = useMemo(() => new Set(existingWalks.map((w) => w.id)), [existingWalks]);
  const newWalks = useMemo(() => candidatesToWalks(picked, existingIds, settings), [picked, existingIds, settings]);

  const before = useMemo(
    () => simulate(buildTrail(existingWalks), stalls, settings.paceMPerDay, now, origin),
    [existingWalks, stalls, settings.paceMPerDay, now, origin],
  );
  // The same helper App calls on confirm, so the preview shows what the user gets.
  const after = useMemo(() => {
    const o = originAfterImport({
      walksBefore: existingWalks, imported: newWalks, stalls,
      pace: settings.paceMPerDay, now, originBefore: origin,
    });
    return simulate(buildTrail([...existingWalks, ...newWalks]), stalls, settings.paceMPerDay, now, o);
  }, [existingWalks, newWalks, stalls, settings.paceMPerDay, now, origin]);
  const addedDistance = newWalks.reduce((a, w) => a + w.distance, 0);
  const addedSteps = newWalks.reduce((a, w) => a + w.steps, 0);

  const counts = useMemo(() => {
    const n = { ready: 0, fast: 0, dup: 0, short: 0, unusable: 0 };
    for (const c of results?.candidates ?? []) {
      if (c.status === 'ready') n.ready++;
      else if (c.status === 'too-fast') n.fast++;
      else if (c.status === 'duplicate') n.dup++;
      else if (c.status === 'too-short') n.short++;
      else n.unusable++;
    }
    return n;
  }, [results]);

  const summary = [
    `${counts.ready} ready`,
    counts.fast && `${counts.fast} skipped as ${counts.fast === 1 ? 'a run or ride' : 'runs or rides'}`,
    counts.dup && `${counts.dup} ${counts.dup === 1 ? 'duplicate' : 'duplicates'}`,
    counts.short && `${counts.short} too short`,
    counts.unusable && `${counts.unusable} unusable`,
  ].filter(Boolean).join(', ');

  const noneHaveTime = !!results && results.candidates.length > 0 && results.candidates.every((c) => c.status === 'no-time');

  const toggle = (key: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <>
      <button
        ref={buttonRef}
        className="chip"
        aria-expanded={open}
        onClick={() => {
          if (open) close();
          else {
            setOpen(true);
            inputRef.current?.click();
          }
        }}
      >
        Import GPX
      </button>
      <input ref={inputRef} type="file" accept=".gpx" multiple hidden onChange={onFiles} />

      {open && (
        <div className="gpx" ref={panelRef} tabIndex={-1} aria-label="Import GPX walks">
          <p className="tile-sub">Walks only. Everything stays on this device.</p>

          {parsing && <p className="tile-sub" role="status">Reading your files.</p>}

          {!parsing && !results && (
            <div className="gpx-actions">
              <button className="btn-secondary" onClick={() => inputRef.current?.click()}>Choose GPX files</button>
              <button className="link" onClick={close}>Cancel</button>
            </div>
          )}

          {results && (
            <>
              {results.problems.length > 0 && (
                <div role="alert">
                  {results.problems.map((p) => (
                    <p className="error" key={p.name + p.message}><strong>{p.name}</strong>: {p.message}</p>
                  ))}
                </div>
              )}
              {results.candidates.length === 0 && results.problems.length === 0 && (
                <p className="error" role="alert">No walks found. Pick a .gpx file exported from a walking or fitness app.</p>
              )}
              {noneHaveTime && <p className="error" role="status">None of these files have timestamps, so nothing can be imported.</p>}
              {results.candidates.length > 0 && <p className="tile-label gpx-summary" role="status">{summary}</p>}

              {results.candidates.length > 0 && (
                <>
                  {ready.length > 0 && (
                    <div className="gpx-select">
                      <button className="link" onClick={() => setSelected(new Set(ready.map((c) => c.key)))}>Select all</button>
                      <button className="link" onClick={() => setSelected(new Set())}>Select none</button>
                    </div>
                  )}
                  <ul className="group gpx-list">
                    {results.candidates.map((c) => {
                      const text = (
                        <span className="row-text">
                          <strong>{c.name}</strong>
                          <small>{when(c.start)}{results.multi ? ` · ${c.sourceFileName}` : ''}</small>
                          {c.status !== 'ready' && <small className="gpx-reason">{c.reason}</small>}
                        </span>
                      );
                      return c.status === 'ready' ? (
                        <li className="row gpx-row" key={c.key}>
                          <label className="gpx-check">
                            <input type="checkbox" checked={selected.has(c.key)} onChange={() => toggle(c.key)} />
                            {text}
                          </label>
                          <span className="gpx-nums mono">{fmtDist(c.distance)}<small>{fmtInt(stepsFromDistance(c.distance, settings))} steps</small></span>
                        </li>
                      ) : (
                        <li className="row gpx-row skipped" key={c.key}>{text}</li>
                      );
                    })}
                  </ul>
                </>
              )}

              {picked.length > 0 && (
                <div className="gpx-impact">
                  <p className="tile-label">Lead before and after</p>
                  <p className="mono gpx-lead">{fmtDist(before.lead)} → {fmtDist(after.lead)}</p>
                  <p className="tile-sub">{importAddedLine(addedDistance, addedSteps, newWalks.length)}</p>
                  {importImpactLines({ after, hadTrail: existingWalks.length > 0, now, calm: settings.calm }).map((l) => (
                    <p className="tile-sub" key={l}>{l}</p>
                  ))}
                </div>
              )}

              <div className="gpx-actions gpx-sticky">
                {ready.length > 0 && (
                  <button
                    className="btn-secondary gpx-confirm"
                    disabled={picked.length === 0}
                    onClick={() => {
                      onImport(newWalks);
                      close();
                    }}
                  >
                    {picked.length === 0 ? 'Add walks' : `Add ${picked.length} ${picked.length === 1 ? 'walk' : 'walks'}`}
                  </button>
                )}
                <button className="link" onClick={close}>Cancel</button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
