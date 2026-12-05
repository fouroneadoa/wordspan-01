// WORDSPAN hand-in (Node 22, standard library only): copy this repo's game/
// and screenshots/ into the grader's output directory and write
// dossier.json with the vendored make.fun library, so the judge reads exactly
// what the repo holds. Run it locally as:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (OUT_DIR works too when MAKEFUN_OUTPUT_DIR is not set.) It refuses to
// write a dossier the scorer would refuse, and prints every reason.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? process.env.OUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// bytes; the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of
// game files in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`WORDSPAN dossier written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalText(out, caps, err));
  process.exitCode = 1;
}

// ---- refusal reporting: my own check of the same caps buildDossier enforces ----

import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';

/**
 * Every reason buildDossier would refuse `dir` under `caps`, one line each.
 * buildDossier itself stops at the first refusal, so this walks the whole
 * tree and lists them all: game/ entry counts and bytes, the index.html
 * size, screenshot count / size / format. Paths are measured in bytes.
 */
function refusalText(dir: string, caps: DossierCaps, err: Error): string {
  const reasons: string[] = [];
  const num = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');

  const entries: { rel: string; bytes: number; dir: boolean }[] = [];
  const walk = (base: string, rel: string): void => {
    let items;
    try {
      items = readdirSync(rel === '' ? base : join(base, rel), { withFileTypes: true });
    } catch {
      reasons.push(`dossier: ${rel === '' ? 'game/' : `game/${rel}/`} cannot be read`);
      return;
    }
    for (const item of items) {
      const path = rel === '' ? item.name : `${rel}/${item.name}`;
      if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
        reasons.push(`dossier cap: game/${path} is a path of ${num(Buffer.byteLength(path))} bytes (max ${num(GAME_PATH_MAX_BYTES)})`);
      }
      const st = lstatSync(join(base, path));
      if (st.isDirectory()) {
        entries.push({ rel: path, bytes: 0, dir: true });
        walk(base, path);
      } else if (st.isFile()) {
        entries.push({ rel: path, bytes: st.size, dir: false });
      } else {
        reasons.push(`dossier: game/${path} is a link or special file (game/ holds plain files only)`);
      }
    }
  };
  if (!existsSync(gameDir)) {
    reasons.push('dossier: game/ is missing (it holds index.html and the game sources)');
  } else {
    walk(gameDir, '');
    const files = entries.filter((e) => !e.dir);
    if (entries.length > (caps.game_max_files ?? Infinity)) {
      reasons.push(`dossier cap: game/ has ${num(entries.length)} files and directories (max ${num(caps.game_max_files ?? 0)})`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > (caps.game_max_bytes ?? Infinity)) {
      const biggest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3);
      reasons.push(`dossier cap: game/ files come to ${num(total)} bytes (max ${num(caps.game_max_bytes ?? 0)}); largest: ${biggest.map((f) => `game/${f.rel} (${num(f.bytes)} bytes)`).join(', ')}`);
    }
    const index = files.find((f) => f.rel === 'index.html');
    if (!index) reasons.push('dossier: game/index.html is missing (the page a browser opens)');
    else if (index.bytes > INDEX_HTML_MAX_BYTES) reasons.push(`dossier cap: game/index.html is ${num(index.bytes)} bytes (max ${num(INDEX_HTML_MAX_BYTES)})`);
  }

  if (!existsSync(shotsDir)) {
    reasons.push('dossier: screenshots/ is missing (it holds the screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const maxShot = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    if (shots.length === 0) reasons.push('dossier: screenshots/ holds no image');
    if (shots.length > maxShots) reasons.push(`dossier cap: screenshots/ has ${num(shots.length)} files (max ${num(maxShots)})`);
    const pngHead = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      const bytes = lstatSync(path).size;
      if (bytes > maxShot) reasons.push(`dossier cap: screenshots/${name} is ${num(bytes)} bytes (max ${num(maxShot)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(pngHead) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        reasons.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }

  if (reasons.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${reasons.length} reason${reasons.length === 1 ? '' : 's'}):`,
    ...reasons.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
