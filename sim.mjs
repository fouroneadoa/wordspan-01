// WORDSPAN sim: play a full game with the real rules (span.js) and the real
// autopilot (decisions.js) on a fixed seed, then print every number the
// receipt shows so it can be checked by hand. Deterministic: run it twice,
// the output is byte-identical. Usage: node sim.mjs [seed] (default 45).
import { createGame, finalScore, bestPlank } from './game/src/span.js';
import { autopilotTurn } from './game/src/decisions.js';
import { strongestMissedWord, WORD_COUNT } from './game/src/words.js';
import { RECEIPT_SEED } from './game/src/shots.js';

const seed = Number(process.argv[2] ?? RECEIPT_SEED);
const state = createGame(seed);
let turns = 0;
while (!state.over && turns < 60) {
  autopilotTurn(state);
  turns += 1;
}
const score = finalScore(state);
const best = bestPlank(state);
const missed = strongestMissedWord(state.rack, state.wordsPlayed);
const standing = state.planks.filter((p) => !p.cracked);
const feetExpr = state.planks.map((p) => (p.cracked ? `-${p.feet}` : `${p.feet}`)).join(' + ');
const feetSum = standing.reduce((s, p) => s + p.feet, 0);

const lines = [];
lines.push(`WORDSPAN sim — seed ${seed}, dictionary ${WORD_COUNT} words`);
lines.push(`result: ${state.won ? 'WIN' : 'LOSS'} — ${state.endReason}`);
lines.push(`elapsed ${state.elapsed}s, storm clock ${state.clock}s left, turns ${turns}`);
lines.push('planks:');
for (const p of state.planks) {
  lines.push(
    `  ${p.word} ${p.letters} letters, ${p.feet} ft, strength ${p.strength}` +
      `${p.reinforced ? ' [BRACED x2]' : ''}${p.banked ? ' [BANKED]' : ''}${p.cracked ? ' [CRACKED]' : ''}`,
  );
}
lines.push(`feet: ${feetExpr} = ${feetSum} (span ${state.span}/120)`);
lines.push(`nails: ${state.nailsUsed}/12 used, ${state.nails} left`);
lines.push(`gusts: held ${state.gustsHeld}/3, cracked ${state.gustsCracked}, passes ${state.passes}, reinforces ${state.reinforces}`);
lines.push(
  `FINAL = ${score.span} x 10 + ${score.nailsLeft} x 50 + ${score.gustsHeld} x 100 = ${score.total}`,
);
if (best) lines.push(`BEST PLANK: ${best.word} — ${best.feet} ft, strength ${best.strength}`);
lines.push(
  missed
    ? `STRONGEST WORD YOU MISSED: ${missed.word.toUpperCase()} — strength ${missed.strength}`
    : 'STRONGEST WORD YOU MISSED: none',
);
lines.push(`final rack: ${state.rack.join('')}`);
lines.push('log:');
for (const entry of state.log) lines.push(`  ${entry}`);
console.log(lines.join('\n'));

// Self-checks: the sim fails loudly when a number does not add up.
const errors = [];
if (feetSum !== state.span) errors.push(`feet sum ${feetSum} != span ${state.span}`);
if (score.total !== score.span * 10 + score.nailsLeft * 50 + score.gustsHeld * 100) {
  errors.push('final score does not add up');
}
if (state.nailsUsed + state.nails !== 12) errors.push('nail economy does not add up');
if (state.won && state.span !== 120) errors.push('win without 120 ft span');
if (errors.length > 0) {
  console.error(`SIM AUDIT FAILED: ${errors.join('; ')}`);
  process.exitCode = 1;
} else {
  console.log('SIM AUDIT: all numbers add up');
}
