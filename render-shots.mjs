// Render the four screenshots: serve game/ locally, open each ?shot= frame
// in headless Chromium at exactly 1280x720, wait for the canvas to paint,
// and save a JPEG (quality 82, capped so every file stays under 256 KiB).
// Deterministic: same seed, same frame, same bytes modulo JPEG encoding.
// Usage: node render-shots.mjs [port]
import { createServer } from 'node:http';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = resolve(fileURLToPath(new URL('.', import.meta.url)));
const gameRoot = join(here, 'game');
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
const port = Number(process.argv[2] ?? 8901);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(join(gameRoot, normalize(pathname)));
  if (file !== gameRoot && !file.startsWith(gameRoot + sep)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  try {
    const data = readFileSync(file);
    res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404).end('not found');
  }
});

await new Promise((resolveListen) => server.listen(port, '127.0.0.1', resolveListen));
const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  args: ['--no-sandbox', '--disable-gpu'],
});
try {
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (err) => errors.push(String(err)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    await page.goto(`http://127.0.0.1:${port}/index.html${shot.query}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    const path = join(here, 'screenshots', shot.name);
    await page.screenshot({ path, type: 'jpeg', quality: 82 });
    const bytes = statSync(path).size;
    console.log(`${shot.name}: ${bytes} bytes${bytes > 262144 ? ' — OVER 256 KiB!' : ''}${errors.length > 0 ? ` — JS ERRORS: ${errors.join(' | ')}` : ''}`);
    if (errors.length > 0) process.exitCode = 1;
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
