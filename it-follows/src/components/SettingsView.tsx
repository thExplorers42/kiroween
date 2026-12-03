import { useRef, useState } from 'react';
import type { AutoReason, HauntTier } from '../lib/tier';
import { HauntControl } from './HauntControl';
import type { AppData, Settings } from '../lib/types';
import { fmtInt, plural } from '../lib/stats';
import { withValidOrigin } from '../lib/store';

interface Props {
  data: AppData;
  tier: HauntTier;
  autoReason: AutoReason | null;
  onTier: (t: HauntTier) => void;
  onChange: (s: Partial<Settings>) => void;
  onMode: (m: 'demo' | 'real') => void;
  onImport: (d: AppData) => void;
  onWipe: () => void;
}

function Toggle({ on, onChange, label, sub, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; sub: string; disabled?: boolean }) {
  return (
    <label className="row toggle-row">
      <span className="row-text">
        <strong>{label}</strong>
        <small>{sub}</small>
      </span>
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch" aria-hidden="true" />
    </label>
  );
}

export function SettingsView({ data, tier, autoReason, onTier, onChange, onMode, onImport, onWipe }: Props) {
  const s = data.settings;
  const file = useRef<HTMLInputElement>(null);
  const [wipe, setWipe] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [duskMsg, setDuskMsg] = useState<string | null>(null);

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
      <h1 id="settings-title" className="d page-title">Settings</h1>
      <h2 className="section-title">How it works</h2>
      <div className="group prose">
        <p>Something walks every route you record, in the order you walked them, {(s.paceMPerDay / 1000).toFixed(1)} km a day. It never stops, even when the app is closed.</p>
        <p>The distance between you is your lead. Walk and it grows. Rest and It closes in. If It catches you, walk 1 km in one go and it loses your trail for 12 hours.</p>
      </div>

      <h2 className="section-title">Goal</h2>
      <div className="group">
        <div className="row" role="group" aria-labelledby="set-goal">
          <span className="row-text"><strong id="set-goal">Daily steps</strong><small>A day at 1.5× this banks a rest day</small></span>
          <span className="stepper">
            <button aria-label="Lower goal by 500" disabled={s.goalSteps <= 1000} onClick={() => onChange({ goalSteps: Math.max(1000, s.goalSteps - 500) })}>−</button>
            <output aria-live="polite">{fmtInt(s.goalSteps)}</output>
            <button aria-label="Raise goal by 500" onClick={() => onChange({ goalSteps: Math.min(30000, s.goalSteps + 500) })}>+</button>
          </span>
        </div>
        <div className="row" role="group" aria-labelledby="set-stride">
          <span className="row-text"><strong id="set-stride">Stride</strong><small>Used when the motion sensor is not available</small></span>
          <span className="stepper">
            <button aria-label="Shorter stride" disabled={s.strideM <= 0.4} onClick={() => onChange({ strideM: Math.max(0.4, +(s.strideM - 0.02).toFixed(2)) })}>−</button>
            <output aria-live="polite">{Math.round(s.strideM * 100)} cm</output>
            <button aria-label="Longer stride" onClick={() => onChange({ strideM: Math.min(1.2, +(s.strideM + 0.02).toFixed(2)) })}>+</button>
          </span>
        </div>
        <div className="row" role="group" aria-labelledby="set-pace">
          <span className="row-text"><strong id="set-pace">How fast It walks</strong><small>Distance per day. Changing it recalculates the whole chase.</small></span>
          <span className="stepper">
            <button aria-label="Slower" disabled={s.paceMPerDay <= 1000} onClick={() => onChange({ paceMPerDay: Math.max(1000, s.paceMPerDay - 500) })}>−</button>
            <output aria-live="polite">{(s.paceMPerDay / 1000).toFixed(1)} km/d</output>
            <button aria-label="Faster" onClick={() => onChange({ paceMPerDay: Math.min(10000, s.paceMPerDay + 500) })}>+</button>
          </span>
        </div>
      </div>

      <h2 className="section-title">Feel</h2>
      <div className="group">
        <HauntControl tier={tier} autoReason={autoReason} onTier={onTier} />
        <Toggle
          on={s.duskAlerts && typeof Notification !== 'undefined' && Notification.permission === 'granted'}
          disabled={typeof Notification === 'undefined'}
          onChange={async (v) => {
            if (!v) return onChange({ duskAlerts: false });
            const ok = typeof Notification !== 'undefined' && (Notification.permission === 'granted' || (await Notification.requestPermission()) === 'granted');
            onChange({ duskAlerts: ok });
            setDuskMsg(ok ? null : 'Notifications are blocked for this site. Allow them in your browser settings to get dusk alerts.');
          }}
          label="Dusk alerts"
          sub="A notification at dusk when It is close and the app is in the background"
        />
        {duskMsg && <p className="sub" role="status">{duskMsg}</p>}
        <Toggle on={s.glimpses && tier === 'full'} disabled={tier !== 'full'} onChange={(v) => onChange({ glimpses: v })} label="Glimpses" sub="Now and then, footage from the street It is on" />
      </div>

      <h2 className="section-title">Data</h2>
      <div className="group">
        <div className="row">
          <span className="row-text">
            <strong>{data.mode === 'demo' ? 'Sample week' : 'My walks'}</strong>
            <small>{data.mode === 'demo' ? 'A week of walks in Edinburgh. Your own walks are kept apart.' : 'Your own walks. They stay on this device.'}</small>
          </span>
          <button className="chip" onClick={() => onMode(data.mode === 'demo' ? 'real' : 'demo')}>
            {data.mode === 'demo' ? 'Use my walks' : 'See a sample week'}
          </button>
        </div>
        <div className="row">
          <span className="row-text"><strong>Backup</strong><small>Your walks as a JSON file. Restoring replaces the walks on this device.</small></span>
          <span className="row-btns">
            <button className="chip" onClick={exportData}>Download</button>
            <button className="chip" onClick={() => file.current?.click()}>Restore</button>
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
                if (data.walks.length && !window.confirm(`Replace your ${plural(data.walks.length, 'walk')} with ${plural(d.walks.length, 'walk')} from this file?`)) return;
                onImport(withValidOrigin(d));
                setMsg(`Restored ${plural(d.walks.length, 'walk')}.`);
              } catch {
                setMsg('That file is not an It Follows backup.');
              }
              e.target.value = '';
            }}
          />
        </div>
        <div className="row">
          <span className="row-text"><strong>Delete everything</strong><small>{data.mode === 'demo' ? 'Starts the sample week again' : 'Removes all your walks from this device'}</small></span>
          {wipe ? (
            <span className="row-btns">
              <button className="chip danger" onClick={() => { onWipe(); setWipe(false); setMsg('Deleted.'); }}>Delete</button>
              <button className="chip" onClick={() => setWipe(false)}>Cancel</button>
            </span>
          ) : (
            <button className="chip" onClick={() => setWipe(true)}>Delete…</button>
          )}
        </div>
        {msg && <p className="sub" role="status">{msg}</p>}
      </div>

      <h2 className="section-title">Privacy</h2>
      <div className="group prose">
        <p>Your walks and location stay on this device. No account, no server, no analytics. Map tiles come from OpenFreeMap.</p>
        <a className="link" href="https://github.com/thExplorers42/it-follows" target="_blank" rel="noreferrer">How it's built</a>
      </div>
      <p className="credits">Map data © OpenStreetMap contributors · Tiles OpenFreeMap</p>
    </section>
  );
}
