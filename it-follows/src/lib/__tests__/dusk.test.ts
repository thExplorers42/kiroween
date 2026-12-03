import { afterEach, describe, expect, it, vi } from 'vitest';
import { duskAlertDue, isDusk, sunTimes } from '../dusk';

const MIN = 60_000;
const HOUR = 3_600_000;
const TOL = 10 * MIN;

// [lon, lat], GeoJSON order
const EDINBURGH: [number, number] = [-3.1883, 55.9533];
const TROMSO: [number, number] = [18.96, 69.65];

function expectNear(actual: number, expected: number) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(TOL);
}

describe('sunTimes', () => {
  // Expected values: NOAA solar calculator (sunrise equation, altitude -0.833 degrees), worked
  // by hand from solar noon and day length for each place and date.
  it('Edinburgh, 3 December 2026: sunrise 08:25 UTC, sunset 15:41 UTC (NOAA)', () => {
    const s = sunTimes(Date.UTC(2026, 11, 3, 12, 0), 55.9533, -3.1883)!;
    expectNear(s.sunrise, Date.UTC(2026, 11, 3, 8, 25));
    expectNear(s.sunset, Date.UTC(2026, 11, 3, 15, 41));
    // The brief says sunrise near 08:30 and sunset near 15:40: both are within tolerance too.
    expectNear(s.sunrise, Date.UTC(2026, 11, 3, 8, 30));
    expectNear(s.sunset, Date.UTC(2026, 11, 3, 15, 40));
  });

  it('Edinburgh, 21 June: sunrise 03:26 UTC, sunset 21:03 UTC (NOAA)', () => {
    const s = sunTimes(Date.UTC(2026, 5, 21, 12, 0), 55.9533, -3.1883)!;
    expectNear(s.sunrise, Date.UTC(2026, 5, 21, 3, 26));
    expectNear(s.sunset, Date.UTC(2026, 5, 21, 21, 3));
  });

  it('Quito (near the equator), 3 December: about 10:59 and 23:09 UTC', () => {
    const s = sunTimes(Date.UTC(2026, 11, 3, 17, 0), -0.18, -78.47)!;
    expectNear(s.sunrise, Date.UTC(2026, 11, 3, 10, 59));
    expectNear(s.sunset, Date.UTC(2026, 11, 3, 23, 9));
  });

  it('Sydney, December: sunrise about 18:37 UTC the day before, sunset about 08:52 UTC', () => {
    const s = sunTimes(Date.UTC(2026, 11, 3, 2, 0), -33.8688, 151.2093)!;
    expectNear(s.sunrise, Date.UTC(2026, 11, 2, 18, 37));
    expectNear(s.sunset, Date.UTC(2026, 11, 3, 8, 52));
  });

  it('returns null for polar day and polar night in Tromsø', () => {
    expect(sunTimes(Date.UTC(2026, 5, 21, 12, 0), 69.65, 18.96)).toBeNull();
    expect(sunTimes(Date.UTC(2026, 11, 21, 12, 0), 69.65, 18.96)).toBeNull();
  });

  it('returns null for unusable input', () => {
    const t = Date.UTC(2026, 11, 3);
    expect(sunTimes(NaN, 55, 0)).toBeNull();
    expect(sunTimes(t, NaN, 0)).toBeNull();
    expect(sunTimes(t, 55, NaN)).toBeNull();
    expect(sunTimes(Infinity, 55, 0)).toBeNull();
    expect(sunTimes(t, 90.5, 0)).toBeNull();
    expect(sunTimes(t, -91, 0)).toBeNull();
    expect(sunTimes(t, 90, 0)).toBeNull();
  });

  it('always puts sunrise before sunset', () => {
    for (const [lat, lon] of [[55.95, -3.19], [-33.87, 151.21], [0, 0], [-0.18, -78.47], [40.7, -74], [64, 170], [-45, -170]]) {
      for (let m = 0; m < 12; m++) {
        const s = sunTimes(Date.UTC(2026, m, 15, 12), lat, lon);
        if (s) expect(s.sunrise).toBeLessThan(s.sunset);
      }
    }
  });

  it('gives one result for every t inside the same solar day', () => {
    const a = sunTimes(Date.UTC(2026, 11, 3, 0, 30), 55.9533, -3.1883);
    const b = sunTimes(Date.UTC(2026, 11, 3, 12, 0), 55.9533, -3.1883);
    const c = sunTimes(Date.UTC(2026, 11, 3, 23, 0), 55.9533, -3.1883);
    expect(a).not.toBeNull();
    expect(b).toEqual(a);
    expect(c).toEqual(a);
  });
});

