// The nail economy: 12 nails, one per plank, one more per steel brace. Nails
// are the game's real currency — every plank and every reinforce spends one,
// a cracked plank never gives its nail back, and the last nail is the last
// plank. These helpers keep the arithmetic in one place.
import { BRIDGE } from './config.js';

/** Nails spent so far (planks + reinforces). */
export function nailsSpent(state) {
  return state.nailsUsed;
}

/** Nails still in the box. */
export function nailsLeft(state) {
  return state.nails;
}

/**
 * Fewest planks that can still close the gap (longest plank is 24 ft), so the
 * fewest nails the finish still needs. The autopilot never reinforces below
 * this reserve.
 */
export function nailsNeededToFinish(state) {
  const gap = BRIDGE.gapFeet - state.span;
  if (gap <= 0) return 0;
  return Math.ceil(gap / (BRIDGE.maxWord * BRIDGE.feetPerLetter));
}

/** True when reinforcing now still leaves enough nails to finish the bridge. */
export function canAffordReinforce(state) {
  return state.nails - 1 >= nailsNeededToFinish(state);
}

/** True when the player can still lay at least one more plank. */
export function canLayPlank(state) {
  return state.nails >= 1;
}
