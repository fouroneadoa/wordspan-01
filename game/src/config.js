// WORDSPAN tuning: every number the rules use, in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.
//
// The game: a gorge 120 feet wide. Every valid word (3-8 letters) becomes one
// plank: length = letters x 3 feet, cost = 1 nail. A plank's strength is the sum
// of its letter values. Three gusts (15 / 30 / 45) test the newest unbanked
// plank as the storm clock runs out; towers at 40 and 80 feet bank everything
// behind them. Reinforce a plank for +1 nail to double its strength.

export const FIELD = { width: 1280, height: 720 };

export const BRIDGE = {
  gapFeet: 120,
  nails: 12,
  rackSize: 12,
  stormSeconds: 360, // 6:00 on the clock
  minWord: 3,
  maxWord: 8,
  feetPerLetter: 3,
  wordSeconds: 25, // playing a word costs 25s of storm clock
  reinforceSeconds: 5, // reinforcing costs 5s
  passSeconds: 10, // passing costs 10s and draws 3 fresh letters
  passDraw: 3,
  towersFeet: [40, 80], // crossing a tower banks every plank behind it
};

// Gusts fire when the storm clock reaches these remaining seconds.
export const GUSTS = [
  { atRemaining: 240, strength: 15, name: 'GUST 1' },
  { atRemaining: 120, strength: 30, name: 'GUST 2' },
  { atRemaining: 30, strength: 45, name: 'GUST 3' },
];

// Letter values: vowels 2, everyday consonants 3, mid consonants 5, rare 10.
export const LETTER_VALUES = {
  A: 2, E: 2, I: 2, O: 2, U: 2,
  B: 3, D: 3, F: 3, H: 3, L: 3, M: 3, N: 3, R: 3, S: 3, T: 3, W: 3,
  C: 5, G: 5, K: 5, P: 5, V: 5, Y: 5,
  J: 10, Q: 10, X: 10, Z: 10,
};

// Final score: SPAN x 10 + NAILS LEFT x 50 + GUSTS HELD x 100.
export const SCORE = { perFoot: 10, perNail: 50, perGustHeld: 100 };

export const PALETTE = {
  skyTop: '#1d2f4d',
  skyMid: '#2c4a6e',
  skyLow: '#7a6a4a',
  dusk: '#e8a34c',
  cliffLeft: '#4a3b2c',
  cliffRight: '#3d3226',
  gorge: '#14100c',
  plank: '#c89a5b',
  plankEdge: '#8a6534',
  plankBanked: '#7fb069',
  plankCracked: '#b0483e',
  steel: '#9fb4c7',
  steelDark: '#5d7488',
  rope: '#d8c49a',
  cart: '#e8b64c',
  cartDark: '#8a6534',
  storm: '#2a3340',
  gust: '#e5534b',
  gustSoft: '#f2c94c',
  panel: '#20242e',
  panelEdge: '#3a4152',
  text: '#f4efe4',
  muted: '#a9b0bd',
  dim: '#7c8494',
  gold: '#f2c94c',
  green: '#7fb069',
  red: '#e5534b',
  rack: '#2a2f3a',
  tile: '#e8dfc8',
  tileText: '#2a2118',
  tileRare: '#e5534b',
  tileVowel: '#7fb069',
  water: '#2c4a6e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'wordspan.best';
