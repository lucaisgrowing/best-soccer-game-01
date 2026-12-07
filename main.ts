// Golden Boot Derby — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into the output directory
// and writes dossier.json with make.fun's vendored library.
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output. The program
// only copies files, so two runs always write byte-identical output.
import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`wrote ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(findRefusals(out));
  process.exitCode = 1;
}

// Every rule buildDossier would refuse on, so one failed run names them all.
function findRefusals(dir) {
  const problems = [];
  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir)) return '  dossier: game/ is missing';
  let entries = 0;
  let bytes = 0;
  const walk = (path) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      entries += 1;
      const full = join(path, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) bytes += lstatSync(full).size;
      else problems.push(`  dossier: game/${entry.name} is not a plain file`);
    }
  };
  walk(gameDir);
  if (entries > 993) problems.push(`  dossier cap: game/ has ${entries} entries (max 993)`);
  if (bytes > 50331648) problems.push(`  dossier cap: game/ is ${bytes} bytes (max 50331648)`);
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) problems.push('  dossier: screenshots/ is missing');
  else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length === 0) problems.push('  dossier: screenshots/ holds no image');
    if (shots.length > 4) problems.push(`  dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > 262144) problems.push(`  dossier cap: screenshots/${name} is ${size} bytes (max 262144)`);
      if (!/\.(png|jpe?g)$/i.test(name)) problems.push(`  dossier: screenshots/${name} is not a PNG or JPEG`);
    }
  }
  return problems.length > 0 ? problems.join('\n') : '  (no other refusal found by the local check)';
}
