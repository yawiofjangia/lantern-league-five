// main.ts — the hand-in program for Lantern League: Floodlight Five.
// It copies the playable game and its screenshots into the output
// directory the grader provides, then writes the dossier the judge reads
// with the kit library, exactly as the bounty's scorer rebuilds it.

import { cpSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function handIn(): void {
  const gameSource = join(repoRoot, 'game');
  const shotsSource = join(repoRoot, 'screenshots');
  if (!existsSync(join(gameSource, 'index.html'))) {
    throw new Error('game/index.html is missing: there is no game to hand in');
  }
  if (!existsSync(shotsSource)) {
    throw new Error('screenshots/ is missing: the entry needs its renders');
  }
  mkdirSync(outputDir, { recursive: true });
  cpSync(gameSource, join(outputDir, 'game'), { recursive: true });
  cpSync(shotsSource, join(outputDir, 'screenshots'), { recursive: true });

  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`handed in Lantern League: game, screenshots and a ${dossier.length}-byte dossier in ${outputDir}`);
}

handIn();
