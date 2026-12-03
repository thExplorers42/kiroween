import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { buildTrail } from '../follower';
import type { Trail } from '../follower';
import type { Walk } from '../types';
import { dayLabel, rangeLabel, ribbonRows } from '../ribbon';
import type { RibbonRow } from '../ribbon';

/** Walks without GPS points: distance alone drives the trail. */
function trailOf(distances: number[]): Trail {
  const walks: Walk[] = distances.map((distance, i) => ({
    id: `w${i}`,
    start: 1_000_000 + i * 100_000,
    end: 1_050_000 + i * 100_000,
    points: [],
    distance,
    steps: 0,
    stepSource: 'manual',
  }));
  return buildTrail(walks);
}

type WalkRow = Extract<RibbonRow, { kind: 'walk' }>;
const walkRows = (rows: RibbonRow[]): WalkRow[] => rows.filter((r): r is WalkRow => r.kind === 'walk');
const kinds = (rows: RibbonRow[]) => rows.map((r) => r.kind);
const itRow = (rows: RibbonRow[]) => walkRows(rows).find((r) => r.hasIt)!;

describe('ribbonRows', () => {
  it('returns nothing for an empty trail, whatever itDist is', () => {
    const t = trailOf([]);
    for (const d of [0, 100, -5, NaN, Infinity]) expect(ribbonRows(t, d)).toEqual([]);
  });

  it('shows one walk as a single It row', () => {
    const rows = ribbonRows(trailOf([1000]), 400);
    expect(rows).toEqual([{ kind: 'walk', walkIndex: 0, metres: 1000, hasIt: true, itT: 0.4, isLast: true }]);
  });

  it('puts It at the start of the first walk when itDist is 0', () => {
    const rows = ribbonRows(trailOf([1000, 500]), 0);
    expect(kinds(rows)).toEqual(['walk', 'walk']);
    expect(itRow(rows)).toMatchObject({ walkIndex: 0, itT: 0 });
  });

  it('moves It to the next walk exactly on a boundary (strict comparison)', () => {
    const rows = ribbonRows(trailOf([1000, 500, 700]), 1000);
    expect(kinds(rows)).toEqual(['covered', 'walk', 'walk']);
    expect(itRow(rows)).toMatchObject({ walkIndex: 1, itT: 0 });
  });

  it('is caught at total: last walk, itT 1', () => {
    const t = trailOf([1000, 500]);
    for (const d of [1500, 9000, Infinity]) {
      const rows = ribbonRows(t, d);
      expect(kinds(rows)).toEqual(['covered', 'walk']);
      expect(itRow(rows)).toMatchObject({ walkIndex: 1, itT: 1, isLast: true });
    }
  });

  it('treats negative and NaN itDist as 0', () => {
    const t = trailOf([1000, 500]);
    expect(ribbonRows(t, -50)).toEqual(ribbonRows(t, 0));
    expect(ribbonRows(t, NaN)).toEqual(ribbonRows(t, 0));
    expect(ribbonRows(t, -Infinity)).toEqual(ribbonRows(t, 0));
  });

  it('copes with zero-distance walks first, middle and last', () => {
    const t = trailOf([0, 800, 0, 600, 0]);
    // 0 is not < cumEnd[0] = 0, so It skips the empty first walk.
    expect(itRow(ribbonRows(t, 0, { maxWalkRows: 8 }))).toMatchObject({ walkIndex: 1, itT: 0 });
    // On the boundary at 800, It skips the empty middle walk.
    expect(itRow(ribbonRows(t, 800, { maxWalkRows: 8 }))).toMatchObject({ walkIndex: 3 });
    // Caught with an empty last walk: itT is 1.
    const caught = ribbonRows(t, 5000, { maxWalkRows: 8 });
    expect(itRow(caught)).toMatchObject({ walkIndex: 4, itT: 1, metres: 0 });
    const sum = caught.reduce((s, r) => s + r.metres, 0);
    expect(sum).toBe(1400);
  });

  it('copes with a trail of only zero-distance walks', () => {
    const rows = ribbonRows(trailOf([0, 0]), 0);
    expect(itRow(rows)).toMatchObject({ walkIndex: 1, itT: 1 });
  });

  it('fills the covered row', () => {
    const t = trailOf([1000, 500, 700, 900]);
    const rows = ribbonRows(t, 1800); // cumEnd 1000, 1500, 2200, 3100: It is on walk 2
    expect(rows[0]).toEqual({
      kind: 'covered',
      count: 2,
      firstStart: t.walks[0].start,
      lastStart: t.walks[1].start,
      metres: 1500,
      glyphWalkIndex: 1,
    });
    expect(itRow(rows).walkIndex).toBe(2);
  });

  it('computes itT mid-walk', () => {
    const rows = ribbonRows(trailOf([1000, 500]), 250);
    expect(itRow(rows).itT).toBeCloseTo(0.25, 10);
    expect(walkRows(rows).find((r) => !r.hasIt)!.itT).toBe(0);
  });

  it('collapses the middle for maxWalkRows 3 (default)', () => {
    const t = trailOf([100, 100, 100, 100, 100, 100]);
    for (const opts of [undefined, {}, { maxWalkRows: 3 }, { maxWalkRows: NaN }]) {
      const rows = ribbonRows(t, 0, opts);
      expect(kinds(rows)).toEqual(['walk', 'walk', 'more', 'walk']);
      expect(rows[2]).toEqual({ kind: 'more', count: 3, metres: 300 });
      expect(walkRows(rows).map((r) => r.walkIndex)).toEqual([0, 1, 5]);
    }
  });

  it('collapses the middle for maxWalkRows 2, 1 and 0 (limit 2)', () => {
    const t = trailOf([100, 100, 100, 100]);
    for (const m of [2, 1, 0, -4]) {
      const rows = ribbonRows(t, 0, { maxWalkRows: m });
      expect(kinds(rows)).toEqual(['walk', 'more', 'walk']);
      expect(rows[1]).toEqual({ kind: 'more', count: 2, metres: 200 });
      expect(walkRows(rows).map((r) => r.walkIndex)).toEqual([0, 3]);
    }
  });

  it('shows more rows for maxWalkRows 5 and floors fractions', () => {
    const t = trailOf(Array(10).fill(100));
    const rows = ribbonRows(t, 0, { maxWalkRows: 5 });
    expect(kinds(rows)).toEqual(['walk', 'walk', 'walk', 'walk', 'more', 'walk']);
    expect(rows[4]).toEqual({ kind: 'more', count: 5, metres: 500 });
    expect(kinds(ribbonRows(t, 0, { maxWalkRows: 3.9 }))).toEqual(['walk', 'walk', 'more', 'walk']);
  });

  it('never emits an empty More_Row', () => {
    expect(kinds(ribbonRows(trailOf([1, 1, 1]), 0))).toEqual(['walk', 'walk', 'walk']);
    expect(kinds(ribbonRows(trailOf([1, 1]), 0, { maxWalkRows: 0 }))).toEqual(['walk', 'walk']);
    const four = ribbonRows(trailOf([1, 1, 1, 1]), 0);
    expect(four.find((r) => r.kind === 'more')).toMatchObject({ count: 1 });
  });

  it('applies the limit to the walks from It onward, after the covered row', () => {
    // It on walk 3 of 6: three walks remain, so they all fit.
    const fits = ribbonRows(trailOf([100, 100, 100, 100, 100, 100]), 350);
    expect(kinds(fits)).toEqual(['covered', 'walk', 'walk', 'walk']);
    // It on walk 2 of 6: four walks remain, so one is hidden.
    const rows = ribbonRows(trailOf([100, 100, 100, 100, 100, 100]), 250);
    expect(kinds(rows)).toEqual(['covered', 'walk', 'walk', 'more', 'walk']);
    expect(rows[3]).toEqual({ kind: 'more', count: 1, metres: 100 });
    // It on walk 1 of 7: six remain; walks 3 to 5 are hidden.
    const rows2 = ribbonRows(trailOf([100, 100, 100, 100, 100, 100, 100]), 150, { maxWalkRows: 3 });
    expect(kinds(rows2)).toEqual(['covered', 'walk', 'walk', 'more', 'walk']);
    expect(rows2[3]).toEqual({ kind: 'more', count: 3, metres: 300 });
  });

  it('sets isLast on the final walk only', () => {
    const rows = ribbonRows(trailOf([100, 100, 100, 100, 100]), 0);
    const last = walkRows(rows).filter((r) => r.isLast);
    expect(last).toHaveLength(1);
    expect(last[0].walkIndex).toBe(4);
  });

  it('does not mutate its inputs', () => {
    const t = trailOf([100, 200, 300]);
    const copy = structuredClone(t);
    const opts = { maxWalkRows: 2 };
    ribbonRows(t, 150, opts);
    expect(t).toEqual(copy);
    expect(opts).toEqual({ maxWalkRows: 2 });
  });
});

