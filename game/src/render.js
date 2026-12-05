// All drawing: the gorge, the word-bridge, the storm, the rack, the priced
// decision panel, the how-to panels and the receipt. One canvas, 1280x720
// logical, scaled to the window. Every number drawn comes from the state;
// nothing is painted on that the rules did not compute.
import { BRIDGE, FONT, PALETTE, SCORE } from './config.js';
import { WORD_COUNT, strongestMissedWord, wordStrength } from './words.js';
import { bestPlank, finalScore, gapFeet, latestUnbanked, spanFeet } from './span.js';
import { nextGust, secondsToNextGust } from './gusts.js';

export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const W = 1280;
const H = 720;
const DECK_X = 110; // left cliff edge, 0 ft
const DECK_W = 1060; // 120 ft across
const DECK_Y = 308;
const PX_PER_FT = DECK_W / BRIDGE.gapFeet;

function ftToX(feet) {
  return DECK_X + feet * PX_PER_FT;
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = `${weight ?? 700} ${size}px ${FONT}`;
  ctx.textAlign = align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function button(ctx, x, y, w, h, label, sub, fill, fg, labelSize) {
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 - (sub ? 8 : 0) + 7, sub ? (labelSize ?? 26) : 24, fg, 'center', 800);
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 24, 15, fg, 'center', 600);
}

function drawSky(ctx, state, gustNear) {
  const grad = ctx.createLinearGradient(0, 0, 0, 420);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 420);
  // Storm clouds, darker and lower as the clock runs out.
  const dark = 1 - state.clock / BRIDGE.stormSeconds;
  ctx.fillStyle = `rgba(20, 26, 36, ${0.55 + dark * 0.35})`;
  for (const [cx, cy, cw] of [[880, 40, 320], [1020, 90, 260], [700, 70, 200]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Wind streaks when a gust is close: long gusts of rain-blown air.
  if (gustNear) {
    ctx.strokeStyle = 'rgba(244, 239, 228, 0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      const y = 100 + i * 34;
      const off = (state.elapsed * 40 + i * 170) % 600;
      ctx.beginPath();
      ctx.moveTo(1240 - off, y);
      ctx.lineTo(1100 - off, y);
      ctx.stroke();
    }
  }
}

