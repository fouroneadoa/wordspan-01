// The gusts: the storm's three numbered threats. A gust fires when the storm
// clock reaches its remaining-seconds mark and tests the newest unbanked
// plank: strength >= gust holds and banks the plank for good, strength < gust
// cracks it off the bridge. The schedule and the test are pure functions so
// the sim, the screenshots and the live game all agree on them.
import { GUSTS } from './config.js';

/** The next gust that has not fired yet, or null when all three are past. */
export function nextGust(state) {
  return state.gustIndex < GUSTS.length ? GUSTS[state.gustIndex] : null;
}

/** Seconds until the next gust fires (from the current clock). */
export function secondsToNextGust(state) {
  const gust = nextGust(state);
  return gust === null ? Infinity : state.clock - gust.atRemaining;
}

/**
 * Test one plank against one gust strength. Returns 'hold' or 'crack'.
 * A hold banks the plank; a crack is applied by the caller (span.js).
 */
export function testPlank(plank, gustStrength) {
  return plank.strength >= gustStrength ? 'hold' : 'crack';
}

/** One-line summary of the gust schedule for the HUD and the audit strip. */
export function gustScheduleText() {
  return GUSTS.map((g) => `${g.name} ${g.strength} @ ${Math.floor(g.atRemaining / 60)}:${String(g.atRemaining % 60).padStart(2, '0')}`).join('  ·  ');
}
