// Sound: tiny WebAudio blips, created lazily on the first user gesture and
// guarded so a browser without audio (or with it blocked) simply stays
// silent. No audio files, no network.
let ctx = null;

function audioCtx() {
  if (ctx !== null) return ctx;
  try {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

function blip(freq, seconds, type, gainValue) {
  const ac = audioCtx();
  if (ac === null) return;
  try {
    if (ac.state === 'suspended') void ac.resume();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + seconds);
  } catch {
    // Audio is decoration; a failure here must never break the game.
  }
}

/** A wooden knock when a plank lands. */
export function soundLay() {
  blip(220, 0.12, 'triangle', 0.12);
  setTimeout(() => blip(330, 0.1, 'triangle', 0.08), 60);
}

/** A metallic clink when a brace is nailed on. */
export function soundReinforce() {
  blip(660, 0.08, 'square', 0.06);
  setTimeout(() => blip(880, 0.1, 'square', 0.05), 70);
}

/** A low crack when a gust breaks a plank. */
export function soundCrack() {
  blip(90, 0.35, 'sawtooth', 0.14);
}

/** A rising chime when the cart rolls across. */
export function soundWin() {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.18, 'triangle', 0.1), i * 110));
}
