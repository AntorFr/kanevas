// The before / after sheet of the comets' pose (AD-comete-pose-3): twelve fixed comets, each as an illustration and as a
// photograph, drawn by the core that `WASM_DIR` names (the loader of `src/wasm/charger.ts`), written as WebP.
//
//   WASM_DIR=<worktree of the base>/rust/pkg node --import tsx scripts/planche-cometes.mjs --sortie avant
//   node --import tsx scripts/planche-cometes.mjs --sortie apres
//   node --import tsx scripts/planche-cometes.mjs --sortie page     (writes docs/maquettes/comete-pose.md from the two measures)
//
// The comets: the first ten that `tirer_systeme(q, 0, 0.8, "K", version_generateur_courante(), "{}")` draws for
// q = 0, 1, 2, … (the system's comet when it has one), then the first once more with `vue: "face"` and with `vue: "profil"`.
// `avant|apres` write `docs/maquettes/comete-pose/<sortie>-<n>-<illustration|photo>.webp` and `mesures-<sortie>.json` (the
// pose, and the median of five renders of the photograph, in ms; the commit and the machine). Each comet is drawn twice and
// nothing is written when the two drawings differ. The pictures and the poses are the same at each run; the times are not.
// The pose of `apres` is read from `cargo run --release --example poses_cometes` of the core (no Wasm export); `avant` has
// none (the comet follows its `sens`). Not a test: no image of reference, no timing in the suite.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chargerModule } from '../src/wasm/charger.ts';
import { encoderWebp } from '../src/services/swn/webp.ts';

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DOSSIER = join(RACINE, 'docs/maquettes/comete-pose');
const PAGE = join(RACINE, 'docs/maquettes/comete-pose.md');

const PHOTO = { largeur: 1024, hauteur: 768 };
const ILLUSTRATION = 512;
const RENDUS = 5;
const TIRAGES = 10;

function option(nom) {
  const i = process.argv.indexOf(nom);
  return i > 0 ? process.argv[i + 1] : undefined;
}

function mediane(valeurs) {
  const t = [...valeurs].sort((a, b) => a - b);
  return t[Math.floor(t.length / 2)];
}

function arbre() {
  // The tree of the core drawn: `<tree>/rust/pkg` when `WASM_DIR` is set, else this one.
  return process.env.WASM_DIR ? resolve(process.env.WASM_DIR, '../..') : RACINE;
}

