import { fmtDist, agoPhrase, whenPhrase } from './stats';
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
  if (!itPoint) return '';
  const w = trail.walks[itPoint.walkIndex];
  const walkBit = itPoint.offMap
    ? 'somewhere off the map, on steps you logged by hand'
    : `${street ? `on ${street}, ` : ''}on the walk you took ${agoPhrase(w.start, now)}`;
  if (st.caught) return calm ? `It caught up, ${walkBit}.` : `It is right behind you, ${walkBit}.`;
  return `It is ${fmtDist(st.lead)} behind you, ${walkBit}.`;
}

export function etaLine(st: FollowerState, now: number, calm: boolean): string {
  if (st.caught) return calm ? 'Walk 1 km in one go to get ahead again.' : 'Walk 1 km in one go and it loses your trail.';
  const when = whenPhrase(now + st.eta, now);
  if (st.stalledUntil) return `It lost your trail. It starts again ${whenPhrase(st.stalledUntil, now)}.`;
  return calm ? `If you rest, it catches up ${when}.` : `If you rest, it reaches you ${when}.`;
}
