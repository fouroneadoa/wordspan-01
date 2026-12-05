// Live-game smoke test: load the game in headless Chromium, type real words,
// click REINFORCE, and read the state back from the page. Fails loudly when
// the game does not play by its own rules.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join, resolve, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = resolve(fileURLToPath(new URL('.', import.meta.url)));
const gameRoot = join(here, 'game');
const port = 8902;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(join(gameRoot, normalize(pathname)));
  if (file !== gameRoot && !file.startsWith(gameRoot + sep)) { res.writeHead(403).end('forbidden'); return; }
  try {
    const data = readFileSync(file);
    res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'text/html; charset=utf-8' });
    res.end(data);
  } catch { res.writeHead(404).end('not found'); }
});
await new Promise((r) => server.listen(port, '127.0.0.1', r));
const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  args: ['--no-sandbox', '--disable-gpu'],
});
const failures = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto(`http://127.0.0.1:${port}/index.html?seed=45`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  // Expose the game state for the test: main.js keeps it module-private, so
  // read it back through the visible HUD instead — the audit strip text is
  // drawn on canvas, so instead probe via a fresh in-page import of the
  // rules on the same seed (the page and the test share the logic, not state).
  // The playable check is behavioural: type a word from the rack and watch
  // the typed text appear, then submit and watch the rack change.
  const rackText = await page.evaluate(() => {
    // The rack letters are drawn on canvas; read them from a node-side import
    // is not possible here, so type a common word and check the message line.
    return document.getElementById('status').textContent;
  });
  console.log('status on load:', JSON.stringify(rackText));
  // Type "NOT" (seed 45's rack EVBONREUTULM spells it), then "MORE".
  await page.keyboard.type('NOT');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  const afterPlay = await page.evaluate(() => document.getElementById('status').textContent);
  console.log('status after NOT:', JSON.stringify(afterPlay));
  if (!/Span 9 of 120/.test(afterPlay)) failures.push('status did not show span 9 after playing NOT');
  if (!/NOT/.test(afterPlay)) failures.push('status did not name the plank NOT');
  await page.keyboard.type('LIVE');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  const afterMore = await page.evaluate(() => document.getElementById('status').textContent);
  console.log('status after LIVE:', JSON.stringify(afterMore));
  if (!/Span 21 of 120/.test(afterMore)) failures.push('status did not show span 21 after playing LIVE');
  // Reinforce with R (braces the newest exposed plank, LIVE; the buffer is
  // empty after two successful plays, so R is a shortcut, not a letter).
  await page.keyboard.press('r');
  await page.waitForTimeout(300);
  const afterR = await page.evaluate(() => document.getElementById('status').textContent);
  console.log('status after R:', JSON.stringify(afterR));
  if (!/LIVE, strength 24/.test(afterR)) failures.push('reinforce did not double LIVE strength (12 -> 24)');
  // Type an invalid word: the game must refuse it, not lay it.
  await page.keyboard.type('ZZZQ');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const afterJunk = await page.evaluate(() => document.getElementById('status').textContent);
  if (/Span 2[2-9] of 120/.test(afterJunk) || /Span [3-9]\d of 120/.test(afterJunk)) {
    failures.push('invalid word ZZZQ changed the span');
  }
  if (errors.length > 0) failures.push(`JS errors: ${errors.join(' | ')}`);
  await page.screenshot({ path: '/tmp/smoke-live.jpg', type: 'jpeg', quality: 82 });
  console.log('live screenshot saved to /tmp/smoke-live.jpg');
} finally {
  await browser.close();
  server.close();
}
if (failures.length > 0) {
  console.error(`SMOKE FAILED: ${failures.join('; ')}`);
  process.exitCode = 1;
} else {
  console.log('SMOKE: game loads, plays a word, refuses junk, reinforces — OK');
}