function commit() {
  try {
    return execFileSync('git', ['-C', arbre(), 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'inconnu';
  }
}

/** The twelve comets, in the sheet's order. */
function comètes(coeur) {
  const version = coeur.version_generateur_courante();
  const tirees = [];
  for (let q = 0; tirees.length < TIRAGES; q++) {
    if (q > 500) throw new Error('fewer than ten comets in the first 500 systems');
    const systeme = JSON.parse(coeur.tirer_systeme(q, 0, 0.8, 'K', version, '{}'));
    for (const a of systeme.astres) if (a.genre === 'comete' && tirees.length < TIRAGES) tirees.push({ q, aspect: a.aspect });
  }
  const liste = tirees.map((t) => ({
    nom: `Comet of system ${t.q}`,
    entree: { type: 'comete', aspect: t.aspect },
  }));
  const premiere = tirees[0];
  liste.push({ nom: `Comet of system ${premiere.q}, \`vue: "face"\``, entree: { type: 'comete', aspect: { ...premiere.aspect, vue: 'face' } } });
  liste.push({ nom: `Comet of system ${premiere.q}, \`vue: "profil"\``, entree: { type: 'comete', aspect: { ...premiere.aspect, vue: 'profil' } } });
  return liste;
}

/** The poses of the core `poses_cometes` example, one per entry (`cote`, `angle` in degrees, `vue`). */
function poses(liste) {
  const sortie = execFileSync('cargo', ['run', '--release', '--quiet', '--example', 'poses_cometes'], {
    cwd: join(RACINE, 'rust/modules/coeur'),
    input: `${liste.map((c) => JSON.stringify(c.entree)).join('\n')}\n`,
    encoding: 'utf8',
    maxBuffer: 1 << 20,
  });
  const lignes = sortie.trim().split('\n');
  if (lignes.length !== liste.length) throw new Error(`poses_cometes gave ${lignes.length} lines for ${liste.length} comets`);
  return lignes.map((l) => {
    const [cote, angle, vue] = l.trim().split(/\s+/).map(Number);
    return { cote, angle, vue };
  });
}

function memes(a, b) {
  return a.length === b.length && Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
}

async function dessiner(sortie) {
  const coeur = await chargerModule('coeur');
  const version = coeur.version_rendu();
  const liste = comètes(coeur);
  const lesPoses = sortie === 'apres' ? poses(liste) : liste.map(() => null);
  // Draw everything first: nothing is written when two drawings of one comet differ.
  const faits = [];
  for (const [i, c] of liste.entries()) {
    const n = String(i + 1).padStart(2, '0');
    const entree = JSON.stringify(c.entree);
    const temps = [];
    let photo;
    for (let k = 0; k < RENDUS; k++) {
      const t0 = performance.now();
      const p = coeur.dessiner_scene(entree, PHOTO.largeur, PHOTO.hauteur, version, undefined, undefined);
      temps.push(performance.now() - t0);
      if (photo && !memes(photo, p)) throw new Error(`${n}: two drawings of the photograph differ`);
      photo = p;
    }
    const illustration = coeur.dessiner_astre(entree, ILLUSTRATION, version, undefined, undefined);
    if (!memes(illustration, coeur.dessiner_astre(entree, ILLUSTRATION, version, undefined, undefined))) throw new Error(`${n}: two drawings of the illustration differ`);
    const ms = Math.round(mediane(temps) * 10) / 10;
    const pose = lesPoses[i] ? { cote: lesPoses[i].cote, angle: Math.round(lesPoses[i].angle * 10) / 10, vue: Math.round(lesPoses[i].vue * 1000) / 1000 } : null;
    faits.push({ n, nom: c.nom, pose, ms, photo, illustration });
    console.log(`${n}\t${c.nom}\t${pose ? `side ${pose.cote}, angle ${pose.angle}, view ${pose.vue}` : 'no pose'}\tphoto ${ms} ms`);
  }
  mkdirSync(DOSSIER, { recursive: true });
  for (const f of faits) {
    writeFileSync(join(DOSSIER, `${sortie}-${f.n}-illustration.webp`), encoderWebp(f.illustration, ILLUSTRATION, ILLUSTRATION));
    writeFileSync(join(DOSSIER, `${sortie}-${f.n}-photo.webp`), encoderWebp(f.photo, PHOTO.largeur, PHOTO.hauteur));
  }
  const machine = `${cpus()[0]?.model ?? '?'} × ${cpus().length}, ${Math.round(totalmem() / 2 ** 30)} GiB, Node ${process.version}`;
  const mesures = {
    sortie, commit: commit(), version_rendu: version, machine, mediane_ms: mediane(faits.map((f) => f.ms)),
    cometes: faits.map(({ n, nom, pose, ms }) => ({ n, nom, pose, ms })),
  };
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
  l.push('# Pose of the comets — before / after sheet', '');
  l.push('Reference mockup of `kanevas-comete-pose` (AD-comete-pose-3). Twelve fixed comets: the first ten that `tirer_systeme(q, 0, 0.8, "K", version_generateur_courante(), "{}")` draws for q = 0, 1, 2, …, then the first once more with `vue: "face"` and with `vue: "profil"`. Each is an illustration (512 px) and a photograph (1024 × 768, the photographs\' light). *Before* is the engine of `main` at the base of the slice (the comet follows its `sens`, no pose: « — »), *after* the engine of the slice (side, angle and view drawn from the seed). The judgement of the look is the product owner\'s, on this sheet.', '');
  l.push('Regenerate: build the core of each tree (`npm run build:wasm`), then `WASM_DIR=<base tree>/rust/pkg node --import tsx scripts/planche-cometes.mjs --sortie avant`, `node --import tsx scripts/planche-cometes.mjs --sortie apres`, and `--sortie page` for this page. The pictures and the poses come out the same at each run; the times do not.', '');
  l.push('## Measure', '');
  l.push('| | before | after |', '|---|---|---|');
  l.push(`| Commit | \`${avant.commit}\` | \`${apres.commit}\` |`);
  l.push(`| Render version | ${avant.version_rendu} | ${apres.version_rendu} |`);
  l.push(`| Median of the twelve photographs (ms) | ${fmt(avant.mediane_ms)} | ${fmt(apres.mediane_ms)} |`);
  l.push('', `Ratio after / before: **${fmt(Math.round(rapport * 1000) / 1000)}** (accepted: at most 1.15).`, '');
  l.push(`Machine (one session, both builds, release Wasm of the repository): ${apres.machine}. Each time is the median of five renders of the photograph by \`dessiner_scene\`. The pose after is the output of \`cargo run --release --example poses_cometes\` on the entries of the twelve comets (side −1 or +1, angle in degrees, view in [0, 0.9]; \`vue: "face"\` gives 1, \`vue: "profil"\` gives 0).`, '');
  l.push('## Comets', '');
  for (const [i, a] of avant.cometes.entries()) {
    const p = apres.cometes[i];
    const pose = p.pose ? `side ${p.pose.cote > 0 ? '+1' : '−1'}, angle ${p.pose.angle}°, view ${p.pose.vue}` : '—';
    l.push(`### ${Number(a.n)}. ${a.nom}`, '');
    l.push('| | before | after |', '|---|---|---|');
    l.push(`| Pose | — | ${pose} |`);
    l.push(`| Photograph, median of 5 (ms) | ${a.ms} | ${p.ms} |`);
    l.push('', '| | before | after |', '|---|---|---|');
    l.push(`| Illustration | ![before](comete-pose/avant-${a.n}-illustration.webp) | ![after](comete-pose/apres-${a.n}-illustration.webp) |`);
    l.push(`| Photograph | ![before](comete-pose/avant-${a.n}-photo.webp) | ![after](comete-pose/apres-${a.n}-photo.webp) |`, '');
  }
  writeFileSync(PAGE, `${l.join('\n')}\n`);
  console.log(`page written: ${PAGE}`);
}

const sortie = option('--sortie');
if (sortie === 'page') page();
else if (sortie === 'avant' || sortie === 'apres') await dessiner(sortie);
else {
  console.error('Usage: planche-cometes.mjs --sortie <avant|apres|page>');
  process.exit(2);
}