describe('isDusk', () => {
  const t = Date.UTC(2026, 11, 3, 12, 0);
  const s = sunTimes(t, EDINBURGH[1], EDINBURGH[0])!;

  it('is true from 30 minutes before sunset', () => {
    expect(isDusk(s.sunset - 30 * MIN - 1, EDINBURGH)).toBe(false);
    expect(isDusk(s.sunset - 30 * MIN, EDINBURGH)).toBe(true);
    expect(isDusk(s.sunset, EDINBURGH)).toBe(true);
    expect(isDusk(s.sunset + 2 * HOUR, EDINBURGH)).toBe(true);
  });

  it('counts the early morning until sunrise', () => {
    expect(isDusk(s.sunrise - 1, EDINBURGH)).toBe(true);
    expect(isDusk(s.sunrise, EDINBURGH)).toBe(false);
    expect(isDusk(Date.UTC(2026, 11, 3, 0, 30), EDINBURGH)).toBe(true);
  });

  it('is false in the middle of the day', () => {
    expect(isDusk(t, EDINBURGH)).toBe(false);
  });

  it('uses the local clock without a location', () => {
    const at = (h: number, m: number) => new Date(2026, 5, 10, h, m).getTime();
    expect(isDusk(at(17, 29), null)).toBe(false);
    expect(isDusk(at(17, 30), null)).toBe(true);
    expect(isDusk(at(23, 59), null)).toBe(true);
    expect(isDusk(at(0, 0), null)).toBe(true);
    expect(isDusk(at(5, 59), null)).toBe(true);
    expect(isDusk(at(6, 0), null)).toBe(false);
    expect(isDusk(at(12, 0), null)).toBe(false);
  });

  it('uses the local clock where the sun does not rise or set', () => {
    const at = (h: number, m: number) => new Date(2026, 5, 21, h, m).getTime();
    expect(isDusk(at(17, 29), TROMSO)).toBe(false);
    expect(isDusk(at(17, 30), TROMSO)).toBe(true);
    expect(isDusk(at(5, 59), TROMSO)).toBe(true);
    expect(isDusk(at(6, 0), TROMSO)).toBe(false);
  });

  it('is false, and does not throw, for a non-finite now', () => {
    expect(isDusk(NaN, EDINBURGH)).toBe(false);
    expect(isDusk(NaN, null)).toBe(false);
  });
});

describe('duskAlertDue', () => {
  const now = Date.UTC(2026, 11, 3, 16, 30); // after sunset in Edinburgh
  const base = { now, lonLat: EDINBURGH, lead: 500, eta: 2 * HOUR, caught: false, walks: 3, lastAlertAt: 0 };

  it('is due when everything holds', () => {
    expect(duskAlertDue(base)).toBe(true);
  });

  it('fails when each condition is false in turn', () => {
    expect(duskAlertDue({ ...base, walks: 0 })).toBe(false);
    expect(duskAlertDue({ ...base, caught: true })).toBe(false);
    expect(duskAlertDue({ ...base, now: Date.UTC(2026, 11, 3, 12, 0) })).toBe(false);
    expect(duskAlertDue({ ...base, lead: 5000, eta: 20 * HOUR })).toBe(false);
    expect(duskAlertDue({ ...base, lastAlertAt: now - HOUR })).toBe(false);
  });

  it('accepts either a short lead or a short ETA', () => {
    expect(duskAlertDue({ ...base, lead: 5000, eta: 2 * HOUR })).toBe(true);
    expect(duskAlertDue({ ...base, lead: 500, eta: 20 * HOUR })).toBe(true);
  });

  it('uses strict boundaries for the lead', () => {
    const far = 20 * HOUR;
    expect(duskAlertDue({ ...base, lead: 999, eta: far })).toBe(true);
    expect(duskAlertDue({ ...base, lead: 1000, eta: far })).toBe(false);
  });

  it('uses strict boundaries for the ETA', () => {
    expect(duskAlertDue({ ...base, lead: 1000, eta: 8 * HOUR - 1 })).toBe(true);
    expect(duskAlertDue({ ...base, lead: 1000, eta: 8 * HOUR })).toBe(false);
  });

  it('needs more than 10 hours since the last alert', () => {
    expect(duskAlertDue({ ...base, lastAlertAt: now - 10 * HOUR })).toBe(false);
    expect(duskAlertDue({ ...base, lastAlertAt: now - 10 * HOUR - 1 })).toBe(true);
  });

  it('treats lastAlertAt 0 as long ago', () => {
    expect(duskAlertDue({ ...base, lastAlertAt: 0 })).toBe(true);
  });

  it('handles Infinity and NaN', () => {
    expect(duskAlertDue({ ...base, lead: 5000, eta: Infinity })).toBe(false);
    expect(duskAlertDue({ ...base, lead: 5000, eta: NaN })).toBe(false);
    expect(duskAlertDue({ ...base, lead: NaN, eta: 2 * HOUR })).toBe(true);
    expect(duskAlertDue({ ...base, lead: NaN, eta: NaN })).toBe(false);
    expect(duskAlertDue({ ...base, lead: Infinity, eta: Infinity })).toBe(false);
  });

  it('does not throw for odd numbers', () => {
    for (const x of [NaN, Infinity, -Infinity, -1, 0]) {
      expect(() => duskAlertDue({ now: x, lonLat: null, lead: x, eta: x, caught: false, walks: 1, lastAlertAt: x })).not.toThrow();
    }
  });

  it('uses the clock fallback when there is no location', () => {
    const evening = new Date(2026, 5, 10, 18, 0).getTime();
    const noon = new Date(2026, 5, 10, 12, 0).getTime();
    expect(duskAlertDue({ ...base, now: evening, lonLat: null })).toBe(true);
    expect(duskAlertDue({ ...base, now: noon, lonLat: null })).toBe(false);
  });
});

describe('clock use', () => {
  afterEach(() => vi.restoreAllMocks());

  it('never calls Date.now', () => {
    const spy = vi.spyOn(Date, 'now');
    const now = Date.UTC(2026, 11, 3, 16, 30);
    sunTimes(now, 55.9533, -3.1883);
    isDusk(now, EDINBURGH);
    isDusk(now, null);
    duskAlertDue({ now, lonLat: EDINBURGH, lead: 1, eta: 1, caught: false, walks: 1, lastAlertAt: 0 });
    expect(spy).not.toHaveBeenCalled();
  });
});
