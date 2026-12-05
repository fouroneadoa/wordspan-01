// WORDSPAN: the live game. One canvas, one state, one render loop. The storm
// clock only moves when the player acts (a word costs 25s, a brace 5s, a pass
// 10s), so the game is turn-based: type a word, press Enter, watch the gust
// test the plank you just laid. ?shot=cover|hard|howto|receipt draws a staged
// screenshot frame instead of a fresh game; ?seed=N starts a fresh game on
// that seed (default 45, the receipt seed).
import { BEST_KEY } from './config.js';
import { createGame, latestUnbanked, playWord, reinforceLatest, passTurn } from './span.js';
import { createInput } from './input.js';
import { drawGame, drawHowTo, drawReceipt, SCREEN_OVER, SCREEN_PLAY } from './render.js';
import { stageShot } from './shots.js';
import { soundCrack, soundLay, soundReinforce, soundWin } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function readSeed() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed'));
  return Number.isInteger(seed) && seed > 0 ? seed : 45;
}

function readShot() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shot');
}

let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
} catch {
  best = 0;
}

const shot = readShot();
let state;
let kind = 'game';
if (shot) {
  const staged = stageShot(shot);
  kind = staged.kind;
  state = staged.state;
} else {
  state = createGame(readSeed());
}
state.best = best;

const input = createInput(canvas, {
  playWord(word) {
    const before = state.planks.length;
    const crackedBefore = state.gustsCracked;
    const result = playWord(state, word);
    if (result.ok) {
      if (state.gustsCracked > crackedBefore) soundCrack();
      else soundLay();
      afterAction();
    }
    return result;
  },
  reinforce() {
    const result = reinforceLatest(state);
    if (result.ok) {
      soundReinforce();
      afterAction();
    }
    return result;
  },
  pass() {
    const result = passTurn(state);
    if (result.ok) afterAction();
    return result;
  },
  risk() {
    // RISK IT means: do nothing and let the next action's clock test the
    // plank. The button only dismisses the decision; the gust decides.
    input.setMessage('RISK IT — the gust will test the plank as-is', '');
  },
  again() {
    state = createGame(readSeed());
    state.best = best;
    input.clearTyped();
    input.setMessage('A fresh gorge. Lay the first plank.', '');
  },
});

function afterAction() {
  if (state.over) {
    const score = state.span * 10 + state.nails * 50 + state.gustsHeld * 100;
    if (state.won) {
      soundWin();
      if (score > best) {
        best = score;
        try {
          window.localStorage.setItem(BEST_KEY, String(best));
        } catch {
          // Best score is a nicety; a blocked store must not break the game.
        }
        state.best = best;
      }
    }
    statusEl.textContent = state.won
      ? `You spanned the gorge. Final score ${score}.`
      : `The bridge falls short at ${state.span} feet. Final score ${score}.`;
  } else {
    const plank = latestUnbanked(state);
    statusEl.textContent = plank
      ? `Span ${state.span} of 120 feet. Newest plank ${plank.word}, strength ${plank.strength}. ${state.nails} nails left.`
      : `Span ${state.span} of 120 feet. ${state.nails} nails left.`;
  }
}

function resize() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.width = 1280;
  canvas.height = 720;
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}

window.addEventListener('resize', resize);
resize();

function frame() {
  ctx.clearRect(0, 0, 1280, 720);
  if (kind === 'howto') drawHowTo(ctx, state);
  else if (kind === 'receipt') drawReceipt(ctx, state);
  else drawGame(ctx, state, input, state.over ? SCREEN_OVER : SCREEN_PLAY);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
