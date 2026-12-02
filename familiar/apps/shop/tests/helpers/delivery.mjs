import fc from 'fast-check';

export const METHODS = ['tracked48', 'nextday', 'collect'];

/** Last Sunday of a month, as a UTC day of month. */
function lastSunday(year, month) {
  const last = new Date(Date.UTC(year, month + 1, 0));
  return last.getUTCDate() - last.getUTCDay();
}

/** Independent oracle: UK clock-change rules (01:00 UTC on the last Sunday of March and October). */
export function ukWallClock(date) {
  const y = date.getUTCFullYear();
  const start = Date.UTC(y, 2, lastSunday(y, 2), 1);
  const end = Date.UTC(y, 9, lastSunday(y, 9), 1);
  const bst = date.getTime() >= start && date.getTime() < end;
  const shifted = new Date(date.getTime() + (bst ? 3600000 : 0));
  return { hour: shifted.getUTCHours(), minute: shifted.getUTCMinutes(), second: shifted.getUTCSeconds() };
}

export const instantArb = fc.date({ min: new Date('2026-01-01T00:00:00Z'), max: new Date('2027-12-31T23:59:59Z'), noInvalidDate: true });
export const beforeCutOff = new Date('2026-12-02T13:59:59Z'); // GMT in December
export const atCutOff = new Date('2026-12-02T14:00:00Z');

export const detailsArb = fc.record({
  email: fc.oneof(fc.constant('sam@example.com'), fc.string(), fc.constant('  ')),
  fullName: fc.oneof(fc.constant('Sam Wickham'), fc.string(), fc.constant(' ')),
  line1: fc.oneof(fc.constant('12 Beeswax Lane'), fc.string(), fc.constant(' ')),
  town: fc.oneof(fc.constant('Hollowmere'), fc.string(), fc.constant('\t')),
  postcode: fc.oneof(fc.constantFrom('SW1A 1AA', 'm11ae', '90210', 'K1A 0B1', ''), fc.string()),
  method: fc.constantFrom(...METHODS, null, undefined, 'courier')
}, { noNullPrototype: true });

export const validDetails = { email: 'sam@example.com', fullName: 'Sam Wickham', line1: '12 Beeswax Lane', town: 'Hollowmere', postcode: 'SW1A 1AA', method: 'tracked48' };

export function memoryStorage(initial = {}) {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
}
export const throwingStorage = {
  getItem() { throw new Error('denied'); },
  setItem() { throw new Error('denied'); }
};
