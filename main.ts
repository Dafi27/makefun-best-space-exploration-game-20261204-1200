// The Vireo Reach — hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into the output
// directory and writes /output/dossier.json with the kit's buildDossier, so
// the judge reads exactly the game that was tested. It never removes the
// output directory itself — only the entries inside it — because the grader
// runs as an unprivileged user on a read-only root and /output is a mount
// point it may write inside but not remove, rename or chmod. It writes
// deterministic bytes: the same repository always hands in the same dossier.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader, MAKEFUN_OUTPUT_DIR is unset and /output is used.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for this bounty: the dossier text is capped at
// 160 KiB, at most 4 screenshots of 256 KiB each, game/ at most 993 files
// and 48 MiB, paths at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearChildren(dir: string): void {
  // Remove only the entries inside the directory, never the directory.
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function makeReadable(dir: string): void {
  // The grader reads /output as another user, so everything left there is
  // world-readable: files 0644, directories 0755.
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) {
      chmodSync(path, 0o755);
      makeReadable(path);
    } else if (st.isFile()) {
      chmodSync(path, 0o644);
    }
  }
}

mkdirSync(out, { recursive: true });
clearChildren(out);
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

if (process.exitCode !== 1) {
  makeReadable(out);
  console.log(`main.ts: wrote ${out}/dossier.json, game/ and screenshots/`);
}
