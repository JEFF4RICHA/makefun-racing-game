// Ember Coast GP — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. The grader runs it twice; both runs write the same bytes.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every way this entry breaks the dossier caps, one line each. */
function listProblems(dir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string, rel: string) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      if (Buffer.byteLength(childRel) > 1000) problems.push(`game/${childRel}: path over 1000 bytes`);
      if (entry.isDirectory()) walk(join(path, entry.name), childRel);
      else if (entry.isFile()) bytes += lstatSync(join(path, entry.name)).size;
      else problems.push(`game/${childRel}: not a plain file or directory`);
    }
  };
  try {
    walk(gameDir, '');
  } catch {
    problems.push('game/ is missing or not a directory');
  }
  if (entries > 993) problems.push(`game/ has ${entries} files and directories (max 993)`);
  if (bytes > 50331648) problems.push(`game/ files come to ${bytes} bytes (max 50331648)`);
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing');
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.'));
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > 4) problems.push(`screenshots/ has ${shots.length} files (max 4)`);
    for (const shot of shots) {
      if (lstatSync(join(shotsDir, shot.name)).size > 262144) problems.push(`screenshots/${shot.name} is over 256 KiB`);
    }
  } catch {
    problems.push('screenshots/ is missing or not a directory');
  }
  return problems;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const problems = listProblems(out);
  console.error('main.ts: no dossier.json written: buildDossier refuses this entry:');
  for (const problem of problems) console.error(`  ${problem}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}
