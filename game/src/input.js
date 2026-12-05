// Input: keyboard typing plus clickable rack tiles and buttons. The game is
// turn-based — the storm clock only moves when an action is taken — so the
// player types a word, presses Enter (or clicks PLAY), and the word is laid
// as a plank. R braces the newest exposed plank, P passes for fresh letters.
import { BRIDGE } from './config.js';

export function createInput(canvas, hooks) {
  const state = { typed: '', message: '', messageKind: '' };
  const clickable = []; // {x,y,w,h,action,label} rebuilt every render

  function setMessage(text, kind) {
    state.message = text;
    state.messageKind = kind ?? '';
  }

  function typeLetter(ch) {
    if (state.typed.length >= BRIDGE.maxWord) return;
    state.typed += ch.toUpperCase();
  }

  function backspace() {
    state.typed = state.typed.slice(0, -1);
  }

  function submit() {
    if (state.typed.length < BRIDGE.minWord) {
      setMessage(`A plank needs at least ${BRIDGE.minWord} letters`, 'bad');
      return;
    }
    const result = hooks.playWord(state.typed);
    if (result.ok) {
      state.typed = '';
      setMessage(`${result.plank.word} laid — ${result.plank.feet} ft, strength ${result.plank.strength}`, 'good');
    } else {
      setMessage(result.reason, 'bad');
    }
  }

  function reinforce() {
    const result = hooks.reinforce();
    if (result.ok) {
      setMessage(`${result.plank.word} braced — strength now ${result.plank.strength}`, 'good');
    } else {
      setMessage(result.reason, 'bad');
    }
  }

  function pass() {
    const result = hooks.pass();
    if (result.ok) setMessage(`Passed — drew ${result.drawn.join('')}`, '');
    else setMessage(result.reason, 'bad');
  }

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    // R and P are shortcuts only while nothing is typed: once a letter is in
    // the buffer, R and P are letters of the word being typed.
    if ((key === 'r' || key === 'R') && state.typed === '') {
      reinforce();
      event.preventDefault();
    } else if ((key === 'p' || key === 'P') && state.typed === '') {
      pass();
      event.preventDefault();
    } else if (/^[a-zA-Z]$/.test(key)) {
      typeLetter(key);
      event.preventDefault();
    } else if (key === 'Backspace') {
      backspace();
      event.preventDefault();
    } else if (key === 'Enter') {
      submit();
      event.preventDefault();
    }
  });

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    for (const zone of clickable) {
      if (x >= zone.x && x <= zone.x + zone.w && y >= zone.y && y <= zone.y + zone.h) {
        if (zone.action === 'tile') typeLetter(zone.label);
        else if (zone.action === 'play') submit();
        else if (zone.action === 'reinforce') reinforce();
        else if (zone.action === 'pass') pass();
        else if (zone.action === 'risk') hooks.risk();
        else if (zone.action === 'again') hooks.again();
        return;
      }
    }
  });

  return {
    state,
    clickable,
    setMessage,
    clearTyped() {
      state.typed = '';
    },
  };
}
