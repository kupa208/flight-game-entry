// Lantern Sky Courier hand-in program.
//
// Node 22, standard library only. Running this file gathers the
// finished entry: the playable static game under game/ and the four
// screenshots under screenshots/ are copied into the output folder
// (/output when graded, or MAKEFUN_OUTPUT_DIR for a local rehearsal),
// then dossier.json is written beside them with the buildDossier
// helper vendored from the competition kit.
//
// The game needs no build step of its own. game/index.html plus its
// ES modules, stylesheet and canvas art are the whole product, and
// nothing in it reaches for the network while it plays.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Mirror the scorer's ceilings locally so a rehearsal run refuses
// exactly what the grader would refuse: four screenshots of at most
// 256 KiB each, a bounded game/ tree, short paths, and a dossier
// source text that stays under its cap.
const ceilings: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

let failed = false;

function carryOver(folder: string): void {
  const from = join(here, folder);
  if (!existsSync(from)) {
    console.error(`main.ts: ${folder}/ is missing next to main.ts, nothing to hand in`);
    failed = true;
    return;
  }
  cpSync(from, join(outputDir, folder), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
carryOver('game');
carryOver('screenshots');

if (failed) {
  process.exitCode = 1;
} else {
  try {
    const dossier = buildDossier(outputDir, ceilings);
    writeFileSync(join(outputDir, 'dossier.json'), dossier);
    console.log(`Lantern Sky Courier handed in: game/, screenshots/ and dossier.json are in ${outputDir}`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: dossier.json was not written: ${err.message}`);
      console.error('Fix the named file, then run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts');
      process.exitCode = 1;
    } else {
      throw err;
    }
  }
}
