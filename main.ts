// main.ts — hands in Giblet's Great Escape (Node 22, standard library only).
//
// The game lives in this repository as plain static files under game/
// (game/index.html plus its ES modules, no library, no network request) and
// its screenshots live under screenshots/. This program copies both folders
// into the output directory and writes /output/dossier.json — the summary
// the judge reads — using the vendored make.fun library.
//
// Run it outside the grader like this:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Inside the grader, MAKEFUN_OUTPUT_DIR is unset and /output is used.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The repository root: the folder this file sits in.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));

// The grader gives us a writable /output; locally we take MAKEFUN_OUTPUT_DIR.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy the playable game and the screenshots into the output directory.
mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// Build the dossier from what is now in the output directory, using the same
// caps the scorer enforces: at most 4 screenshots of 256 KiB each, at most
// 993 files / 48 MiB under game/, and a dossier text of at most 160 KiB.
writeFileSync(
  join(outputDir, 'dossier.json'),
  buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