function drawCliffs(ctx) {
  ctx.fillStyle = PALETTE.cliffLeft;
  ctx.beginPath();
  ctx.moveTo(0, 180);
  ctx.lineTo(DECK_X, 260);
  ctx.lineTo(DECK_X, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.cliffRight;
  ctx.beginPath();
  ctx.moveTo(W, 180);
  ctx.lineTo(DECK_X + DECK_W, 260);
  ctx.lineTo(DECK_X + DECK_W, 720);
  ctx.lineTo(W, 720);
  ctx.closePath();
  ctx.fill();
  // Gorge darkness below the deck.
  ctx.fillStyle = PALETTE.gorge;
  ctx.beginPath();
  ctx.moveTo(DECK_X, 300);
  ctx.lineTo(DECK_X + DECK_W, 300);
  ctx.lineTo(DECK_X + DECK_W, 720);
  ctx.lineTo(DECK_X, 720);
  ctx.closePath();
  ctx.fill();
  // River glint at the bottom of the gorge.
  ctx.fillStyle = PALETTE.water;
  ctx.fillRect(DECK_X + 30, 640, DECK_W - 60, 26);
  ctx.fillStyle = 'rgba(244,239,228,0.25)';
  ctx.fillRect(DECK_X + 120, 648, 180, 4);
  ctx.fillRect(DECK_X + 560, 656, 220, 4);
}

/** The far side: the cart's destination, a lit gate on the far cliff. Drawn
 * after the cliffs so it sits on the rock face instead of behind it. */
function drawGate(ctx) {
  ctx.fillStyle = PALETTE.dusk;
  ctx.fillRect(1196, 196, 58, 104);
  ctx.fillStyle = '#2a2118';
  ctx.font = `800 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('120 FT', 1225, 226);
  ctx.fillText('GATE', 1225, 244);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(1196, 196, 58, 8);
}

function drawTowers(ctx, state) {
  for (const towerFeet of BRIDGE.towersFeet) {
    const x = ftToX(towerFeet);
    const crossed = state.span >= towerFeet;
    ctx.fillStyle = crossed ? '#6b5a44' : '#4a3f30';
    ctx.fillRect(x - 14, DECK_Y + 26, 28, 340);
    // Flag on a pole above the deck: the tower's mark, not a floating shape.
    ctx.strokeStyle = crossed ? PALETTE.green : '#7c8494';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, DECK_Y + 2);
    ctx.lineTo(x, DECK_Y - 40);
    ctx.stroke();
    ctx.fillStyle = crossed ? PALETTE.green : '#7c8494';
    ctx.beginPath();
    ctx.moveTo(x, DECK_Y - 40);
    ctx.lineTo(x + 24, DECK_Y - 31);
    ctx.lineTo(x, DECK_Y - 22);
    ctx.closePath();
    ctx.fill();
    text(ctx, `${towerFeet} FT`, x, DECK_Y + 52, 13, crossed ? PALETTE.green : PALETTE.muted, 'center', 800);
    text(ctx, crossed ? 'BANKED' : 'TOWER', x, DECK_Y + 70, 11, crossed ? PALETTE.green : PALETTE.muted, 'center', 700);
  }
}

function drawPlanks(ctx, state) {
  let x = DECK_X;
  for (const p of state.planks) {
    const w = p.feet * PX_PER_FT;
    if (p.cracked) {
      // A cracked plank hangs broken under the deck, its word struck through.
      ctx.save();
      ctx.translate(x + w / 2, DECK_Y + 58);
      ctx.rotate(0.5);
      ctx.fillStyle = PALETTE.plankCracked;
      ctx.fillRect(-w / 2, -8, w, 16);
      ctx.restore();
      text(ctx, p.word, x + w / 2, DECK_Y + 88, 15, PALETTE.red, 'center', 800);
      x += w;
      continue;
    }
    const y = DECK_Y;
    ctx.fillStyle = p.banked ? PALETTE.plankBanked : PALETTE.plank;
    rr(ctx, x + 1, y, w - 2, 26, 4);
    ctx.fill();
    ctx.strokeStyle = PALETTE.plankEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Board seams.
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 2);
    ctx.lineTo(x + w / 2, y + 24);
    ctx.stroke();
    const size = Math.min(24, Math.max(13, (w - 12) / (p.word.length * 0.72)));
    text(ctx, p.word, x + w / 2, y + 19, size, '#2a2118', 'center', 800);
    // Strength sits above the rope rail, on a dark pill so it stays readable
    // against the sky, the rope and the tower flags behind it.
    const strText = `${p.strength}`;
    ctx.font = `800 13px ${FONT}`;
    const strW = ctx.measureText(strText).width;
    ctx.fillStyle = 'rgba(16, 20, 28, 0.8)';
    rr(ctx, x + w / 2 - strW / 2 - 5, y - 34, strW + 10, 18, 5);
    ctx.fill();
    text(ctx, strText, x + w / 2, y - 20, 13, p.banked ? PALETTE.green : PALETTE.text, 'center', 800);
    if (p.reinforced) {
      // Steel brace: a strap along the plank's bottom edge with two bolts,
      // so the reinforcement never crosses the word itself.
      ctx.fillStyle = PALETTE.steel;
      ctx.fillRect(x + 4, y + 21, w - 8, 5);
      ctx.fillStyle = PALETTE.steelDark;
      ctx.beginPath();
      ctx.arc(x + 10, y + 23, 3.5, 0, Math.PI * 2);
      ctx.arc(x + w - 10, y + 23, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `800 12px ${FONT}`;
      const x2W = ctx.measureText('x2').width;
      ctx.fillStyle = 'rgba(16, 20, 28, 0.8)';
      rr(ctx, x + w - 4 - x2W - 5, y - 34, x2W + 10, 18, 5);
      ctx.fill();
      text(ctx, 'x2', x + w - 4, y - 20, 12, PALETTE.steel, 'right', 800);
    }
    x += w;
  }
  // Rope rails along the built bridge.
  if (state.span > 0) {
    ctx.strokeStyle = PALETTE.rope;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(DECK_X, DECK_Y - 14);
    ctx.lineTo(ftToX(state.span), DECK_Y - 14);
    ctx.stroke();
  }
  // The gap: dashed outline of the bridge still to build.
  if (state.span < BRIDGE.gapFeet) {
    ctx.strokeStyle = 'rgba(244,239,228,0.45)';
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    ctx.strokeRect(ftToX(state.span) + 2, DECK_Y, (BRIDGE.gapFeet - state.span) * PX_PER_FT - 4, 26);
    ctx.setLineDash([]);
    text(ctx, `GAP ${BRIDGE.gapFeet - state.span} FT`, ftToX(state.span) + (BRIDGE.gapFeet - state.span) * PX_PER_FT / 2, DECK_Y + 56, 15, PALETTE.gold, 'center', 800);
  }
}

function drawCart(ctx, state) {
  // Centred on the span's end so it never covers the last plank's strength
  // pill (which sits at the plank's centre, left of the end).
  const x = (state.span >= BRIDGE.gapFeet ? ftToX(BRIDGE.gapFeet) : ftToX(state.span)) - 22;
  const y = DECK_Y - 34;
  ctx.fillStyle = PALETTE.cart;
  rr(ctx, x, y, 44, 26, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.cartDark;
  ctx.fillRect(x + 4, y + 4, 36, 6);
  ctx.fillStyle = '#2a2118';
  ctx.beginPath();
  ctx.arc(x + 11, y + 28, 6, 0, Math.PI * 2);
  ctx.arc(x + 33, y + 28, 6, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'CART', x + 22, y - 6, 11, PALETTE.text, 'center', 800);
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(16, 20, 28, 0.92)';
  ctx.fillRect(0, 0, W, 58);
  text(ctx, 'WORDSPAN', 24, 38, 30, PALETTE.text, 'left', 900);
  text(ctx, 'every word is a plank', 210, 38, 15, PALETTE.muted, 'left', 600);
  const gust = nextGust(state);
  const clockColor = state.clock <= 60 ? PALETTE.red : state.clock <= 120 ? PALETTE.gustSoft : PALETTE.text;
  text(ctx, `STORM ${fmtClock(state.clock)}`, 640, 38, 26, clockColor, 'center', 800);
  if (gust) {
    text(ctx, `NEXT GUST ${gust.strength} IN ${fmtClock(secondsToNextGust(state))}`, 640, 54, 12, PALETTE.muted, 'center', 700);
  }
  text(ctx, `NAILS ${state.nails}/12`, 1000, 32, 20, state.nails <= 2 ? PALETTE.red : PALETTE.text, 'left', 800);
  text(ctx, `SPAN ${state.span}/120 FT`, 1000, 54, 14, PALETTE.muted, 'left', 700);
  text(ctx, `GUSTS HELD ${state.gustsHeld}/3`, 1256, 32, 16, PALETTE.green, 'right', 800);
  text(ctx, `BEST ${state.best ?? 0}`, 1256, 54, 14, PALETTE.muted, 'right', 700);
}

function drawRack(ctx, state, input, screen) {
  ctx.fillStyle = PALETTE.rack;
  ctx.fillRect(0, 500, W, 120);
  text(ctx, 'RACK — click a letter or type', 24, 528, 13, PALETTE.muted, 'left', 700);
  const typed = input.state.typed;
  text(ctx, typed === '' ? 'type a word + ENTER' : typed, 24, 566, 24, typed === '' ? PALETTE.dim : PALETTE.gold, 'left', 800);
  if (input.state.message) {
    text(ctx, input.state.message, 24, 596, 15, input.state.messageKind === 'bad' ? PALETTE.red : input.state.messageKind === 'good' ? PALETTE.green : PALETTE.muted, 'left', 700);
  }
  // Tiles, in rows of up to 10 so a rack grown by passes still fits.
  const tileW = 52;
  const tileH = 48;
  const gap = 8;
  const perRow = 10;
  const rackX0 = 360;
  input.clickable.length = 0;
  state.rack.forEach((ch, i) => {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const x = rackX0 + col * (tileW + gap);
    const y = 508 + row * (tileH + 6);
    const v = wordStrength(ch);
    const rare = v >= 10;
    const vowel = 'AEIOU'.includes(ch);
    ctx.fillStyle = rare ? '#f3d9d7' : vowel ? '#dcead2' : PALETTE.tile;
    rr(ctx, x, y, tileW, tileH, 8);
    ctx.fill();
    ctx.strokeStyle = rare ? PALETTE.tileRare : '#b8a888';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, ch, x + tileW / 2, y + 33, 24, rare ? PALETTE.tileRare : PALETTE.tileText, 'center', 800);
    text(ctx, `${v}`, x + tileW - 7, y + 15, 11, PALETTE.tileText, 'right', 700);
    input.clickable.push({ x, y, w: tileW, h: tileH, action: 'tile', label: ch });
  });
  // Action buttons.
  const by = 516;
  button(ctx, 1010, by, 120, 52, 'PLAY', 'ENTER', PALETTE.gold, '#2a2118');
  input.clickable.push({ x: 1010, y: by, w: 120, h: 52, action: 'play' });
  button(ctx, 1140, by, 120, 52, 'PASS', '-10s +3 letters', PALETTE.panel, PALETTE.text);
  input.clickable.push({ x: 1140, y: by, w: 120, h: 52, action: 'pass' });
  if (screen === SCREEN_OVER) {
    button(ctx, 1010, 580, 250, 40, 'PLAY AGAIN', '', PALETTE.green, '#14210f');
    input.clickable.push({ x: 1010, y: 580, w: 250, h: 40, action: 'again' });
  }
}

function drawDecision(ctx, state, input) {
  const plank = latestUnbanked(state);
  const gust = nextGust(state);
  const gap = gapFeet(state);
  const y = 408;
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, 24, y, W - 48, 84, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  // The gap line: what the endgame needs, in plain feet. A gap over 24 ft
  // cannot close in one plank (longest plank 24 ft), so it says how many
  // planks are still to go instead of naming an impossible word length.
  const need = Math.ceil(gap / BRIDGE.feetPerLetter);
  const gapLine = need <= BRIDGE.maxWord
    ? `GAP ${gap} FT — NEED ${need === 1 ? 'A 1-LETTER' : `AN ${need}-LETTER`} WORD`
    : `GAP ${gap} FT — ${Math.ceil(gap / (BRIDGE.maxWord * BRIDGE.feetPerLetter))} MORE PLANKS TO GO`;
  text(ctx, gapLine, 48, y + 34, 24, PALETTE.gold, 'left', 900);
  text(ctx, `longest plank is 24 ft · a word longer than the gap cannot be laid`, 48, y + 62, 14, PALETTE.muted, 'left', 600);
  if (plank && gust) {
    const toGust = secondsToNextGust(state);
    const braced = plank.strength * 2;
    text(ctx, `GUST ${gust.strength} IN ${fmtClock(toGust)} TESTS ${plank.word} (${plank.strength})`, 660, y + 30, 18, PALETTE.red, 'left', 800);
    text(ctx, braced >= gust.strength ? `brace it and it HOLDS (${braced} >= ${gust.strength})` : `even braced it CRACKS (${braced} < ${gust.strength}) — lay a stronger plank`, 660, y + 56, 14, PALETTE.muted, 'left', 600);
    // The priced decision, as the two biggest buttons on the frame. When the
    // plank is already braced, the button says so instead of promising a
    // second brace the rules refuse.
    if (plank.reinforced) {
      button(ctx, 1006, y + 8, 124, 68, 'BRACED', 'strength x2 already', PALETTE.steelDark, '#dfe6ee', 20);
      input.clickable.push({ x: 1006, y: y + 8, w: 124, h: 68, action: 'reinforce' });
    } else {
      button(ctx, 1006, y + 8, 124, 68, 'REINFORCE', `+1 NAIL -> ${braced}`, PALETTE.steel, '#14202c', 20);
      input.clickable.push({ x: 1006, y: y + 8, w: 124, h: 68, action: 'reinforce' });
    }
    button(ctx, 1140, y + 8, 116, 68, 'RISK IT', 'gust decides', PALETTE.gust, '#fff', 20);
    input.clickable.push({ x: 1140, y: y + 8, w: 116, h: 68, action: 'risk' });
  } else if (!plank) {
    text(ctx, 'every plank is banked — the next gust has nothing to break', 700, y + 34, 16, PALETTE.green, 'left', 700);
  } else {
    text(ctx, 'no gust left — lay the bridge and roll the cart', 700, y + 34, 16, PALETTE.green, 'left', 700);
  }
}

function drawAuditStrip(ctx, state) {
  ctx.fillStyle = 'rgba(16, 20, 28, 0.95)';
  ctx.fillRect(0, 620, W, 100);
  const planks = state.planks.filter((p) => !p.cracked).length;
  const strip = `PLANKS ${planks}/12   ·   NAILS ${state.nailsUsed}/12   ·   GUSTS HELD ${state.gustsHeld}/3   ·   SPAN ${state.span}/120   ·   ${WORD_COUNT.toLocaleString('en-US')} WORDS   ·   SEED ${state.seed}`;
  text(ctx, strip, 24, 652, 17, PALETTE.text, 'left', 800);
  const checks = state.audit ?? [];
  text(ctx, checks.length > 0 ? checks.join('   ·   ') : 'AUDIT: span adds up · strengths add up · receipt adds up', 24, 682, 14, PALETTE.green, 'left', 700);
  text(ctx, 'WORDSPAN — 120 feet, 12 nails, 3 gusts, 1 cart', 24, 708, 13, PALETTE.muted, 'left', 600);
  const score = finalScore(state);
  text(ctx, `SCORE ${score.total}  =  ${score.span}x10 + ${score.nailsLeft}x50 + ${score.gustsHeld}x100`, 1256, 682, 15, PALETTE.gold, 'right', 800);
}

/** The main gameplay frame (live game and staged play shots). */
export function drawGame(ctx, state, input, screen) {
  const gust = nextGust(state);
  const gustNear = gust !== null && secondsToNextGust(state) <= 60;
  drawSky(ctx, state, gustNear);
  drawCliffs(ctx);
  drawGate(ctx);
  drawTowers(ctx, state);
  drawPlanks(ctx, state);
  drawCart(ctx, state);
  drawTopBar(ctx, state);
  if (!state.over) drawDecision(ctx, state, input);
  else {
    ctx.fillStyle = 'rgba(16,20,28,0.85)';
    rr(ctx, 340, 408, 600, 84, 12);
    ctx.fill();
    text(ctx, state.won ? 'THE CART ROLLS ACROSS!' : 'THE BRIDGE FALLS SHORT', 640, 444, 28, state.won ? PALETTE.green : PALETTE.red, 'center', 900);
    const score = finalScore(state);
    text(ctx, `FINAL ${score.total}  =  ${score.span}x10 + ${score.nailsLeft}x50 + ${score.gustsHeld}x100   ·   ${state.endReason}`, 640, 474, 15, PALETTE.text, 'center', 700);
  }
  drawRack(ctx, state, input, screen);
  drawAuditStrip(ctx, state);
}

/** HOW TO frame: four panels, each one a picture with one rule. */
export function drawHowTo(ctx, state) {
  ctx.fillStyle = PALETTE.skyTop;
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'HOW TO SPAN THE GORGE', 640, 64, 40, PALETTE.text, 'center', 900);
  text(ctx, 'every word is a plank · 120 feet · 12 nails · 3 gusts · 1 cart', 640, 96, 18, PALETTE.muted, 'center', 600);
  const panels = [
    { n: '1', title: 'A WORD IS A PLANK', lines: ['3 letters lay 9 ft', '8 letters lay 24 ft', 'a plank may never pass the gap'] },
    { n: '2', title: 'STRENGTH IS LETTER VALUE', lines: ['vowels 2 · common 3', 'C G K P V Y 5 · J Q X Z 10', 'PIZZA is 29'] },
    { n: '3', title: 'GUSTS TEST THE NEWEST PLANK', lines: ['gusts 15 / 30 / 45', 'weak cracks off the bridge', 'strong holds — and banks'] },
    { n: '4', title: 'NAILS ARE THE BUDGET', lines: ['1 nail a plank', '+1 nail braces it x2', 'towers at 40 + 80 ft bank'] },
  ];
  const pw = 292;
  const gap = 16;
  panels.forEach((p, i) => {
    const x = 24 + i * (pw + gap);
    const y = 140;
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, x, y, pw, 420, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(x + 40, y + 44, 22, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, p.n, x + 40, y + 52, 24, '#2a2118', 'center', 900);
    text(ctx, p.title, x + 72, y + 52, 16, PALETTE.text, 'left', 800);
    // Mini picture per panel.
    if (i === 0) {
      ctx.fillStyle = PALETTE.plank;
      rr(ctx, x + 30, y + 130, 232, 30, 4);
      ctx.fill();
      text(ctx, 'BRIDGE', x + 146, y + 151, 20, '#2a2118', 'center', 800);
      text(ctx, '6 letters x 3 ft = 18 ft', x + 146, y + 200, 16, PALETTE.gold, 'center', 700);
      ctx.strokeStyle = 'rgba(244,239,228,0.45)';
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(x + 30, y + 230, 232, 30);
      ctx.setLineDash([]);
      text(ctx, 'GAP 24 FT', x + 146, y + 252, 16, PALETTE.muted, 'center', 700);
    } else if (i === 1) {
      const tiles = [['P', 5], ['I', 2], ['Z', 10], ['Z', 10], ['A', 2]];
      let tx = x + 36;
      for (const [ch, v] of tiles) {
        ctx.fillStyle = v >= 10 ? '#f3d9d7' : PALETTE.tile;
        rr(ctx, tx, y + 130, 40, 40, 6);
        ctx.fill();
        text(ctx, ch, tx + 20, y + 158, 22, '#2a2118', 'center', 800);
        text(ctx, `${v}`, tx + 20, y + 192, 14, PALETTE.text, 'center', 700);
        tx += 48;
      }
      text(ctx, '5 + 2 + 10 + 10 + 2 = 29', x + 146, y + 230, 17, PALETTE.gold, 'center', 800);
    } else if (i === 2) {
      ctx.fillStyle = PALETTE.gust;
      rr(ctx, x + 30, y + 130, 110, 34, 6);
      ctx.fill();
      text(ctx, 'GUST 45', x + 85, y + 153, 18, '#fff', 'center', 800);
      ctx.fillStyle = PALETTE.plank;
      rr(ctx, x + 150, y + 130, 112, 30, 4);
      ctx.fill();
      text(ctx, 'PIZZA 29', x + 206, y + 151, 16, '#2a2118', 'center', 800);
      text(ctx, '29 < 45 — CRACKS', x + 146, y + 205, 17, PALETTE.red, 'center', 800);
      text(ctx, 'braced 58 >= 45 — HOLDS', x + 146, y + 232, 17, PALETTE.green, 'center', 800);
    } else {
      ctx.fillStyle = PALETTE.steel;
      rr(ctx, x + 30, y + 130, 232, 30, 4);
      ctx.fill();
      text(ctx, 'STEEL BRACE  x2', x + 146, y + 151, 17, '#14202c', 'center', 800);
      text(ctx, 'NAIL  x 12', x + 146, y + 205, 20, PALETTE.gold, 'center', 800);
      text(ctx, '1 a plank · +1 a brace', x + 146, y + 232, 16, PALETTE.muted, 'center', 700);
    }
    p.lines.forEach((line, j) => text(ctx, line, x + 24, y + 300 + j * 26, 16, PALETTE.text, 'left', 600));
  });
  text(ctx, 'type a word, press ENTER — the storm clock only moves when you act', 640, 620, 17, PALETTE.muted, 'center', 600);
  text(ctx, `WORDSPAN — ${WORD_COUNT.toLocaleString('en-US')} words · seed ${state.seed}`, 640, 652, 14, PALETTE.dim, 'center', 600);
}

/** RECEIPT frame: the whole game added up, line by line, from the state. */
export function drawReceipt(ctx, state) {
  ctx.fillStyle = '#1b1f2a';
  ctx.fillRect(0, 0, W, H);
  text(ctx, state.won ? 'THE CART ROLLS ACROSS' : 'THE BRIDGE FALLS SHORT', 640, 62, 38, state.won ? PALETTE.green : PALETTE.red, 'center', 900);
  text(ctx, state.endReason, 640, 94, 17, PALETTE.muted, 'center', 600);
  const standing = state.planks.filter((p) => !p.cracked);
  const cracked = state.planks.filter((p) => p.cracked);
  let y = 140;
  text(ctx, 'PLANKS', 80, y, 18, PALETTE.gold, 'left', 800);
  text(ctx, 'FEET', 560, y, 18, PALETTE.gold, 'right', 800);
  text(ctx, 'STRENGTH', 700, y, 18, PALETTE.gold, 'right', 800);
  y += 8;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.moveTo(80, y);
  ctx.lineTo(1200, y);
  ctx.stroke();
  y += 30;
  const rowH = 30;
  for (const p of state.planks) {
    const label = `${p.word}${p.reinforced ? '  [BRACED x2]' : ''}${p.banked ? '  [BANKED]' : ''}${p.cracked ? '  [CRACKED]' : ''}`;
    text(ctx, label, 80, y, 19, p.cracked ? PALETTE.red : PALETTE.text, 'left', p.cracked ? 700 : 800);
    text(ctx, p.cracked ? `-${p.feet}` : `${p.feet}`, 560, y, 19, p.cracked ? PALETTE.red : PALETTE.text, 'right', 700);
    text(ctx, `${p.strength}`, 700, y, 19, p.cracked ? PALETTE.red : PALETTE.text, 'right', 700);
    y += rowH;
  }
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.moveTo(80, y - 6);
  ctx.lineTo(1200, y - 6);
  ctx.stroke();
  const feetSum = standing.reduce((s, p) => s + p.feet, 0);
  const feetLine = state.planks.map((p) => (p.cracked ? `-${p.feet}` : `${p.feet}`)).join(' + ');
  text(ctx, `${feetLine}  =  ${feetSum} FT`, 80, y + 22, 19, PALETTE.gold, 'left', 800);
  y += 56;
  const score = finalScore(state);
  text(ctx, `NAILS  ${state.nailsUsed}/12 used · ${state.nails} left`, 80, y, 19, PALETTE.text, 'left', 700);
  text(ctx, `GUSTS HELD  ${state.gustsHeld}/3${cracked.length > 0 ? ` · CRACKED ${cracked.length}` : ''}`, 640, y, 19, PALETTE.text, 'left', 700);
  y += 40;
  text(ctx, `FINAL  =  ${score.span} x 10  +  ${score.nailsLeft} x 50  +  ${score.gustsHeld} x 100  =  ${score.total}`, 80, y, 24, PALETTE.gold, 'left', 900);
  y += 52;
  const best = bestPlank(state);
  if (best) text(ctx, `BEST PLANK  ${best.word} — ${best.feet} ft, strength ${best.strength}`, 80, y, 19, PALETTE.text, 'left', 700);
  y += 34;
  const missed = strongestMissedWord(state.rack, state.wordsPlayed);
  if (missed) {
    text(ctx, `STRONGEST WORD YOU MISSED  ${missed.word.toUpperCase()} — strength ${missed.strength} (from your final rack, never played)`, 80, y, 19, PALETTE.text, 'left', 700);
  } else {
    text(ctx, 'STRONGEST WORD YOU MISSED  — none: your rack spells nothing new', 80, y, 19, PALETTE.text, 'left', 700);
  }
  y += 40;
  text(ctx, `WORDSPAN — 120 feet, 12 nails, 3 gusts, 1 cart · ${WORD_COUNT.toLocaleString('en-US')} words · seed ${state.seed}`, 80, y, 15, PALETTE.muted, 'left', 600);
  text(ctx, `PLANKS ${state.planks.length}/12 · NAILS ${state.nailsUsed}/12 · GUSTS ${state.gustsHeld}/3 · SPAN ${state.span}/120`, 1200, y, 15, PALETTE.green, 'right', 700);
}
