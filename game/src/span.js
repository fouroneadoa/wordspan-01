// The bridge itself: game state, plank laying, span totals, tower banking and
// the final score. Every rule the sim, the screenshots and the live game use
// lives here, so the three can never disagree.
//
// A plank: { word, letters, feet, strength, reinforced, banked, cracked }.
// `feet` is letters x 3; `strength` is the letter-value sum, doubled when the
// plank is reinforced with a steel brace. A plank that cracks is removed from
// the bridge (its span and its nail are gone for good) and recorded in log.
import { BRIDGE, GUSTS, SCORE } from './config.js';
import { drawFromBag, makeBag, mulberry32 } from './random.js';
import { canSpell, isWord, wordStrength } from './words.js';

/** Plank length in feet: one letter lays three feet of bridge. */
export function plankFeet(word) {
  return String(word).length * BRIDGE.feetPerLetter;
}

/** Feet still open: the gap the next plank must not overshoot. */
export function gapFeet(state) {
  return BRIDGE.gapFeet - state.span;
}

/** Feet spanned by planks still standing (banked + unbanked, never cracked). */
export function spanFeet(state) {
  return state.planks.filter((p) => !p.cracked).reduce((sum, p) => sum + p.feet, 0);
}

/** The newest plank that is still standing and not yet banked, or null. */
export function latestUnbanked(state) {
  for (let i = state.planks.length - 1; i >= 0; i -= 1) {
    const p = state.planks[i];
    if (!p.cracked && !p.banked) return p;
  }
  return null;
}

/** Fresh game state for a seed. The rack is drawn from the seeded bag. */
export function createGame(seed) {
  const rng = mulberry32(seed);
  const bag = makeBag(rng);
  const state = {
    seed,
    rng,
    bag,
    clock: BRIDGE.stormSeconds, // seconds left on the storm clock
    elapsed: 0,
    nails: BRIDGE.nails,
    nailsUsed: 0,
    rack: drawFromBag(bag, rng, BRIDGE.rackSize),
    planks: [],
    span: 0,
    towersCrossed: BRIDGE.towersFeet.map(() => false),
    gustIndex: 0, // next gust to fire
    gustsHeld: 0,
    gustsCracked: 0,
    passes: 0,
    reinforces: 0,
    wordsPlayed: [],
    log: [],
    over: false,
    won: false,
    endReason: '',
  };
  return state;
}

/** Remove the played letters from the rack and draw replacements. */
function replenishRack(state, word) {
  const need = {};
  for (const ch of word.toUpperCase()) need[ch] = (need[ch] ?? 0) + 1;
  state.rack = state.rack.filter((ch) => {
    if ((need[ch] ?? 0) > 0) {
      need[ch] -= 1;
      return false;
    }
    return true;
  });
  const drawn = drawFromBag(state.bag, state.rng, BRIDGE.rackSize - state.rack.length);
  state.rack.push(...drawn);
}

/** Bank every standing plank that starts before each tower the span has now crossed. */
function bankBehindTowers(state) {
  BRIDGE.towersFeet.forEach((towerFeet, i) => {
    if (state.span >= towerFeet && !state.towersCrossed[i]) {
      state.towersCrossed[i] = true;
      let pos = 0;
      for (const p of state.planks) {
        const start = pos;
        pos += p.feet;
        if (!p.cracked && !p.banked && start < towerFeet) p.banked = true;
      }
      state.log.push(`TOWER ${towerFeet} FT — planks behind it BANKED, safe from gusts`);
    }
  });
}

/**
 * Lay `word` as a plank, without moving the clock. Returns { ok, reason } —
 * the word must be in the dictionary, spellable from the rack, 3-8 letters,
 * and short enough not to overshoot the gap; laying costs 1 nail.
 * playWord() is layPlank() plus the 25 seconds the play costs.
 */
export function layPlank(state, word) {
  const w = String(word).toLowerCase();
  if (state.over) return { ok: false, reason: 'game over' };
  if (!isWord(w)) return { ok: false, reason: `"${w.toUpperCase()}" is not in the dictionary` };
  if (!canSpell(state.rack, w)) return { ok: false, reason: `"${w.toUpperCase()}" cannot be spelled from the rack` };
  const feet = plankFeet(w);
  if (feet > gapFeet(state)) return { ok: false, reason: `"${w.toUpperCase()}" is ${feet} ft — the gap is only ${gapFeet(state)} ft` };
  if (state.nails < 1) return { ok: false, reason: 'no nails left' };
  const plank = {
    word: w.toUpperCase(),
    letters: w.length,
    feet,
    strength: wordStrength(w),
    reinforced: false,
    banked: false,
    cracked: false,
  };
  replenishRack(state, w);
  state.planks.push(plank);
  state.span += feet;
  state.nails -= 1;
  state.nailsUsed += 1;
  state.wordsPlayed.push(w);
  state.log.push(`LAID ${plank.word} — ${feet} ft, strength ${plank.strength}, span ${state.span}/120`);
  bankBehindTowers(state);
  return { ok: true, plank };
}

