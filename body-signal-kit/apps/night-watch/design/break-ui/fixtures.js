// Break-ui fixtures for Night Watch (dev only, never shipped). Paste into the
// console on the app, or run through Playwright: it writes worst-case tapes
// straight into the app's IndexedDB at the same boundary the app uses.
// Cases: zero events over 6 h, a heavy 8 h night (300 events, 60 pauses),
// a 40-second night, and 14 tapes for the history shelf.
async function nightWatchFixtures() {
  const db = await new Promise((res, rej) => {
    const r = indexedDB.open('night-watch', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('sessions', { keyPath: 'id' }).createIndex('app', 'app'); d.createObjectStore('blobs'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const put = (s) => new Promise((res) => { const t = db.transaction('sessions', 'readwrite'); t.objectStore('sessions').put(s); t.oncomplete = res; });
  let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const night = (h, m) => { const d = new Date(); d.setDate(d.getDate() - 1); d.setHours(h, m, 7, 0); return d.getTime(); };
  function tape(id, clockStart, duration, nSnore, nPause, nSound) {
    const entries = []; let k = 0;
    for (let i = 0; i < nSnore; i++) { const s = rnd() * duration; entries.push({ id: 'e' + ++k, event: { kind: 'snore', start: s, end: s + 1.5, peakExcess: 14 + rnd() * 20 }, clipKey: i % 9 === 0 ? `${id}/c${k}` : undefined, wave: Array.from({ length: 48 }, () => rnd()) }); }
    for (let i = 0; i < nPause; i++) { const s = rnd() * duration, d = 10 + rnd() * 50; entries.push({ id: 'e' + ++k, event: { kind: 'pause', start: s, end: s + d, duration: d, breathInterval: 4 }, clipKey: `${id}/c${k}` }); }
    for (let i = 0; i < nSound; i++) { const s = rnd() * duration; entries.push({ id: 'e' + ++k, event: { kind: 'sound', start: s, end: s + 2, peakExcess: 20 } }); }
    const level = []; for (let t = 0; t < duration; t += 10) level.push([t, nSnore ? Math.round(rnd() * 40) : Math.round(rnd() * 4)]);
    const pauses = entries.filter((e) => e.event.kind === 'pause');
    const summary = { duration, snoreEvents: nSnore, snoreMinutes: Math.min(Math.round(duration / 60), Math.round(nSnore / 2)), pauses: nPause,
      longestPause: pauses.reduce((m, p) => Math.max(m, p.event.duration), 0), pausesPerHour: Math.round(nPause / (duration / 3600) * 10) / 10,
      loudestSnore: 30, clockStart, entries, level };
    return { id, app: 'night-watch', mode: 'live', startedAt: clockStart, endedAt: clockStart + duration * 1000, summary };
  }
  await put(tape('fx-zero', night(23, 2), 6 * 3600, 0, 0, 0));
  await put(tape('fx-heavy', night(22, 48), 8 * 3600 + 1234, 230, 60, 10));
  await put(tape('fx-short', night(1, 30), 40, 0, 0, 1));
  for (let i = 0; i < 11; i++) await put(tape('fx-shelf-' + i, night(23, 30) - (i + 2) * 86400000, 7 * 3600, 40, 2, 1));
  return 'ok';
}
