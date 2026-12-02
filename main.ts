// Starfall Courier — the entry's hand-in program.
//
// Run it from the repository root:
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// It stages the finished entry in the output directory — a copy of game/
// and a copy of screenshots/ — and then writes dossier.json there, built
// from the staged copies by the kit's buildDossier. It needs nothing but
// the Node 22 standard library, and it never looks at the clock, draws a
// random number, or touches the network, so two runs over the same inputs
// write byte-identical outputs.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// Caps the competition's gate hands buildDossier. The text cap is in
// UTF-8 bytes; screenshots are capped at four, each at most 256 KiB; game/
// is capped at 993 entries totalling at most 48 MiB, with no single path
// over 1000 bytes — 993, not 1000, because the platform counts game/,
// screenshots/ and dossier.json together against its own 1000-entry cap.
const TEXT_CAP_BYTES = 163840;
const SCREENSHOT_LIMIT = 4;
const SCREENSHOT_CAP_BYTES = 262144;
const GAME_ENTRY_LIMIT = 993;
const GAME_CAP_BYTES = 48 * 1024 * 1024;
const GAME_PATH_CAP_BYTES = 1000;

// The repository root is the folder this file lives in; the output
// directory comes from the environment, defaulting to /output.
const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Stage the entry: fresh copies of game/ and screenshots/ in the output.
mkdirSync(outputDir, { recursive: true });
for (const folder of ['game', 'screenshots']) {
  cpSync(join(repoRoot, folder), join(outputDir, folder), { recursive: true });
}

// Describe the staged entry and write the dossier beside it.
let dossier: Uint8Array;
try {
  dossier = buildDossier(outputDir, {
    text_max_bytes: TEXT_CAP_BYTES,
    screenshots: { max: SCREENSHOT_LIMIT, max_bytes: SCREENSHOT_CAP_BYTES },
    game_max_files: GAME_ENTRY_LIMIT,
    game_max_bytes: GAME_CAP_BYTES,
    game_path_max_bytes: GAME_PATH_CAP_BYTES,
  });
} catch (error) {
  if (error instanceof DossierError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
writeFileSync(join(outputDir, 'dossier.json'), dossier);
