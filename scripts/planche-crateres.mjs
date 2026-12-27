// The before / after sheet of the craters (AD-crateres-5): ten fixed bodies, each as a photograph and as a thumbnail,
// drawn by the core that `WASM_DIR` names (the loader of `src/wasm/charger.ts`), written as WebP.
//
//   WASM_DIR=<worktree of the base>/rust/pkg node --import tsx scripts/planche-crateres.mjs --sortie avant
//   node --import tsx scripts/planche-crateres.mjs --sortie apres
//   node --import tsx scripts/planche-crateres.mjs --sortie page     (writes docs/maquettes/crateres.md from the two measures)
//
// `avant|apres` write `docs/maquettes/crateres/<sortie>-<n>-<photo|vignette>.webp` and `mesures-<sortie>.json`
// (share of the diameter of the largest crater and median of five renders of the photograph, in ms; the commit
// and the machine). The pictures and the shares are the same at each run; the times are not. Not a test: no image
// of reference, no timing in the suite.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chargerModule } from '../src/wasm/charger.ts';
import { encoderWebp } from '../src/services/swn/webp.ts';

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DOSSIER = join(RACINE, 'docs/maquettes/crateres');
const PAGE = join(RACINE, 'docs/maquettes/crateres.md');

const PHOTO = { largeur: 1024, hauteur: 768 };
const VIGNETTE = 512;
const RENDUS = 5;
/** The largest crater of the reference's engine, as a share of the diameter (`main` has no export to tell it). */
const RAYON_REFERENCE = 0.22;

const LUNE = { type: 'rocheux', taille: 0.05, aspect: {} };
/** The ten bodies, in the sheet's order; seeds fixed by `graine`. */
export const CORPS = [
  { nom: 'Moon-like moon, taille 0.006', entree: { type: 'rocheux', taille: 0.006, aspect: { graine: 101 } } },
  { nom: 'Moon-like moon, taille 0.012', entree: { type: 'rocheux', taille: 0.012, aspect: { graine: 102 } } },
  { nom: 'Moon-like moon, taille 0.025', entree: { type: 'rocheux', taille: 0.025, aspect: { graine: 103 } } },
  { nom: 'Moon-like moon, taille 0.05', entree: { type: 'rocheux', taille: 0.05, aspect: { graine: 104 } } },
  { nom: 'Rocky planet, taille 0.105', entree: { type: 'rocheux', taille: 0.105, aspect: { graine: 105 } } },
  { nom: 'Rocky planet, taille 0.14', entree: { type: 'rocheux', taille: 0.14, aspect: { graine: 106 } } },
  {
    nom: 'Moon in front of its planet (taille 0.05, planet 0.14)',
    entree: { ...LUNE, aspect: { graine: 107 }, mere: { type: 'rocheux', taille: 0.14, aspect: { graine: 117 } } },
  },
  { nom: 'Moon-like moon, cratere 0.3', entree: { ...LUNE, aspect: { graine: 108, cratere: 0.3 } } },
  { nom: 'Moon-like moon, crateres_nombre 600', entree: { ...LUNE, aspect: { graine: 109, crateres_nombre: 600 } } },
  { nom: 'Icy body, cratere_glace 1', entree: { type: 'glace', taille: 0.05, aspect: { graine: 110, cratere_glace: 1 } } },
];

function option(nom) {
  const i = process.argv.indexOf(nom);
  return i > 0 ? process.argv[i + 1] : undefined;
}

function mediane(valeurs) {
  const t = [...valeurs].sort((a, b) => a - b);
  return t[Math.floor(t.length / 2)];
}

