// The autopilot: one deterministic playing policy, shared by the sim and the
// staged screenshots, so a screenshot frame is a position the real rules can
// reach and the sim's receipt is a game the autopilot really played.
//
// Policy, in order:
//  1. No word fits the gap -> PASS (10s, draw 3 fresh letters).
//  2. Endgame (gap <= 24 ft): play a word that lands exactly on 120 ft.
//  3. A gust fires inside this word's 25 seconds: play the shortest word
//     strong enough to hold it; if none is strong enough, play the shortest
//     word and brace it first (a nail is cheaper than a cracked plank).
//  4. Otherwise: play near the average length the bridge still needs
//     (gap / nails left), so the bridge is built in the nails available;
//     a word too short late can strand the bridge past the longest plank.
import { BRIDGE, GUSTS } from './config.js';
import { advanceClock, bracePlank, finishGame, gapFeet, latestUnbanked, layPlank, passTurn, plankFeet } from './span.js';
import { canAffordReinforce } from './nails.js';
import { nextGust, secondsToNextGust } from './gusts.js';
import { spellableWords, wordStrength } from './words.js';

/** Words from the rack that fit the remaining gap, strongest first. */
export function fittingWords(state) {
  const gap = gapFeet(state);
  return spellableWords(state.rack).filter((w) => plankFeet(w) <= gap);
}

/**
 * Pick the word to play now. Returns the word, or null when nothing fits
 * (the caller passes instead).
 *
 * Feasibility floor first: after this plank, the gap must still be closable
 * with the nails left (longest plank 24 ft), so a short word late is refused
 * when only long words can still finish the bridge. Then:
 *  - endgame (gap <= 24 ft): a word that lands exactly on 120 ft;
 *  - a gust fires inside this word's 25 seconds: the shortest word strong
 *    enough to hold it;
 *  - otherwise: the word whose length is closest to the average the bridge
 *    still needs (gap / nails left), so the bridge is built in the nails
 *    available instead of stalling at 9 ft a plank.
 */
export function chooseWord(state) {
  const gap = gapFeet(state);
  const fitting = fittingWords(state).filter(
    (w) => plankFeet(w) >= gap - BRIDGE.maxWord * BRIDGE.feetPerLetter * (state.nails - 1),
  );
  if (fitting.length === 0) return null;
  const gust = nextGust(state);
  const toGust = secondsToNextGust(state);
  // Endgame: land exactly on 120 ft. Among exact fits, take the strongest
  // (it is the plank the last gust will test).
  if (gap <= BRIDGE.maxWord * BRIDGE.feetPerLetter) {
    const exact = fitting.filter((w) => plankFeet(w) === gap);
    if (exact.length > 0) {
      return exact.sort((a, b) => wordStrength(b) - wordStrength(a))[0];
    }
  }
  // A gust fires inside this word's 25 seconds: it will test this plank.
  if (gust !== null && toGust <= BRIDGE.wordSeconds) {
    const strong = fitting.filter((w) => wordStrength(w) >= gust.strength);
    if (strong.length > 0) {
      return strong.sort((a, b) => a.length - b.length || wordStrength(b) - wordStrength(a))[0];
    }
  }
  // Finish planning: with 1 nail left after this word, the last plank must
  // land exactly, so leave a gap a 3- or 4-letter word closes (9 or 12 ft);
  // with 2 nails left, leave 18-24 ft (two ordinary planks). A gap of 21 or
  // 24 ft with one nail left needs a rare 7-8 letter word and stalls.
  const nailsAfter = state.nails - 1;
  const wantRemainder = nailsAfter === 1 ? [9, 12] : nailsAfter === 2 ? [18, 21, 24, 15] : [];
  if (wantRemainder.length > 0) {
    const planned = fitting.filter((w) => wantRemainder.includes(gap - plankFeet(w)));
    if (planned.length > 0) {
      return planned.sort((a, b) => wordStrength(b) - wordStrength(a))[0];
    }
  }
  // Otherwise play near the average length the bridge still needs.
  const targetLen = gap / (BRIDGE.feetPerLetter * state.nails);
  return [...fitting].sort(
    (a, b) =>
      Math.abs(a.length - targetLen) - Math.abs(b.length - targetLen) ||
      wordStrength(b) - wordStrength(a),
  )[0];
}

/**
 * One autopilot turn: lay a word (bracing it first when the gust inside this
 * turn would crack it), or pass when nothing fits. Returns 'played',
 * 'passed' or 'done'.
 *
 * Tactical pass: when the next gust is 25-60s away, the plank it tests will
 * be the NEXT one laid, not the current one — so if the rack holds no word
 * strong enough to survive that gust, passing now (10s, 3 fresh letters)
 * fishes for a stronger word instead of laying a plank the gust will crack.
 * Capped at 6 tactical passes a game so a bad rack cannot stall forever.
 */
export function autopilotTurn(state) {
  if (state.over) return 'done';
  const gust = nextGust(state);
  const toGust = secondsToNextGust(state);
  // Only before gusts 2-3: gust 1 arrives while the bridge is still being
  // built, but the later gusts fire after most bridges would already be
  // finished — fishing for a stronger word here is what stretches a winning
  // game across all three gusts instead of ending before the last.
  if (gust !== null && state.gustIndex >= 1 && toGust > BRIDGE.wordSeconds && toGust <= 60 && (state.tacticalPasses ?? 0) < 6 && state.clock > 60) {
    const fitting = fittingWords(state);
    const best = fitting.reduce((m, w) => Math.max(m, wordStrength(w)), -1);
    // The gust fires after the next word is laid, so it tests a FUTURE plank,
    // not the one exposed now: passing to fish for a stronger word is safe
    // whenever the rack's best word would not survive the gust.
    if (best < gust.strength && fitting.length > 0) {
      state.tacticalPasses = (state.tacticalPasses ?? 0) + 1;
      passTurn(state);
      return 'passed';
    }
  }
  const word = chooseWord(state);
  if (word === null) {
    passTurn(state);
    return 'passed';
  }
  const laid = layPlank(state, word);
  if (!laid.ok) return 'done';
  // The gust fires before the next word is laid: brace this plank now if it
  // would crack and a nail can be spared for the finish.
  if (
    gust !== null &&
    toGust <= BRIDGE.wordSeconds &&
    laid.plank.strength < gust.strength &&
    canAffordReinforce(state)
  ) {
    bracePlank(state);
  }
  advanceClock(state, BRIDGE.wordSeconds);
  if (!state.over && state.span === BRIDGE.gapFeet) {
    finishGame(state, true, 'CART ROLLS ACROSS — 120 FT SPANNED');
  }
  return 'played';
}

/** Gust names and strengths, for logs and frames. */
export function gustList() {
  return GUSTS.map((g) => `${g.name} ${g.strength}`).join(', ');
}
