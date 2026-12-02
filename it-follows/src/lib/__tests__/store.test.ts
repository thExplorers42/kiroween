// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { emptyData, load, save, validOrigin } from '../store';

describe('origin storage', () => {
  beforeEach(() => localStorage.clear());

  it('round-trips a valid origin through save and load', () => {
    const d = { ...emptyData('real'), origin: { at: 1_700_000_000_000, dist: 1234 } };
    save(d);
    expect(load('real')?.origin).toEqual({ at: 1_700_000_000_000, dist: 1234 });
  });

  it('drops a malformed origin on load', () => {
    for (const bad of [{ at: 'x', dist: 1 }, { at: 1, dist: -5 }, { at: 1 }, { at: 1, dist: null }, 'nope', 7]) {
      localStorage.setItem('itfollows:v1:real', JSON.stringify({ ...emptyData('real'), origin: bad }));
      expect(load('real')?.origin).toBeUndefined();
    }
    expect(validOrigin({ at: Number.POSITIVE_INFINITY, dist: 1 })).toBeUndefined();
  });

  it('loads data without an origin unchanged', () => {
    save(emptyData('real'));
    const d = load('real');
    expect(d).not.toBeNull();
    expect('origin' in d!).toBe(false);
  });
});