/** Lay a word and pay its 25 seconds of storm clock. */
export function playWord(state, word) {
  const laid = layPlank(state, word);
  if (!laid.ok) return laid;
  advanceClock(state, BRIDGE.wordSeconds);
  if (!state.over && state.span === BRIDGE.gapFeet) finishGame(state, true, 'CART ROLLS ACROSS — 120 FT SPANNED');
  return laid;
}

/**
 * Brace the newest unbanked plank with steel (+1 nail, strength x2) without
 * moving the clock. reinforceLatest() is bracePlank() plus its 5 seconds.
 */
export function bracePlank(state) {
  if (state.over) return { ok: false, reason: 'game over' };
  const plank = latestUnbanked(state);
  if (!plank) return { ok: false, reason: 'no exposed plank to reinforce' };
  if (plank.reinforced) return { ok: false, reason: `${plank.word} is already braced` };
  if (state.nails < 1) return { ok: false, reason: 'no nails left' };
  state.nails -= 1;
  state.nailsUsed += 1;
  state.reinforces += 1;
  plank.reinforced = true;
  plank.strength *= 2;
  state.log.push(`REINFORCED ${plank.word} — steel brace, strength now ${plank.strength}`);
  return { ok: true, plank };
}

/**
 * Reinforce the newest unbanked plank: +1 nail, strength x2, shown as a steel
 * brace, and 5 seconds of storm clock. Returns { ok, reason }.
 */
export function reinforceLatest(state) {
  const braced = bracePlank(state);
  if (!braced.ok) return braced;
  advanceClock(state, BRIDGE.reinforceSeconds);
  return braced;
}

/** Pass: 10 seconds of clock for 3 fresh letters from the bag. */
export function passTurn(state) {
  if (state.over) return { ok: false, reason: 'game over' };
  state.passes += 1;
  const drawn = drawFromBag(state.bag, state.rng, BRIDGE.passDraw);
  state.rack.push(...drawn);
  state.log.push(`PASS — drew ${drawn.join('')} (+10s storm)`);
  advanceClock(state, BRIDGE.passSeconds);
  return { ok: true, drawn };
}

/**
 * Move the storm clock forward one second at a time so a gust fires at the
 * exact second its threshold is crossed, testing the plank exposed then.
 */
export function advanceClock(state, seconds) {
  for (let s = 0; s < seconds && !state.over; s += 1) {
    state.clock -= 1;
    state.elapsed += 1;
    fireDueGusts(state);
    if (state.clock <= 0 && !state.over) {
      finishGame(state, false, state.span >= BRIDGE.gapFeet ? 'CART ROLLS ACROSS — 120 FT SPANNED' : 'STORM HIT 00:00 — the bridge is unfinished');
    }
  }
}

/** Fire every gust whose clock threshold has been reached, in order. */
export function fireDueGusts(state) {
  while (state.gustIndex < GUSTS.length && state.clock <= GUSTS[state.gustIndex].atRemaining) {
    const gust = GUSTS[state.gustIndex];
    state.gustIndex += 1;
    const plank = latestUnbanked(state);
    if (!plank) {
      state.gustsHeld += 1;
      state.log.push(`${gust.name} ${gust.strength} — nothing exposed, all banked. HELD`);
      continue;
    }
    if (plank.strength >= gust.strength) {
      plank.banked = true;
      state.gustsHeld += 1;
      state.log.push(`${gust.name} ${gust.strength} — ${plank.word} strength ${plank.strength} HOLDS, banked`);
    } else {
      plank.cracked = true;
      state.span -= plank.feet;
      state.gustsCracked += 1;
      state.log.push(`${gust.name} ${gust.strength} — ${plank.word} strength ${plank.strength} CRACKED, span ${state.span + plank.feet} -> ${state.span} ft, nail lost`);
      if (state.nails < 1 && state.span < BRIDGE.gapFeet) {
        finishGame(state, false, 'OUT OF NAILS — the bridge is unfinished');
      }
    }
  }
}

/** End the game and freeze the final score. */
export function finishGame(state, won, reason) {
  state.over = true;
  state.won = won;
  state.endReason = reason;
  state.log.push(won ? `WIN — ${reason}` : `LOSS — ${reason}`);
}

/** Final score: SPAN x 10 + NAILS LEFT x 50 + GUSTS HELD x 100. */
export function finalScore(state) {
  return {
    span: state.span,
    nailsLeft: state.nails,
    gustsHeld: state.gustsHeld,
    total:
      state.span * SCORE.perFoot +
      state.nails * SCORE.perNail +
      state.gustsHeld * SCORE.perGustHeld,
  };
}

/** The strongest standing plank (the receipt's BEST PLANK). */
export function bestPlank(state) {
  let best = null;
  for (const p of state.planks) {
    if (p.cracked) continue;
    if (!best || p.strength > best.strength) best = p;
  }
  return best;
}
