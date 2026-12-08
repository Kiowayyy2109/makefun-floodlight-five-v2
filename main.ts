// Floodlight Five — Neon Night League: the hand-in program for make.fun.
// Written for the "Make the best soccer game" bounty (best-soccer-game-20261207-1600).
// It copies the playable game and its screenshots into the output directory
// and writes the dossier the scorer expects, using the kit's own library so
// the bytes match what the gate rebuilds.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps, as the library documents them: the dossier text cap, the
// screenshot count and size caps, and the game tree file and byte caps.
const GATE_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function handIn() {
  mkdirSync(outDir, { recursive: true });
  cpSync(`${here}/game`, `${outDir}/game`, { recursive: true });
  cpSync(`${here}/screenshots`, `${outDir}/screenshots`, { recursive: true });
  const dossier = buildDossier(outDir, GATE_CAPS);
  writeFileSync(`${outDir}/dossier.json`, dossier);
  console.log(`Floodlight Five handed in: dossier.json ${dossier.length} bytes -> ${outDir}`);
}

handIn();