describe('ribbonRows properties', () => {
  const distanceArb = fc.oneof({ weight: 1, arbitrary: fc.constant(0) }, { weight: 4, arbitrary: fc.integer({ min: 1, max: 5000 }) });
  const trailArb = fc.array(distanceArb, { minLength: 0, maxLength: 12 }).map(trailOf);
  const caseArb = trailArb.chain((trail) =>
    fc
      .record({
        itDist: fc.oneof(
          fc.integer({ min: -10_000, max: -1 }),
          fc.constant(0),
          fc.double({ min: 0, max: Math.max(trail.total, 1), noNaN: true }),
          fc.constant(trail.total),
          fc.double({ min: trail.total, max: trail.total + 10_000, noNaN: true }),
          fc.constantFrom(NaN, Infinity, -Infinity),
        ),
        max: fc.option(fc.integer({ min: 0, max: 8 }), { nil: undefined }),
      })
      .map(({ itDist, max }) => ({ trail, itDist, max })),
  );
  const run = (c: { trail: Trail; itDist: number; max: number | undefined }) =>
    ribbonRows(c.trail, c.itDist, c.max === undefined ? undefined : { maxWalkRows: c.max });
  const cfg = { numRuns: 300 };

  it('conserves metres', () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const sum = run(c).reduce((s, r) => s + r.metres, 0);
        expect(Math.abs(sum - c.trail.total)).toBeLessThanOrEqual(1e-6 * Math.max(1, c.trail.total));
      }),
      cfg,
    );
  });

  it('has exactly one It for a non-empty trail', () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const n = walkRows(run(c)).filter((r) => r.hasIt).length;
        expect(n).toBe(c.trail.walks.length === 0 ? 0 : 1);
      }),
      cfg,
    );
  });

  it('bounds the walk rows', () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        expect(walkRows(run(c)).length).toBeLessThanOrEqual(Math.max(c.max ?? 3, 2));
      }),
      cfg,
    );
  });

  it('covers every walk once, in order', () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const rows = run(c);
        const covered: number[] = [];
        let next = 0;
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          if (r.kind === 'covered') {
            expect(i).toBe(0);
            for (let k = 0; k < r.count; k++) covered.push(next++);
          } else if (r.kind === 'walk') {
            expect(r.walkIndex).toBe(next);
            covered.push(next++);
          } else {
            expect(r.count).toBeGreaterThanOrEqual(1);
            expect(rows[i + 1]?.kind).toBe('walk');
            const after = rows[i + 1] as WalkRow;
            expect(after.walkIndex - next).toBe(r.count);
            for (let k = 0; k < r.count; k++) covered.push(next++);
          }
        }
        expect(covered).toEqual(c.trail.walks.map((_, i) => i));
      }),
      cfg,
    );
  });

  it('keeps itT within 0 to 1 and 0 off the It row', () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        for (const r of walkRows(run(c))) {
          expect(r.itT).toBeGreaterThanOrEqual(0);
          expect(r.itT).toBeLessThanOrEqual(1);
          if (!r.hasIt) expect(r.itT).toBe(0);
        }
      }),
      cfg,
    );
  });

  it('marks isLast on exactly the final walk row', () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const rows = walkRows(run(c));
        if (c.trail.walks.length === 0) return;
        const last = rows.filter((r) => r.isLast);
        expect(last).toHaveLength(1);
        expect(last[0].walkIndex).toBe(c.trail.walks.length - 1);
        expect(rows[rows.length - 1]).toBe(last[0]);
      }),
      cfg,
    );
  });

  it('puts It on the first walk whose end is beyond itDist', () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        if (c.trail.walks.length === 0) return;
        const d = Number.isFinite(c.itDist) ? Math.max(c.itDist, 0) : c.itDist === Infinity ? Infinity : 0;
        const idx = c.trail.cumEnd.findIndex((e) => d < e);
        const expected = idx === -1 ? c.trail.walks.length - 1 : idx;
        expect(itRow(run(c)).walkIndex).toBe(expected);
      }),
      cfg,
    );
  });

  it('never throws and never mutates', () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const before = structuredClone(c.trail);
        run(c);
        expect(c.trail).toEqual(before);
      }),
      cfg,
    );
  });
});

