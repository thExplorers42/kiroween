import { useRef, useState } from 'react';
import type { AppData, Settings } from '../lib/types';
import { fmtInt } from '../lib/stats';

interface Props {
  data: AppData;
  onChange: (s: Partial<Settings>) => void;
  onMode: (m: 'demo' | 'real') => void;
  onImport: (d: AppData) => void;
  onWipe: () => void;
  onIntro: () => void;
}

function Toggle({ on, onChange, label, sub }: { on: boolean; onChange: (v: boolean) => void; label: string; sub: string }) {
  return (
    <label className="row toggle-row">
      <span className="row-text">
        <strong>{label}</strong>
        <small>{sub}</small>
      </span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch" aria-hidden="true" />
    </label>
  );
}

export function SettingsView({ data, onChange, onMode, onImport, onWipe, onIntro }: Props) {
  const s = data.settings;
  const file = useRef<HTMLInputElement>(null);
  const [wipe, setWipe] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `it-follows-${data.mode}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <section className="settings" aria-labelledby="settings-title">
      <h2 id="settings-title" className="section-title">Goal</h2>
      <div className="group">
        <label className="row">
          <span className="row-text"><strong>Daily steps</strong><small>A day at 1.5× this banks a rest day</small></span>
          <span className="stepper">
            <button aria-label="Lower goal by 500" onClick={() => onChange({ goalSteps: Math.max(1000, s.goalSteps - 500) })}>−</button>
            <span className="mono">{fmtInt(s.goalSteps)}</span>
            <button aria-label="Raise goal by 500" onClick={() => onChange({ goalSteps: Math.min(30000, s.goalSteps + 500) })}>+</button>
          </span>
        </label>
        <label className="row">
          <span className="row-text"><strong>Stride</strong><small>Used when the motion sensor is not available</small></span>
          <span className="stepper">
            <button aria-label="Shorter stride" onClick={() => onChange({ strideM: Math.max(0.4, +(s.strideM - 0.02).toFixed(2)) })}>−</button>
            <span className="mono">{Math.round(s.strideM * 100)} cm</span>
            <button aria-label="Longer stride" onClick={() => onChange({ strideM: Math.min(1.2, +(s.strideM + 0.02).toFixed(2)) })}>+</button>
          </span>
        </label>
        <label className="row">
          <span className="row-text"><strong>Its pace</strong><small>How far It walks per day. Changing it recalculates the whole chase.</small></span>
          <span className="stepper">
            <button aria-label="Slower" onClick={() => onChange({ paceMPerDay: Math.max(1000, s.paceMPerDay - 500) })}>−</button>
            <span className="mono">{(s.paceMPerDay / 1000).toFixed(1)} km/d</span>
            <button aria-label="Faster" onClick={() => onChange({ paceMPerDay: Math.min(10000, s.paceMPerDay + 500) })}>+</button>
          </span>
        </label>
      </div>

      <h2 className="section-title">Feel</h2>
      <div className="group">
        <Toggle on={s.calm} onChange={(v) => onChange({ calm: v })} label="Calm mode" sub="Same chase, no horror. Plain words, soft colours, no sound or footage." />
        <Toggle on={s.sound && !s.calm} onChange={(v) => onChange({ sound: v })} label="Heartbeat sound" sub="A low thump with each beat while the app is open" />
        <Toggle on={s.glimpses && !s.calm} onChange={(v) => onChange({ glimpses: v })} label="Glimpses" sub="Now and then, footage from the street It is on" />
      </div>

      <h2 className="section-title">Data</h2>
      <div className="group">
        <div className="row">
          <span className="row-text">
            <strong>{data.mode === 'demo' ? 'Demo week' : 'My walks'}</strong>
            <small>{data.mode === 'demo' ? 'A sample week in Edinburgh. Your own walks are kept apart.' : 'Your own walks, stored only in this browser.'}</small>
          </span>
          <button className="chip" onClick={() => onMode(data.mode === 'demo' ? 'real' : 'demo')}>
            {data.mode === 'demo' ? 'Use my walks' : 'View demo'}
          </button>
        </div>
        <div className="row">
          <span className="row-text"><strong>Back up</strong><small>Download or restore your walks as a JSON file</small></span>
          <span className="row-btns">
            <button className="chip" onClick={exportData}>Export</button>
            <button className="chip" onClick={() => file.current?.click()}>Import</button>
          </span>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const d = JSON.parse(await f.text()) as AppData;
                if (d.version !== 1 || !Array.isArray(d.walks)) throw new Error('bad');
                onImport(d);
                setMsg(`Imported ${d.walks.length} walks.`);
              } catch {
                setMsg('That file is not an It Follows backup.');
              }
              e.target.value = '';
            }}
          />
        </div>
        <div className="row">
          <span className="row-text"><strong>Delete everything</strong><small>Removes all {data.mode === 'demo' ? 'demo' : 'your'} walks from this device</small></span>
          {wipe ? (
            <span className="row-btns">
              <button className="chip danger" onClick={() => { onWipe(); setWipe(false); setMsg('Deleted.'); }}>Delete</button>
              <button className="chip" onClick={() => setWipe(false)}>Cancel</button>
            </span>
          ) : (
            <button className="chip" onClick={() => setWipe(true)}>Delete…</button>
          )}
        </div>
        {msg && <p className="tile-sub" role="status">{msg}</p>}
      </div>

      <h2 className="section-title">Privacy</h2>
      <div className="group prose">
        <p>Your location never leaves this device. There is no account, no server and no analytics. The only network requests are for map tiles from OpenFreeMap, which see the map area you look at, like any map.</p>
        <p>Street names come from map tiles already on your device, not from a lookup service.</p>
        <button className="link" onClick={onIntro}>How it works</button>
      </div>
      <p className="credits mono">Map data © OpenStreetMap contributors · Tiles OpenFreeMap · Built with Kiro</p>
    </section>
  );
}
