import { fmtDist, fmtInt, agoPhrase, whenPhrase } from './stats';
import type { FollowerState, Trail, TrailPoint } from './follower';

/** The sentence that says where It is, in your own terms. */
export function whereLine(o: {
  st: FollowerState;
  trail: Trail;
  itPoint: TrailPoint | null;
  street: string | null;
  now: number;
  calm: boolean;
}): string {
  const { st, trail, itPoint, street, now, calm } = o;
  if (!trail.walks.length) return calm ? 'Nothing is following yet.' : 'Nothing is following you. Yet.';
  if (!itPoint) return 'It is somewhere off the map, on steps you logged by hand.';
  const w = trail.walks[itPoint.walkIndex];
  const walkBit = itPoint.offMap
    ? 'somewhere off the map, on steps you logged by hand'
    : `${street ? `on ${street}, ` : ''}on the walk you took ${agoPhrase(w.start, now)}`;
  if (st.caught) return calm ? `It caught up, ${walkBit}.` : `It is right behind you, ${walkBit}.`;
  // The distance is already the big numeral above this line; say where, not how far.
  return `It is ${walkBit}.`;
}

export function etaLine(st: FollowerState, now: number, calm: boolean): string {
  if (st.caught) return calm ? 'Walk 1 km in one go to get ahead again.' : 'Walk 1 km in one go and It loses your trail.';
  const when = whenPhrase(now + st.eta, now);
  if (st.stalledUntil)
    return st.stallReason === 'rest-day'
      ? `You spent a rest day. It waits, and starts again ${whenPhrase(st.stalledUntil, now)}.`
      : `It lost your trail. It starts again ${whenPhrase(st.stalledUntil, now)}.`;
  return calm ? `If you rest, It catches up ${when}.` : `If you rest, It reaches you ${when}.`;
}

/** What a GPX import adds to the trail, in one line. */
export function importAddedLine(distance: number, steps: number, count: number): string {
  return `Adds ${count} ${count === 1 ? 'walk' : 'walks'}, ${fmtDist(distance)} and ${fmtInt(steps)} steps to your trail.`;
}

/**
 * What the lead looks like once the selected walks are imported.
 * Each message has a normal and a calm variant next to each other.
 */
export function importImpactLines(o: {
  after: FollowerState;
  hadTrail: boolean;
  now: number;
  calm: boolean;
}): string[] {
  const { after, hadTrail, now, calm } = o;
  const lines: string[] = [];
  if (!hadTrail) lines.push('This is the start of your trail.');
  if (after.caught) {
    lines.push(
      calm
        ? 'With these walks the follower is at your last recorded step. Walk 1 km in one go to get ahead again.'
        : 'It has caught up with this history. Walk 1 km in one go and it loses your trail.',
    );
    lines.push('No walk, streak or score is lost.');
    return lines;
  }
  lines.push(calm ? `Your lead will be ${fmtDist(after.lead)}.` : `It will be ${fmtDist(after.lead)} behind you.`);
  lines.push(etaLine(after, now, calm));
  return lines;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "your walk from this morning", "yesterday's walk", "your Tuesday walk", "your walk on 12 Nov". */
export function walkRef(start: number, now: number): string {
  const day = (t: number) => {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const days = Math.round((day(now) - day(start)) / 86_400_000);
  const h = new Date(start).getHours();
  if (days <= 0) return `your walk from ${h < 12 ? 'this morning' : h < 17 ? 'this afternoon' : 'this evening'}`;
  if (days === 1) return "yesterday's walk";
  if (days < 7) return `your ${DAYS[new Date(start).getDay()]} walk`;
  if (days < 14) return `your walk last ${DAYS[new Date(start).getDay()]}`;
  return `your walk on ${new Date(start).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
}