describe('dayLabel', () => {
  const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m, d, h, min).getTime();
  const now = at(2026, 10, 12, 15, 0); // Thu 12 Nov 2026

  it('says Today for the same local day', () => {
    expect(dayLabel(at(2026, 10, 12, 0, 1), now)).toBe('Today');
    expect(dayLabel(at(2026, 10, 12, 23, 59), now)).toBe('Today');
  });

  it('says Yesterday for the day before, even a few minutes earlier', () => {
    expect(dayLabel(at(2026, 10, 11, 9, 0), now)).toBe('Yesterday');
    expect(dayLabel(at(2026, 10, 11, 23, 59), at(2026, 10, 12, 0, 1))).toBe('Yesterday');
  });

  it('says the weekday for 2 to 6 days ago', () => {
    expect(dayLabel(at(2026, 10, 10), now)).toBe('Tue');
    expect(dayLabel(at(2026, 10, 6), now)).toBe('Fri');
  });

  it('says day and month from 7 days ago', () => {
    expect(dayLabel(at(2026, 10, 5), now)).toBe('5 Nov');
    expect(dayLabel(at(2026, 9, 1), now)).toBe('1 Oct');
  });

  it('appends the year when it differs', () => {
    expect(dayLabel(at(2025, 10, 12), now)).toBe('12 Nov 2025');
    expect(dayLabel(at(2026, 11, 28), at(2027, 0, 5))).toBe('28 Dec 2026');
  });

  it('does not add a year for recent days across a year boundary', () => {
    expect(dayLabel(at(2026, 11, 31), at(2027, 0, 1))).toBe('Yesterday');
    expect(dayLabel(at(2026, 11, 29), at(2027, 0, 1))).toBe('Tue');
  });

  it('says Today for a future time', () => {
    expect(dayLabel(at(2026, 10, 13, 8), now)).toBe('Today');
    expect(dayLabel(at(2030, 0, 1), now)).toBe('Today');
  });

  it('crosses a month boundary', () => {
    expect(dayLabel(at(2026, 1, 28), at(2026, 2, 2))).toBe('Sat');
    expect(dayLabel(at(2026, 1, 28), at(2026, 2, 1))).toBe('Yesterday');
  });

  it('writes September as Sep', () => {
    expect(dayLabel(at(2026, 8, 3), now)).toBe('3 Sep');
  });

  it('counts calendar days across daylight-saving changes', () => {
    // Dates around the spring and autumn changes of Europe and the US, built with local constructors.
    for (const [m, d] of [[2, 8], [2, 29], [9, 25], [10, 1]] as const) {
      const evening = at(2026, m, d, 23, 30);
      const nextEarly = at(2026, m, d + 1, 0, 30);
      expect(dayLabel(evening, nextEarly)).toBe('Yesterday');
      expect(dayLabel(at(2026, m, d, 0, 30), at(2026, m, d, 23, 30))).toBe('Today');
      expect(dayLabel(at(2026, m, d, 0, 30), at(2026, m, d + 7, 0, 30))).toMatch(/^\d{1,2} [A-Z][a-z]{2}$/);
      expect(dayLabel(at(2026, m, d, 23, 30), at(2026, m, d + 6, 0, 30))).toBe(
        ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(2026, m, d).getDay()],
      );
    }
  });

  it('returns Today for non-finite input', () => {
    expect(dayLabel(NaN, now)).toBe('Today');
    expect(dayLabel(now, NaN)).toBe('Today');
    expect(dayLabel(Infinity, now)).toBe('Today');
  });
});

describe('rangeLabel', () => {
  const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m, d, h, min).getTime();
  const now = at(2026, 10, 12, 15, 0);

  it('returns one label when both ends match', () => {
    expect(rangeLabel(at(2026, 10, 10, 8), at(2026, 10, 10, 20), now)).toBe('Tue');
  });

  it('joins different labels with "to"', () => {
    expect(rangeLabel(at(2026, 10, 5), at(2026, 10, 12, 9), now)).toBe('5 Nov to Today');
    expect(rangeLabel(at(2026, 10, 10), at(2026, 10, 11), now)).toBe('Tue to Yesterday');
  });

  it('equals dayLabel when both ends are the same (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2024, max: 2027 }),
        fc.integer({ min: 0, max: 11 }),
        fc.integer({ min: 1, max: 28 }),
        fc.integer({ min: 0, max: 23 }),
        (y, m, d, h) => {
          const a = at(y, m, d, h);
          expect(rangeLabel(a, a, now)).toBe(dayLabel(a, now));
        },
      ),
      { numRuns: 200 },
    );
  });
});
