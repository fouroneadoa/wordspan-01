// The dictionary and everything about words: lookup, letter values, plank
// strength, and which words a rack can actually spell.
import { LETTER_VALUES } from './config.js';
import { WORDS, WORD_COUNT } from './words-data.js';

export { WORDS, WORD_COUNT };

const WORD_SET = new Set(WORDS);

/** True when `word` (any case) is a playable dictionary word, 3-8 letters. */
export function isWord(word) {
  const w = String(word).toLowerCase();
  return w.length >= 3 && w.length <= 8 && WORD_SET.has(w);
}

/** Letter value from the config table; unknown letters are worth 3. */
export function letterValue(ch) {
  return LETTER_VALUES[ch.toUpperCase()] ?? 3;
}

/** Plank strength = the sum of the word's letter values. */
export function wordStrength(word) {
  let total = 0;
  for (const ch of String(word).toUpperCase()) total += letterValue(ch);
  return total;
}

/** Letter counts of a word, for rack checks. */
export function letterCounts(word) {
  const counts = {};
  for (const ch of String(word).toUpperCase()) counts[ch] = (counts[ch] ?? 0) + 1;
  return counts;
}

/** True when the rack (array of single letters) can spell `word`. */
export function canSpell(rack, word) {
  const have = {};
  for (const ch of rack) have[ch] = (have[ch] ?? 0) + 1;
  for (const [ch, n] of Object.entries(letterCounts(word))) {
    if ((have[ch] ?? 0) < n) return false;
  }
  return true;
}

/** Every dictionary word the rack can spell, in dictionary (frequency) order. */
export function spellableWords(rack) {
  const out = [];
  for (const w of WORDS) {
    if (canSpell(rack, w)) out.push(w);
  }
  return out;
}

/**
 * The strongest dictionary word the rack can spell that has not been played
 * yet (the receipt's "STRONGEST WORD YOU MISSED"). Returns null when the rack
 * spells nothing new.
 */
export function strongestMissedWord(rack, playedWords) {
  const played = new Set(playedWords.map((w) => w.toLowerCase()));
  let best = null;
  let bestStrength = -1;
  for (const w of WORDS) {
    if (played.has(w)) continue;
    if (!canSpell(rack, w)) continue;
    const s = wordStrength(w);
    if (s > bestStrength) {
      best = w;
      bestStrength = s;
    }
  }
  return best === null ? null : { word: best, strength: bestStrength };
}
