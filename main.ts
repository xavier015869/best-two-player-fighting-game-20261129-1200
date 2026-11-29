// main.ts — entrypoint for best-two-player-fighting-game-20261129-1200.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from
// vendor/makefun-game.ts. Node 22, standard library only.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(message);
  process.exitCode = 1;
  throw new Error(message);
}

function main(): void {
  const gameDir = join(repoRoot, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    fail('game/index.html is missing from the repository');
  }
  mkdirSync(outDir, { recursive: true });
  for (const name of ['game', 'screenshots']) {
    const dest = join(outDir, name);
    // Clear any stale output first so two runs write identical bytes.
    rmSync(dest, { recursive: true, force: true });
    const src = join(repoRoot, name);
    if (existsSync(src)) cpSync(src, dest, { recursive: true });
  }
  try {
    const dossier = buildDossier(outDir, caps);
    writeFileSync(join(outDir, 'dossier.json'), dossier);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier error (${err.limit ?? 'input'}): ${err.message}`);
    } else {
      console.error(err);
    }
    process.exitCode = 1;
  }
}

main();
