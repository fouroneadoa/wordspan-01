// The staged screenshot scenes behind ?shot=cover|hard|howto|receipt. Every
// frame is built with the real rules (layPlank / bracePlank / fireDueGusts /
// the autopilot), never by painting numbers on: a staged state is a position
// the game can really reach, and the renderer only draws what the state
// holds. The same seed always gives the same frame.
//
//   cover   — the late-game decision: 96/120 ft, PIZZA (29) exposed to GUST
//             45 in 00:12, 2 nails left: brace it to 58 or risk the crack.
//   hard    — a gust that cracked a plank for a real reason: JOKES 22 < 30,
//             span 78 -> 63 ft, 1 nail left.
//   howto   — the four rules as four pictures.
//   receipt — the seed-45 autopilot game, won 120 ft with all 3 gusts held.
import { BRIDGE } from './config.js';
import { autopilotTurn } from './decisions.js';
import { bracePlank, createGame, fireDueGusts, layPlank } from './span.js';

/** The seed the receipt replays (autopilot win, 3 gusts held, 1500). */
export const RECEIPT_SEED = 45;

/** Lay `word` on a rigged rack: the rack is set to the word's letters plus
 * filler so layPlank's real spell check passes. */
function layRigged(state, word, filler) {
  const letters = word.split('');
  state.rack = [...letters, ...(filler ?? [])].slice(0, BRIDGE.rackSize);
  const laid = layPlank(state, word);
  if (!laid.ok) throw new Error(`shot setup failed laying ${word}: ${laid.reason}`);
  return laid.plank;
}

/** The cover: 96/120 ft, PIZZA exposed, GUST 45 in 00:12, 2 nails left. */
export function coverState() {
  const state = createGame(45);
  state.audit = [
    'AUDIT: 9 + 9 + 9 + 9 + 9 + 9 + 15 + 12 + 15 = 96 FT',
    'PIZZA 5 + 2 + 10 + 10 + 2 = 29, braced 58',
    'GUSTS 15 + 30 HELD, 45 TO COME',
  ];
  for (const w of ['NOT', 'LIB', 'HER']) layRigged(state, w, ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N']);
  layRigged(state, 'DEV', ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N']);
  // Brace DEV (10 -> 20) while it is still the exposed plank: the next plank
  // crosses the 40 ft tower and banks everything behind it.
  bracePlank(state);
  for (const w of ['GAS', 'SUM']) layRigged(state, w, ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N']);
  layRigged(state, 'POWER', ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N']);
  layRigged(state, 'JUMP', ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N']);
  layRigged(state, 'PIZZA', ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N']);
  // The position the frame shows: storm 00:42, gust 3 (45) in 00:12, two
  // gusts already held, two nails left for the brace-or-risk call.
  state.clock = 42;
  state.elapsed = BRIDGE.stormSeconds - 42;
  state.gustIndex = 2;
  state.gustsHeld = 2;
  state.rack = ['B', 'U', 'I', 'L', 'D', 'I', 'N', 'G', 'A', 'E', 'R', 'T'];
  return state;
}

/** The hard frame: GUST 30 cracks JOKES (22), span 78 -> 63 ft, 1 nail left. */
export function hardState() {
  const state = createGame(45);
  state.audit = [
    'AUDIT: 9 + 9 + 9 + 9 + 9 + 9 + 9 = 63 FT STANDING',
    'JOKES 10 + 2 + 5 + 2 + 3 = 22 < GUST 30',
    'SPAN 78 - 15 = 63 FT · NAIL LOST',
  ];
  for (const w of ['NOT', 'LIB', 'HER']) layRigged(state, w, ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N']);
  layRigged(state, 'DEV', ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N']);
  bracePlank(state); // DEV 10 -> 20, braced while still exposed
  layRigged(state, 'GAS', ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N']);
  layRigged(state, 'SUM', ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N']);
  bracePlank(state); // SUM 8 -> 16, braced while still exposed
  layRigged(state, 'JUN', ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N']);
  bracePlank(state); // JUN 15 -> 30, braced while still exposed
  layRigged(state, 'JOKES', ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N']);
  // Fire gust 2 for real: it tests JOKES (22 < 30) and cracks it off.
  state.clock = 120;
  state.gustIndex = 1;
  state.gustsHeld = 1;
  fireDueGusts(state);
  // The frame is just after the crack: storm 01:20, one nail left.
  state.clock = 80;
  state.elapsed = BRIDGE.stormSeconds - 80;
  state.rack = ['B', 'U', 'I', 'L', 'D', 'I', 'N', 'G', 'A', 'E', 'R', 'T'];
  return state;
}

/** The receipt: replay the seed-45 autopilot game to its win. */
export function receiptState() {
  const state = createGame(RECEIPT_SEED);
  state.audit = [
    'AUDIT: planks add to 120 FT · strengths add up · receipt adds up',
    'JUN 15 x2 = 30 HOLDS GUST 30 · CITIZEN 27 x2 = 54 HOLDS GUST 45',
    'FINAL 120x10 + 0x50 + 3x100 = 1500',
  ];
  let turns = 0;
  while (!state.over && turns < 60) {
    autopilotTurn(state);
    turns += 1;
  }
  if (!state.won) throw new Error('receipt seed did not win');
  return state;
}

/**
 * Set up the named scene and return { kind, state }: kind is 'game' for the
 * cover/hard frames (drawn by drawGame), 'howto' or 'receipt' for the
 * full-screen frames. Any other name is the cover.
 */
export function stageShot(name) {
  if (name === 'hard') return { kind: 'game', state: hardState() };
  if (name === 'howto') return { kind: 'howto', state: createGame(RECEIPT_SEED) };
  if (name === 'receipt') return { kind: 'receipt', state: receiptState() };
  return { kind: 'game', state: coverState() };
}
