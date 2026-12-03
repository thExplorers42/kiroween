import type { Trail } from '../lib/follower';
import type { RibbonRow } from '../lib/ribbon';
import { dayLabel, rangeLabel } from '../lib/ribbon';
import { glyphPath } from '../lib/glyph';
import { walkTitle } from '../lib/stats';
import type { Walk } from '../lib/types';

/** "580 m", "4.5 km". */
export function fmtShort(m: number): string {
  if (m < 1000) return `${Math.max(0, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(m < 100_000 ? 1 : 0).replace(/\.0$/, '')} km`;
}

export function Glyph({ walk, size = 32 }: { walk: Walk | undefined; size?: number }) {
  const d = walk ? glyphPath(walk.points, size, 3) : '';
  return (
    <svg className="glyph" viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
      {d ? (
        <path d={d} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        // Logged without a route: two footprints.
        <g fill="currentColor" opacity={0.85}>
          <ellipse cx={size * 0.38} cy={size * 0.6} rx={size * 0.09} ry={size * 0.15} />
          <ellipse cx={size * 0.62} cy={size * 0.38} rx={size * 0.09} ry={size * 0.15} />
        </g>
      )}
    </svg>
  );
}

export function walkName(w: Walk): string {
  if (w.id === 'live') return 'Walking now';
  return w.name ?? walkTitle(w.start);
}

interface Props {
  trail: Trail;
  rows: RibbonRow[];
  street: string | null;
  now: number;
  caught: boolean;
}

/** The trail as rows: the walks It has finished, the one It is on, and the ones still ahead of It. */
export function Ribbon({ trail, rows, street, now, caught }: Props) {
  return (
    <ol className="ribbon" aria-label="Your walks, oldest first. It walks them in this order.">
      {rows.map((r, i) => {
        if (r.kind === 'covered') {
          const w = trail.walks[r.glyphWalkIndex];
          return (
            <li key={`c${i}`} className="row dim">
              <span className="g"><Glyph walk={w} size={30} /></span>
              <span className="row-t">
                <b>{r.count === 1 ? '1 walk' : `${r.count} walks`} It has already walked</b>
                <small>{rangeLabel(r.firstStart, r.lastStart, now).replace(/ to (Today|Yesterday)$/, (_, d: string) => ` to ${d.toLowerCase()}`)} · {fmtShort(r.metres)}</small>
              </span>
            </li>
          );
        }
        if (r.kind === 'more') {
          return (
            <li key={`m${i}`} className="row more">
              <span className="row-t">
                <b>{r.count === 1 ? '1 more walk' : `${r.count} more walks`}</b>
                <small>{fmtShort(r.metres)} still ahead of It</small>
              </span>
            </li>
          );
        }
        const w = trail.walks[r.walkIndex];
        const live = w.id === 'live';
        const t = r.itT * 100;
        const where = r.hasIt ? (caught ? ' · It is here, where you stopped' : street ? ` · It is here, on ${street}` : ' · It is here') : '';
        return (
          <li key={w.id} className={`row walk ${r.hasIt ? 'has-it' : ''} ${live ? 'live' : ''}`}>
            <span className="g"><Glyph walk={w} /></span>
            <span className="row-t">
              <b>{walkName(w)}</b>
              <small>{live ? 'Now' : dayLabel(w.start, now)}{where}</small>
            </span>
            <span className="km">{fmtShort(r.metres)}</span>
            <span className="bar" aria-hidden="true">
              {r.hasIt ? (
                <>
                  <span className="walked" style={{ right: `${100 - t}%` }} />
                  <span className="yours" style={{ left: `${t}%` }} />
                  <span className="it" style={{ left: `${t}%` }} />
                </>
              ) : (
                <span className="yours" style={{ left: 0 }} />
              )}
              {r.isLast && <span className="you" />}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