function commit() {
  // The tree of the core drawn: `<tree>/rust/pkg` when `WASM_DIR` is set, else this one.
  const arbre = process.env.WASM_DIR ? resolve(process.env.WASM_DIR, '../..') : RACINE;
  try {
    return execFileSync('git', ['-C', arbre, 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'inconnu';
  }
}

async function dessiner(sortie) {
  const coeur = await chargerModule('coeur');
  const version = coeur.version_rendu();
  mkdirSync(DOSSIER, { recursive: true });
  const corps = [];
  for (const [i, c] of CORPS.entries()) {
    const n = String(i + 1).padStart(2, '0');
    const entree = JSON.stringify(c.entree);
    const temps = [];
    let photo;
    for (let k = 0; k < RENDUS; k++) {
      const t0 = performance.now();
      photo = coeur.dessiner_scene(entree, PHOTO.largeur, PHOTO.hauteur, version, undefined, undefined);
      temps.push(performance.now() - t0);
    }
    // The thumbnail is the body alone (a moon's planet is part of its photograph only), lit from the side.
    const { mere: _mere, ...seul } = c.entree;
    const vignette = coeur.dessiner_astre(JSON.stringify(seul), VIGNETTE, version, 0, undefined);
    writeFileSync(join(DOSSIER, `${sortie}-${n}-photo.webp`), encoderWebp(photo, PHOTO.largeur, PHOTO.hauteur));
    writeFileSync(join(DOSSIER, `${sortie}-${n}-vignette.webp`), encoderWebp(vignette, VIGNETTE, VIGNETTE));
    const part = sortie === 'apres' ? Math.round(coeur.rayon_max_crateres(c.entree.taille) * 1e6) / 1e6 : RAYON_REFERENCE;
    const ms = Math.round(mediane(temps) * 10) / 10;
    corps.push({ n, nom: c.nom, part, ms });
    console.log(`${n}\t${c.nom}\tlargest crater ${part} of the diameter\tphoto ${ms} ms`);
  }
  const machine = `${cpus()[0]?.model ?? '?'} × ${cpus().length}, ${Math.round(totalmem() / 2 ** 30)} GiB, Node ${process.version}`;
  const mesures = { sortie, commit: commit(), version_rendu: version, machine, mediane_ms: mediane(corps.map((c) => c.ms)), corps };
  writeFileSync(join(DOSSIER, `mesures-${sortie}.json`), `${JSON.stringify(mesures, null, 2)}\n`);
  console.log(`${sortie}: render version ${version}, median photo ${mesures.mediane_ms} ms, commit ${mesures.commit}`);
}

function page() {
  const lire = (s) => JSON.parse(readFileSync(join(DOSSIER, `mesures-${s}.json`), 'utf8'));
  const avant = lire('avant');
  const apres = lire('apres');
  const rapport = apres.mediane_ms / avant.mediane_ms;
  const fmt = (x) => x.toLocaleString('en-US', { maximumFractionDigits: 3 });
  const l = [];
  l.push('# Craters at the scale of the body — before / after sheet', '');
  l.push('Reference mockup of `kanevas-moteur-crateres` (AD-crateres-5). Ten fixed bodies, each as a photograph (1024 × 768, the photographs\' light) and as a thumbnail (512 px, lit from the side: `angle` 0, the terminator across the disc, where the light grazes). *Before* is the engine of `main` at the base of the slice, *after* the engine of the slice. The judgement of the look is the product owner\'s, on this sheet.', '');
  l.push('Regenerate: build the core of each tree (`npm run build:wasm`), then `WASM_DIR=<base tree>/rust/pkg node --import tsx scripts/planche-crateres.mjs --sortie avant`, `node --import tsx scripts/planche-crateres.mjs --sortie apres`, and `--sortie page` for this page. The pictures and the shares of the diameter come out the same at each run; the times do not.', '');
  l.push('## Measure', '');
  l.push(`| | before | after |`, '|---|---|---|');
  l.push(`| Commit | \`${avant.commit}\` | \`${apres.commit}\` |`);
  l.push(`| Render version | ${avant.version_rendu} | ${apres.version_rendu} |`);
  l.push(`| Median of the ten photographs (ms) | ${fmt(avant.mediane_ms)} | ${fmt(apres.mediane_ms)} |`);
  l.push('', `Ratio after / before: **${fmt(Math.round(rapport * 1000) / 1000)}** (accepted: at most 1.25).`, '');
  l.push(`Machine (one session, both builds, release Wasm of the repository): ${apres.machine}. Each time is the median of five renders of the photograph by \`dessiner_scene\`. The share of the diameter of the largest crater is, after, the law's own function (\`rayon_max_crateres(taille)\`), before the reference's constant 0.22 (the build of \`main\` has no export to tell it).`, '');
  l.push('## Constants of the detail layer', '');
  l.push('Set on this sheet within the bounds of AD-crateres-2 (`rust/modules/coeur/src/rendu/corps.rs`, named constants):', '');
  l.push('| Constant | Value | Note |', '|---|---|---|');
  l.push('| `OCTAVES_MAX` | 3 | four at most; four cost 1.28 of the time, three 1.2 |');
  l.push('| `PIXELS_MIN` | 1.5 | the bound; 1.0 cost 1.3 |');
  l.push('| `CHANCE_CELLULE` | 0.55 | unchanged |');
  l.push('| `RAYON_CELLULE` | 0.25 to 0.45 | unchanged (a narrower range leaves too few shaded craters on ice) |');
  l.push('| `PORTEE_RAYONS` | 1.5 | the reach of a crater of the layer, in radii (1.8 on the list); the rim left past it is under 2 % of the bowl |', '');
  l.push('The timings of this machine vary by about ±10 % from one session to the next (five sessions gave ratios 1.10 to 1.30); the session kept here is the one of median ratio.', '');
  l.push('## Bodies', '');
  for (const [i, a] of avant.corps.entries()) {
    const p = apres.corps[i];
    l.push(`### ${Number(a.n)}. ${a.nom}`, '');
    l.push('| | before | after |', '|---|---|---|');
    l.push(`| Largest crater (share of the diameter) | ${a.part} | ${p.part} |`);
    l.push(`| Photograph, median of 5 (ms) | ${a.ms} | ${p.ms} |`);
    l.push('', '| | before | after |', '|---|---|---|');
    l.push(`| Photograph | ![before](crateres/avant-${a.n}-photo.webp) | ![after](crateres/apres-${a.n}-photo.webp) |`);
    l.push(`| Thumbnail | ![before](crateres/avant-${a.n}-vignette.webp) | ![after](crateres/apres-${a.n}-vignette.webp) |`, '');
  }
  writeFileSync(PAGE, `${l.join('\n')}\n`);
  console.log(`page written: ${PAGE}`);
}

const sortie = option('--sortie');
if (sortie === 'page') page();
else if (sortie === 'avant' || sortie === 'apres') await dessiner(sortie);
else {
  console.error('Usage: planche-crateres.mjs --sortie <avant|apres|page>');
  process.exit(2);
}
