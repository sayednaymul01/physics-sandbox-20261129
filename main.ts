// Tumbleworks hand-in — copies game/ and screenshots/ to the output
// directory and writes dossier.json with the kit's buildDossier, exactly
// as the grader rebuilds it. Standard library only, Node 22.
// The output directory itself is never removed: the grader mounts it and
// the process cannot delete it, so only its contents are cleared.

import { buildDossier } from './vendor/makefun-game.ts';
import {
  cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function clearContents(dir: string): void {
  // Clear what is inside the directory, never the directory itself.
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const name of readdirSync(dir)) {
    const target = join(dir, name);
    rmSync(target, { recursive: true, force: true });
  }
}

function copyTree(source: string, dest: string): number {
  mkdirSync(dest, { recursive: true });
  let count = 0;
  for (const name of readdirSync(source)) {
    const from = join(source, name);
    const to = join(dest, name);
    const info = statSync(from);
    if (info.isDirectory()) {
      count += copyTree(from, to);
    } else {
      cpSync(from, to);
      count += 1;
    }
  }
  return count;
}

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  if (!existsSync(gameDir)) throw new Error(`game/ not found under ${REPO_ROOT}`);
  if (!existsSync(shotsDir)) throw new Error(`screenshots/ not found under ${REPO_ROOT}`);

  clearContents(OUTPUT_DIR);
  mkdirSync(OUTPUT_DIR, { recursive: true });

  const gameFiles = copyTree(gameDir, join(OUTPUT_DIR, 'game'));
  const shotFiles = copyTree(shotsDir, join(OUTPUT_DIR, 'screenshots'));

  const dossier = buildDossier(OUTPUT_DIR, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  // The dossier bytes go out exactly as buildDossier wrote them.
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);

  console.log(`Tumbleworks handed in: ${gameFiles} game files, ${shotFiles} screenshots, dossier ${dossier.length} bytes -> ${OUTPUT_DIR}`);
}

main();
