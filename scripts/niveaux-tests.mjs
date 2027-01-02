// Pure logic shared by `tests-attestes.mjs` (levels of the suite) and `rejouer-tests.mjs`
// (replay of named tests). Plain .mjs: `node scripts/rejouer-tests.mjs` runs without tsx.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

// Found by walking up from this file, then required by absolute path: a bare `require('typescript')` reads the
// nearest package.json, and one under edit (even broken) must not stop the choice.
function chargerTypeScript() {
  const require = createRequire(import.meta.url);
  let dir = dirname(fileURLToPath(import.meta.url));
  for (;;) {
    const candidat = join(dir, 'node_modules', 'typescript', 'lib', 'typescript.js');
    if (existsSync(candidat)) return createRequire(candidat)(candidat); // parent = typescript itself, not this repository
    const haut = dirname(dir);
    if (haut === dir) return require('typescript');
    dir = haut;
  }
}
const ts = chargerTypeScript();

const SEP = ' > ';

/** Files of the suite: every `*.test.ts`; the local level leaves out `src/e2e/` (server + browser). */
export function choisirFichiers(fichiers, { local = false } = {}) {
  return fichiers
    .map((f) => f.split('\\').join('/'))
    .filter((f) => f.endsWith('.test.ts'))
    .filter((f) => !(local && (f.startsWith('src/e2e/') || f.includes('/src/e2e/'))))
    .sort();
}

/**
 * AD-rejeu-3: one argument is one name (trimmed, never split) when several are given; a single argument is
 * split at line ends only (`resoudre` then splits a line on `|` when, whole, it names no test).
 */
export function decouperTests(arguments_) {
  const bruts = arguments_.length === 1 ? arguments_[0].split(/[\r\n]+/) : arguments_;
  return [...new Set(bruts.map((n) => n.trim()).filter(Boolean))];
}

/** The test's own name: the last segment of `describe > test`. */
export function nomPropre(nom) {
  const i = nom.lastIndexOf(SEP);
  return i >= 0 ? nom.slice(i + SEP.length) : nom;
}

const ECHAPPEES = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', 0: '\0' };

/**
 * Reads the string literal starting at `source[i]` (`'…'`, `"…"` or a `` `…` `` without `${`) and returns its
 * value, decoded as JavaScript does (AD-rejeu-2), or null when it is not such a literal. With `gabarits`,
 * a `${` of a template is kept as written instead: the inventory's doors name such a title by its source text.
 */
function lireLitteral(source, i, gabarits) {
  const q = source[i];
  if (q !== "'" && q !== '"' && q !== '`') return null;
  let v = '';
  for (let j = i + 1; j < source.length; j++) {
    const c = source[j];
    if (c === q) return v;
    if (c === '\n' && q !== '`') return null;
    if (!gabarits && q === '`' && c === '$' && source[j + 1] === '{') return null;
    if (c !== '\\') { v += c; continue; }
    const d = source[++j];
    if (d === undefined) return null;
    if (d === '\r') { if (source[j + 1] === '\n') j++; continue; }
    if (d === '\n' || d === '\u2028' || d === '\u2029') continue;
    if (d === 'x') {
      const h = source.slice(j + 1, j + 3);
      if (!/^[0-9a-fA-F]{2}$/.test(h)) return null;
      v += String.fromCharCode(parseInt(h, 16)); j += 2;
    } else if (d === 'u') {
      if (source[j + 1] === '{') {
        const f = source.indexOf('}', j);
        const h = f < 0 ? '' : source.slice(j + 2, f);
        if (!/^[0-9a-fA-F]{1,6}$/.test(h) || parseInt(h, 16) > 0x10ffff) return null;
        v += String.fromCodePoint(parseInt(h, 16)); j = f;
      } else {
        const h = source.slice(j + 1, j + 5);
        if (!/^[0-9a-fA-F]{4}$/.test(h)) return null;
        v += String.fromCharCode(parseInt(h, 16)); j += 4;
      }
    } else v += Object.hasOwn(ECHAPPEES, d) ? ECHAPPEES[d] : d;
  }
  return null;
}

/** True when `source` declares a test or suite whose literal title is worth exactly `propre` (AD-rejeu-2). */
export function declare(source, propre, { gabarits = false } = {}) {
  const re = /\b(?:it|test|describe|suite)(?:\.\w+)?\(\s*(?=['"`])/g;
  for (let m = re.exec(source); m; m = re.exec(source)) {
    if (lireLitteral(source, re.lastIndex, gabarits) === propre) return true;
  }
  return false;
}

/** Files (among `fichiers`, read through `lire`) that declare a test or suite titled with the test's own name. */
export function trouverFichiers(nom, fichiers, lire = (f) => readFileSync(f, 'utf8')) {
  // A title may itself contain ' > ': try every suffix after a separator, longest first.
  const morceaux = nom.split(SEP);
  const candidats = morceaux.map((_, i) => morceaux.slice(i).join(SEP)).reverse();
  return fichiers.filter((f) => { const src = lire(f); return candidats.some((c) => declare(src, c)); });
}

/**
 * Resolves each requested name to files (AD-rejeu-3). A single argument is cut at line ends, each line taken
 * whole first and cut on `|` only when whole it names no test of any file. Returns
 * `{ parFichier: Map<file, Set<name>>, introuvables: string[] }`.
 */
export function resoudre(arguments_, fichiers, lire = (f) => readFileSync(f, 'utf8')) {
  const parFichier = new Map();
  const introuvables = [];
  const poser = (nom) => {
    const trouves = trouverFichiers(nom, fichiers, lire);
    for (const f of trouves) {
      if (!parFichier.has(f)) parFichier.set(f, new Set());
      parFichier.get(f).add(nom);
    }
    return trouves.length > 0;
  };
  const seul = arguments_.length === 1;
  const vus = new Set();
  const traiter = (nom) => {
    if (vus.has(nom)) return;
    vus.add(nom);
    if (!poser(nom)) introuvables.push(nom);
  };
  for (const nom of decouperTests(arguments_)) {
    // « Names a test »: some file declares the whole line with its describe path (a last segment alone is not enough).
    if (!seul || !nom.includes('|') || fichiers.some((f) => cheminDeclare(nom, lire(f)))) traiter(nom);
    else for (const part of nom.split('|').map((n) => n.trim()).filter(Boolean)) traiter(part);
  }
  return { parFichier, introuvables };
}

/**
 * True when `source` can hold the qualified `nom`: some split of it at ' > ' leaves a declared title and
 * declared describe titles before it. A path naming no describe of the file names no test (used by the replay).
 * `options` are those of `declare`.
 */
export function cheminDeclare(nom, source, options) {
  const m = nom.split(SEP);
  return m.some((_, i) => declare(source, m.slice(i).join(SEP), options) && m.slice(0, i).every((s) => declare(source, s, options)));
}

// ---------------------------------------------------------------------------------------------
// Levels `ecrans:` and `fiche:` (AD-niveau-1 to 5): which screen tests a `{base}..HEAD` change plays.
// Pure functions over a list of repository paths and a `lire(path)` reader; the CLI at the bottom
// (`--liste ecrans|fiche <base>`) feeds them from git and prints the chosen files, one per line.
// ---------------------------------------------------------------------------------------------

const PAGE = /^frontend\/src\/ecrans\/([^/]+)\.tsx$/;
const TEST_ECRAN = /^src\/e2e\/[^/]+\.test\.ts$/;
const HARNAIS = /^src\/e2e\/(harnais[^/]*\.ts|fixtures\/.*)$/;

/**
 * Root files no page, server or build reads (AD-niveau-3): the chain's declaration of the suite, the commented example of the
 * environment. Exact names: `.env`, or any other dotfile, stays an unknown path. A test that names one still plays when it changes.
 */
const SANS_EFFET = new Set(['.sdlc.yaml', '.env.example']);

/**
 * AD-niveau-3: paths no page reaches that touch no screen. Matched by path, after the import graph
 * (a server module a page imports is reached, hence not here). `rust/` is here for what no `wasm:*` node links
 * (AD-touches-5): a module no page loads, the Cargo files when no page loads any; the graph decides first.
 */
export const HORS_ECRAN = [
  (f) => f.startsWith('docs/'),
  (f) => ['README.md', 'ARCHITECTURE.md', 'CLAUDE.md'].includes(f),
  (f) => f.startsWith('.agent/'),
  (f) => f.startsWith('.github/'),
  (f) => SANS_EFFET.has(f),
  (f) => f.startsWith('scripts/'),
  (f) => f.startsWith('rust/'),
  (f) => f === 'frontend/src/wasm/charger.ts', // the loader follows the ordinary graph (AD-touches-5): reached by a page it touches that page, else no screen
  (f) => f.startsWith('frontend/src/wasm/essai/'), // the proof page of the Wasm path (AD-rust-7), served by its test only
  (f) => f.endsWith('.test.ts'), // a screen test is handled before this list
  (f) => f.startsWith('src/') && !f.startsWith('src/e2e/'),
];

/** AD-niveau-1: screen name → page file, from the repository's paths. */
export function ecransDe(fichiers) {
  const ecrans = new Map();
  for (const f of fichiers) { const m = PAGE.exec(f); if (m) ecrans.set(m[1], f); }
  return ecrans;
}

/** True for a screen test file (a test under `src/e2e/`). */
export function estTestEcran(f) { return TEST_ECRAN.test(f); }

const EXTENSIONS = ['', '.ts', '.tsx', '.css', '/index.ts', '/index.tsx'];

const SOURCE_JS = /\.(mjs|js)$/;
const SOURCE = /\.(tsx?|mjs|js)$/;

function nomDe(n) { return n.text ?? n.escapedText; }

function nomsLies(nom, sortie) {
  if (nom.kind === ts.SyntaxKind.Identifier) { sortie.add(nom.text); return; }
  for (const e of nom.elements) if (e.name) nomsLies(e.name, sortie);
}

/**
 * AD-touches-1: what a source declares, read with the TypeScript parser (a comment, a string or a template
 * that looks like an import is not one).
 * - `imports`: edges `{ spec, noms }`, `noms` = the named symbols taken, or `true` for « all » (side effect,
 *   default, namespace, `import()`, `import x = require()`); type-only imports are not edges (AD-touches-3).
 * - `reexports`: `{ spec, type, star }`, `{ spec, type, paires: [[original, exported]] }` or `{ spec, type, ns }`.
 * - `exportes`: names this file declares; `doute`: a form the parser cannot enumerate (`export =`).
 * - `modules`: literal names of `chargerModule('<m>')` calls; `modulesTous`: a call whose name is not literal (AD-touches-5).
 * - `globs`: `import.meta.glob` calls, `{ motifs }` (strings) or `{ motifs: null }` when not literal (AD-touches-4).
 */
export function analyser(source, fichier = 'x.ts') {
  const genre = /\.tsx$/.test(fichier) ? ts.ScriptKind.TSX : SOURCE_JS.test(fichier) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(fichier, source, ts.ScriptTarget.Latest, false, genre);
  const out = { imports: [], reexports: [], exportes: new Set(), doute: false, globs: [], types: [], modules: [], modulesTous: false };
  const K = ts.SyntaxKind;
  const exporte = (n) => (ts.canHaveModifiers(n) ? ts.getModifiers(n) ?? [] : []).some((m) => m.kind === K.ExportKeyword);
  const defaut = (n) => (ts.canHaveModifiers(n) ? ts.getModifiers(n) ?? [] : []).some((m) => m.kind === K.DefaultKeyword);
  for (const s of sf.statements) {
    if (s.kind === K.ImportDeclaration && ts.isStringLiteralLike(s.moduleSpecifier)) {
      const spec = s.moduleSpecifier.text;
      const c = s.importClause;
      if (!c) { out.imports.push({ spec, noms: true }); continue; }
      if (c.isTypeOnly) { out.types.push(spec); continue; }
      if (c.name || (c.namedBindings && c.namedBindings.kind === K.NamespaceImport)) { out.imports.push({ spec, noms: true }); continue; }
      const elements = c.namedBindings ? c.namedBindings.elements : [];
      const valeurs = elements.filter((e) => !e.isTypeOnly);
      if (elements.length && !valeurs.length) { out.types.push(spec); continue; } // every specifier typed: erased by the build
      out.imports.push({ spec, noms: new Set(valeurs.map((e) => nomDe(e.propertyName ?? e.name))) });
    } else if (s.kind === K.ImportEqualsDeclaration) {
      const r = s.moduleReference;
      if (r.kind === K.ExternalModuleReference && ts.isStringLiteralLike(r.expression)) out.imports.push({ spec: r.expression.text, noms: true });
      if (exporte(s)) out.exportes.add(s.name.text);
    } else if (s.kind === K.ExportDeclaration) {
      const c = s.exportClause;
      if (s.moduleSpecifier && ts.isStringLiteralLike(s.moduleSpecifier)) {
        const spec = s.moduleSpecifier.text;
        const type = !!s.isTypeOnly;
        if (type) out.types.push(spec);
        if (!c) out.reexports.push({ spec, type, star: true });
        else if (c.kind === K.NamespaceExport) { out.reexports.push({ spec, type, ns: nomDe(c.name) }); out.exportes.add(nomDe(c.name)); }
        else {
          const paires = c.elements.map((e) => [nomDe(e.propertyName ?? e.name), nomDe(e.name), type || e.isTypeOnly]);
          for (const p of paires) out.exportes.add(p[1]);
          out.reexports.push({ spec, type, paires });
        }
      } else if (c && c.kind === K.NamedExports) {
        for (const e of c.elements) out.exportes.add(nomDe(e.name));
      }
    } else if (s.kind === K.ExportAssignment) {
      if (s.isExportEquals) out.doute = true; else out.exportes.add('default');
    } else if (exporte(s)) {
      if (defaut(s)) out.exportes.add('default');
      else if (s.kind === K.VariableStatement) for (const d of s.declarationList.declarations) nomsLies(d.name, out.exportes);
      else if (s.name) out.exportes.add(nomDe(s.name));
    }
  }
  const visiter = (n) => {
    if (n.kind === K.CallExpression) {
      const e = n.expression;
      if (e.kind === K.ImportKeyword) {
        const a = n.arguments[0];
        if (a && ts.isStringLiteralLike(a)) out.imports.push({ spec: a.text, noms: true });
      } else if (e.kind === K.Identifier && e.text === 'chargerModule') {
        const a = n.arguments[0];
        if (a && ts.isStringLiteralLike(a)) out.modules.push(a.text); else out.modulesTous = true;
      } else if (ts.isPropertyAccessExpression(e) && e.name.text === 'glob' && ts.isMetaProperty(e.expression)
        && e.expression.keywordToken === K.ImportKeyword) {
        const a = n.arguments[0];
        let motifs = null;
        if (a && ts.isStringLiteralLike(a)) motifs = [a.text];
        else if (a && ts.isArrayLiteralExpression(a) && a.elements.every((x) => ts.isStringLiteralLike(x))) motifs = a.elements.map((x) => x.text);
        out.globs.push({ motifs });
      }
    }
    ts.forEachChild(n, visiter);
  };
  visiter(sf);
  return out;
}

function normaliser(chemin) {
  const sortie = [];
  for (const p of chemin.split('/')) {
    if (p === '' || p === '.') continue;
    if (p === '..') { if (!sortie.length) return null; sortie.pop(); } else sortie.push(p);
  }
  return sortie.join('/');
}

/** Resolves `spec` imported from `depuis` to a file of `existants`, or null. `./x.js` may be `x.ts`/`x.tsx`. */
export function resoudreImport(spec, depuis, existants) {
  const base = normaliser(depuis.split('/').slice(0, -1).join('/') + '/' + spec.split('?')[0]);
  if (base === null) return null;
  const formes = [base];
  if (/\.m?js$/.test(base)) formes.push(base.replace(/\.m?js$/, '.ts'), base.replace(/\.m?js$/, '.tsx'));
  for (const f of formes) for (const ext of EXTENSIONS) if (existants.has(f + ext)) return f + ext;
  return null;
}

/** A glob (`*`, `**`, `?`, `{a,b}`) as an anchored regex over a normalised path. */
export function globVersRegex(motif) {
  let re = '';
  let accolades = 0;
  for (let i = 0; i < motif.length; i++) {
    const c = motif[i];
    if (c === '*') {
      if (motif[i + 1] === '*') {
        i++;
        if (motif[i + 1] === '/') { i++; re += '(?:.*/)?'; } else re += '.*';
      } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else if (c === '{') { accolades++; re += '(?:'; }
    else if (c === '}' && accolades) { accolades--; re += ')'; }
    else if (c === ',' && accolades) re += '|';
    else re += c.replace(/[.+^$()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

/** Files a glob call loads (AD-touches-4): its patterns resolved from `depuis`, `!` subtracting; not literal = the whole folder. */
export function fichiersDuGlob(motifs, depuis, fichiers) {
  const dossier = depuis.split('/').slice(0, -1).join('/');
  if (!motifs) return fichiers.filter((f) => f !== depuis && (dossier === '' || f.startsWith(dossier + '/')));
  const resolu = (m) => (m.startsWith('.') ? normaliser(dossier + '/' + m) : null);
  const garder = [];
  const retirer = [];
  for (const m of motifs) {
    const neg = m.startsWith('!');
    const r = resolu(neg ? m.slice(1) : m);
    if (r === null) return fichiersDuGlob(null, depuis, fichiers); // not resolvable from here: in doubt, the folder
    (neg ? retirer : garder).push(globVersRegex(r));
  }
  return fichiers.filter((f) => garder.some((re) => re.test(f)) && !retirer.some((re) => re.test(f)));
}

const CHARGEUR = 'frontend/src/wasm/charger.ts';
const MODULE_RUST = /^rust\/modules\/([^/]+)\//;
/** The directory `rust/modules/battlemap-core` holds the crate `battlemap_core`: the loader and the glue name it with underscores (`chargerModule` only accepts `[a-z0-9_]`). */
const nomDeModule = (dossier) => dossier.replace(/-/g, '_');
const GLUE_RUST = /^rust\/pkg\/([^/]+)\//;
const CARGO = ['rust/Cargo.toml', 'rust/Cargo.lock', 'rust/rust-toolchain.toml'];

/** AD-touches-5: the `wasm:<m>` nodes a file is linked to (its literal `chargerModule` calls, its imports of the glue); the loader names every module in one table and links to none. */
function noeudsWasm(f, a, modulesConnus) {
  if (f === CHARGEUR) return [];
  const noms = new Set(a.modules);
  if (a.modulesTous) modulesConnus.forEach((m) => noms.add(m));
  const dossier = f.split('/').slice(0, -1).join('/');
  for (const spec of [...a.imports.map((i) => i.spec), ...a.reexports.filter((r) => !r.type).map((r) => r.spec)]) {
    if (!spec.startsWith('.')) continue;
    const m = GLUE_RUST.exec(normaliser(dossier + '/' + spec) ?? '');
    if (m) noms.add(m[1]);
  }
  return [...noms].map((m) => `wasm:${m}`);
}

/** AD-niveau-2 and AD-touches-1 to 5: screen name → set of files its page reaches (itself included), read from the sources. */
export function grapheDesPages(fichiers, lire = (f) => readFileSync(f, 'utf8')) {
  return lireGraphe(fichiers, lire).graphe;
}

/**
 * The graph and the `ecartes`: files a page sees only through a link the build erases or a symbol it does not
 * import (type-only import, unused member of a barrel). They touch no screen, instead of the « unknown path » default.
 */
/** Parse, resolution and export enumeration over a reader (shared by the graph and by the barrel rule, AD-ecrans-ui-3). */
function outilsModules(fichiers, lire) {
  const existants = new Set(fichiers);
  const analyses = new Map();
  const analyse = (f) => {
    if (!analyses.has(f)) analyses.set(f, SOURCE.test(f) ? analyser(lire(f), f) : null);
    return analyses.get(f);
  };
  const cible = (spec, f) => (spec.startsWith('.') ? resoudreImport(spec, f, existants) : null);
  const exports_ = new Map();
  /** Names a module exports, following its re-exports; `doute` when a link cannot be enumerated. */
  const exportsDe = (f) => {
    if (exports_.has(f)) return exports_.get(f);
    const res = { noms: new Set(), doute: false };
    exports_.set(f, res); // a cycle sees the partial answer
    const a = analyse(f);
    if (!a) return res;
    a.exportes.forEach((n) => res.noms.add(n));
    if (a.doute) res.doute = true;
    for (const r of a.reexports) {
      if (!r.star) continue;
      const t = cible(r.spec, f);
      if (!t || !analyse(t)) { res.doute = true; continue; }
      const e = exportsDe(t);
      e.noms.forEach((n) => { if (n !== 'default') res.noms.add(n); });
      if (e.doute) res.doute = true;
    }
    return res;
  };
  return { analyse, cible, exportsDe };
}

export function lireGraphe(fichiers, lire) {
  const { analyse, cible, exportsDe } = outilsModules(fichiers, lire);
  const modulesConnus = new Set(fichiers.map((f) => MODULE_RUST.exec(f)?.[1]).filter(Boolean).map(nomDeModule));
  const graphe = new Map();
  const demandes = new Map(); // screen → (file → Set of names demanded, or true), AD-ecrans-ui-1
  for (const [nom, page] of ecransDe(fichiers)) {
    const demande = new Map(); // file → Set of names demanded, or true (all)
    const demander = (f, noms) => {
      const cur = demande.get(f);
      let delta;
      if (cur === true) return;
      if (!cur) { demande.set(f, noms === true ? true : new Set(noms)); delta = noms; }
      else if (noms === true) { demande.set(f, true); delta = true; }
      else { delta = new Set([...noms].filter((n) => !cur.has(n))); if (!delta.size) return; delta.forEach((n) => cur.add(n)); }
      const a = analyse(f);
      if (!a) return;
      if (!cur) {
        for (const i of a.imports) { const t = cible(i.spec, f); if (t) demander(t, i.noms); }
        for (const g of a.globs) for (const t of fichiersDuGlob(g.motifs, f, fichiers)) demander(t, true);
        for (const w of noeudsWasm(f, a, modulesConnus)) demander(w, true);
      }
      const tous = delta === true;
      const dispo = tous ? null : exportsDe(f);
      // A symbol no module of the chain declares: in doubt, every re-export is followed.
      const doute = !tous && [...delta].some((n) => !dispo.noms.has(n));
      for (const r of a.reexports) {
        if (r.type) continue;
        const t = cible(r.spec, f);
        if (!t) continue;
        if (r.star) {
          const et = exportsDe(t);
          if (tous || doute || dispo.doute || et.doute) { if (tous || doute || dispo.doute || [...delta].some((n) => et.noms.has(n) || et.doute)) demander(t, delta); }
          else { // AD-ecrans-ui-1: only the names this module exports are demanded of it (the others are another module's)
            const siens = [...delta].filter((n) => et.noms.has(n));
            if (siens.length) demander(t, new Set(siens));
          }
        } else if (r.ns !== undefined) {
          if (tous || doute || delta.has(r.ns)) demander(t, true);
        } else {
          const pris = r.paires.filter(([, exp, type]) => !type && (tous || doute || delta.has(exp)));
          if (pris.length) demander(t, new Set(pris.map(([orig]) => orig)));
        }
      }
    };
    demander(page, true);
    graphe.set(nom, new Set(demande.keys()));
    demandes.set(nom, demande);
  }
  // Everything the pages see with no filter: every import, type-only ones and every re-export included.
  const vusTous = new Set();
  const pile = [...ecransDe(fichiers).values()];
  while (pile.length) {
    const f = pile.pop();
    if (vusTous.has(f)) continue;
    vusTous.add(f);
    const a = analyse(f);
    if (!a) continue;
    const specs = [...a.imports.map((i) => i.spec), ...a.reexports.map((r) => r.spec), ...a.types];
    for (const spec of specs) { const t = cible(spec, f); if (t) pile.push(t); }
    for (const g of a.globs) pile.push(...fichiersDuGlob(g.motifs, f, fichiers));
  }
  const utiles = new Set();
  for (const v of graphe.values()) v.forEach((f) => utiles.add(f));
  const ecartes = new Set([...vusTous].filter((f) => !utiles.has(f)));
  return { graphe, ecartes, demandes };
}

/** AD-niveau-4: the screens a screen test names in its leading `// ecrans: a, b` line; null when it has none. */
export function ecransDeclares(source, ecransConnus, fichier = '') {
  for (const ligne of source.split(/\r?\n/)) {
    const l = ligne.trim();
    if (l === '') continue;
    if (!l.startsWith('//')) return null;
    const m = /^\/\/\s*ecrans\s*:(.*)$/.exec(l);
    if (!m) continue;
    const noms = m[1].split(',').map((n) => n.trim());
    if (noms.some((n) => n === '')) throw new Error(`${fichier}: « // ecrans: » names an empty screen.`);
    const inconnus = noms.filter((n) => !ecransConnus.has(n));
    if (inconnus.length) throw new Error(`${fichier}: unknown screen ${inconnus.map((n) => `« ${n} »`).join(', ')} in « // ecrans: ».`);
    return [...new Set(noms)];
  }
  return null;
}


const SURS_PACKAGE = new Set(['name', 'description', 'keywords', 'license', 'author', 'repository', 'homepage', 'bugs', 'private']);
const SURS_SCRIPTS = (n) => ['test', 'typecheck', 'controle-langue'].includes(n) || n.startsWith('tests:') || n.startsWith('import:');

/** AD-ecrans-ui-2: true when only whitelisted keys of `package.json` differ between the two texts; false in any doubt. */
function packageSans(base, tete) {
  let a, b;
  try { a = JSON.parse(base); b = JSON.parse(tete); } catch { return false; }
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) || Array.isArray(b)) return false;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (JSON.stringify(a[k]) === JSON.stringify(b[k])) continue;
    if (k === 'scripts') {
      const sa = a.scripts ?? {}, sb = b.scripts ?? {};
      if (typeof sa !== 'object' || typeof sb !== 'object' || Array.isArray(sa) || Array.isArray(sb)) return false;
      for (const n of new Set([...Object.keys(sa), ...Object.keys(sb)])) {
        if (sa[n] !== sb[n] && !SURS_SCRIPTS(n)) return false;
      }
    } else if (!SURS_PACKAGE.has(k)) return false;
  }
  return true;
}

const BARREL = 'frontend/src/ui/index.ts';

/** Top-level statements of a source, split into `export … from` statements (texts) and the rest (texts, in order). */
function instructions(source, fichier) {
  const sf = ts.createSourceFile(fichier, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS);
  const exports = [], reste = [];
  for (const s of sf.statements) {
    if (s.kind === ts.SyntaxKind.ExportDeclaration && s.moduleSpecifier) exports.push(s.getText(sf)); else reste.push(s.getText(sf));
  }
  return { exports, reste };
}

/**
 * AD-ecrans-ui-3: the names touched by a barrel whose only change is `export … from` statements, or null in any doubt
 * (another statement changed, a module that cannot be enumerated or read).
 */
function nomsDuBarrel(fichiers, lire, lireBase) {
  try {
    const base = lireBase(BARREL), tete = lire(BARREL);
    if (base == null || tete == null) return null;
    const b = instructions(base, BARREL), t = instructions(tete, BARREL);
    if (b.reste.length !== t.reste.length || b.reste.some((x, i) => x !== t.reste[i])) return null;
    // A reordering of the statements both versions hold is not an addition or a removal: in doubt, every screen.
    const dansB = new Set(b.exports), dansT = new Set(t.exports);
    const ordreB = b.exports.filter((x) => dansT.has(x)), ordreT = t.exports.filter((x) => dansB.has(x));
    if (ordreB.length !== ordreT.length || ordreB.some((x, i) => x !== ordreT[i])) return null;
    const compte = new Map();
    for (const x of t.exports) compte.set(x, (compte.get(x) ?? 0) + 1);
    for (const x of b.exports) compte.set(x, (compte.get(x) ?? 0) - 1);
    const outilsTete = outilsModules(fichiers, lire);
    const outilsBase = outilsModules(fichiers, (f) => { const c = lireBase(f); if (c == null) throw new Error('unreadable'); return c; });
    const noms = new Set();
    for (const [texte, n] of compte) {
      if (n === 0) continue;
      const outils = n > 0 ? outilsTete : outilsBase;
      const r = analyser(texte, BARREL).reexports[0];
      if (!r) return null;
      if (r.ns !== undefined) { noms.add(r.ns); continue; }
      if (r.paires) { r.paires.forEach((p) => noms.add(p[1])); continue; }
      const cib = outils.cible(r.spec, BARREL);
      if (!cib || !outils.analyse(cib)) return null;
      const e = outils.exportsDe(cib);
      if (e.doute) return null;
      e.noms.forEach((x) => { if (x !== 'default') noms.add(x); });
    }
    const declares = new Set([...outilsTete.exportsDe(BARREL).noms, ...outilsBase.exportsDe(BARREL).noms]);
    return { noms, declares };
  } catch {
    return null;
  }
}


const DOSSIER_UI = 'frontend/src/ui/';

/** Binding of a top-level statement, for the declaration rule: `noms` bound (exported names for an export clause), `propage` (it can depend on a local name), `type` (erased by the build); null when it binds no name. */
function liaisonDe(s) {
  const K = ts.SyntaxKind;
  const mods = ts.canHaveModifiers(s) ? ts.getModifiers(s) ?? [] : [];
  const noms = new Set();
  if (s.kind === K.ImportDeclaration) {
    const c = s.importClause;
    if (!c) return null;
    if (c.name) noms.add(c.name.text);
    if (c.namedBindings) { if (c.namedBindings.kind === K.NamespaceImport) noms.add(c.namedBindings.name.text); else c.namedBindings.elements.forEach((e) => noms.add(e.name.text)); }
    return { noms, propage: false, type: false };
  }
  if (s.kind === K.ImportEqualsDeclaration) return { noms: new Set([s.name.text]), propage: true, type: false };
  if (s.kind === K.ExportDeclaration) {
    const c = s.exportClause;
    if (s.moduleSpecifier && !c) return null;
    if (c && c.kind === K.NamespaceExport) noms.add(nomDe(c.name));
    else if (c) c.elements.forEach((e) => noms.add(nomDe(e.name)));
    return { noms, propage: !s.moduleSpecifier, type: false };
  }
  if (s.kind === K.ExportAssignment) return s.isExportEquals ? null : { noms: new Set(['default']), propage: true, type: false };
  if (mods.some((m) => m.kind === K.DeclareKeyword) && s.kind === K.ModuleDeclaration) return null;
  if (s.kind === K.VariableStatement) s.declarationList.declarations.forEach((d) => nomsLies(d.name, noms));
  else if (s.kind === K.InterfaceDeclaration || s.kind === K.TypeAliasDeclaration) return { noms: new Set([s.name.text]), propage: true, type: true };
  else if ([K.FunctionDeclaration, K.ClassDeclaration, K.EnumDeclaration].includes(s.kind) || (s.kind === K.ModuleDeclaration && ts.isIdentifier(s.name))) {
    if (s.name) noms.add(s.name.text);
    if (mods.some((m) => m.kind === K.DefaultKeyword)) noms.add('default');
  } else return null;
  return noms.size ? { noms, propage: true, type: false } : null;
}

function identifiants(n, sortie) {
  if (n.kind === ts.SyntaxKind.Identifier) sortie.add(n.text);
  ts.forEachChild(n, (c) => { identifiants(c, sortie); });
  return sortie;
}

/**
 * AD-ecrans-ui-4: the exported names a touched module changes between `base` and `tete`, or null in any doubt
 * (a file that does not parse, a changed statement that binds no name, `export =`, `export *`).
 */
function nomsDeclares(base, tete, fichier) {
  try {
    const genre = fichier.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const lire_ = (src) => ts.createSourceFile(fichier, src, ts.ScriptTarget.Latest, false, genre);
    const sb = lire_(base), st = lire_(tete);
    if ((sb.parseDiagnostics ?? []).length || (st.parseDiagnostics ?? []).length) return null;
    const textes = (sf) => sf.statements.map((s) => ({ s, t: s.getText(sf) }));
    const lb = textes(sb), lt = textes(st);
    const compte = new Map();
    for (const { t } of lt) compte.set(t, (compte.get(t) ?? 0) + 1);
    for (const { t } of lb) compte.set(t, (compte.get(t) ?? 0) - 1);
    const changes = new Set();
    const types = new Map(); // name → true while every statement binding it is a type
    const noter = (x) => { const l = liaisonDe(x.s); if (l) for (const n of l.noms) types.set(n, (types.get(n) ?? true) && l.type); return l; };
    const restant = new Map(compte);
    for (const x of lb) {
      const l = noter(x);
      if (compte.get(x.t) < 0 && restant.get(x.t) < 0) {
        restant.set(x.t, restant.get(x.t) + 1);
        if (!l) return null;
        l.noms.forEach((n) => changes.add(n));
      }
    }
    const reste2 = new Map(compte);
    const entete = lt.map((x) => ({ ...x, l: noter(x), ids: null }));
    const nouveaux = new Set();
    for (const x of entete) {
      if (compte.get(x.t) > 0 && reste2.get(x.t) > 0) {
        reste2.set(x.t, reste2.get(x.t) - 1);
        if (!x.l) return null;
        x.l.noms.forEach((n) => changes.add(n));
        nouveaux.add(x);
      }
    }
    // Propagation: a declaration that mentions a changed name is changed too (transitively).
    for (let bouge = true; bouge;) {
      bouge = false;
      for (const x of entete) {
        if (nouveaux.has(x) || (x.l && !x.l.propage)) continue;
        x.ids ??= identifiants(x.s, new Set());
        if (![...x.ids].some((n) => changes.has(n))) continue;
        if (!x.l) return null; // a statement with no name that uses a changed name
        nouveaux.add(x);
        x.l.noms.forEach((n) => changes.add(n));
        bouge = true;
      }
    }
    const exportes = new Set([...analyser(base, fichier).exportes, ...analyser(tete, fichier).exportes]);
    if (analyser(base, fichier).doute || analyser(tete, fichier).doute) return null;
    const noms = new Set([...changes].filter((n) => exportes.has(n) && !types.get(n)));
    return { noms, declares: exportes };
  } catch {
    return null;
  }
}

const UI_CSS = 'frontend/src/ui/ui.css';

/** AD-ecrans-ui-5: a source text cut into rules `{ cle, selecteurs }` (`selecteurs` null = unbounded), throws on anything it cannot read. */
function lireRegles(texte) {
  const sans = texte.replace(/\/\*[\s\S]*?\*\//g, ' ');
  const regles = [];
  const fin = (s, i) => { // index of the `}` closing the `{` at i, strings skipped
    let prof = 0;
    for (let j = i; j < s.length; j++) {
      const c = s[j];
      if (c === '"' || c === "'") { const q = c; for (j++; j < s.length && s[j] !== q; j++) if (s[j] === '\\') j++; if (j >= s.length) throw new Error('string'); }
      else if (c === '{') prof++;
      else if (c === '}') { prof--; if (prof === 0) return j; if (prof < 0) throw new Error('brace'); }
    }
    throw new Error('unbalanced');
  };
  const corps = (b) => b.replace(/\s+/g, ' ').trim().replace(/\s*([;:{},])\s*/g, '$1').replace(/;(?=\})|;$/g, '');
  const lire = (s, prelude) => {
    let i = 0;
    for (;;) {
      while (i < s.length && /\s/.test(s[i])) i++;
      if (i >= s.length) return;
      let j = i, par = 0;
      for (; j < s.length; j++) {
        const c = s[j];
        if (c === '"' || c === "'") { const q = c; for (j++; j < s.length && s[j] !== q; j++) if (s[j] === '\\') j++; }
        else if (c === '(') par++;
        else if (c === ')') par--;
        else if (par <= 0 && (c === '{' || c === ';')) break;
        else if (c === '}') throw new Error('brace');
      }
      if (j >= s.length) throw new Error('unterminated');
      const tete = s.slice(i, j).replace(/\s+/g, ' ').trim();
      if (s[j] === ';') { regles.push({ cle: `${prelude}${tete};`, selecteurs: null }); i = j + 1; continue; }
      const f = fin(s, j);
      const interieur = s.slice(j + 1, f);
      i = f + 1;
      if (tete === '') throw new Error('empty prelude');
      if (/^@(media|supports)\b/i.test(tete)) { lire(interieur, `${prelude}${tete} | `); continue; }
      const cle = `${prelude}${tete}{${corps(interieur)}}`;
      if (tete.startsWith('@') || interieur.includes('{')) { regles.push({ cle, selecteurs: null }); continue; }
      const sels = [];
      let prof = 0, debut = 0;
      for (let k = 0; k <= tete.length; k++) {
        const c = tete[k];
        if (c === '(' || c === '[') prof++;
        else if (c === ')' || c === ']') prof--;
        else if (k === tete.length || (c === ',' && prof === 0)) { sels.push(tete.slice(debut, k).trim()); debut = k + 1; }
      }
      regles.push({ cle, selecteurs: sels });
    }
  };
  lire(sans, '');
  return regles;
}

/** The classes a selector requires (those inside `:not(`, `:has(`, `:is(`, `:where(` ignored), or null when it holds a form read in doubt. */
function classesDe(selecteur) {
  if (/[\\&]|\[\s*class\b/i.test(selecteur)) return null;
  let s = selecteur.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""').replace(/\[[^\]]*\]/g, '');
  for (;;) {
    const m = /:(?:not|has|is|where|matches)\(/i.exec(s);
    if (!m) break;
    let prof = 1, k = m.index + m[0].length;
    for (; k < s.length && prof; k++) { if (s[k] === '(') prof++; else if (s[k] === ')') prof--; }
    s = s.slice(0, m.index) + ' ' + s.slice(k);
  }
  return new Set([...s.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map((m) => m[1]));
}

const echapper = (t) => t.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
/** « Possibly used »: the class as a whole token, or one of its hyphen prefixes ending with `-` (a name built at run time). */
function peutEtreEmployee(classe, texte) {
  if (new RegExp(`(?<![\\w-])${echapper(classe)}(?![\\w-])`).test(texte)) return true;
  const parts = classe.split('-');
  for (let n = 1; n < parts.length; n++) {
    const prefixe = parts.slice(0, n).join('-') + '-';
    if (prefixe.length > 1 && new RegExp(`(?<![\\w-])${echapper(prefixe)}(?![\\w])`).test(texte)) return true;
  }
  return false;
}

/** Items of `a` and `b` outside their longest common subsequence: `{ retires, ajoutes }`. */
function differences(a, b) {
  const n = a.length, m = b.length;
  const t = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const retires = [], ajoutes = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { i++; j++; } else if (t[i + 1][j] >= t[i][j + 1]) retires.push(a[i++]); else ajoutes.push(b[j++]);
  }
  while (i < n) retires.push(a[i++]);
  while (j < m) ajoutes.push(b[j++]);
  return { retires, ajoutes };
}

/**
 * AD-ecrans-ui-5: the screens (among those reaching `ui.css`) touched by the rules that changed between the two
 * versions, or null in any doubt (every screen reaching the sheet).
 */
function ecransDuCss(base, tete, fichiers, lire, graphe) {
  try {
    const rb = lireRegles(base), rt = lireRegles(tete);
    const { retires, ajoutes } = differences(rb.map((r) => r.cle), rt.map((r) => r.cle));
    const dejaRetires = new Set(retires);
    if (ajoutes.some((c) => dejaRetires.has(c))) return null; // a move changes the cascade
    const changees = [...rb.filter((r) => retires.includes(r.cle)), ...rt.filter((r) => ajoutes.includes(r.cle))];
    const alternatives = []; // each: the classes one selector requires
    for (const r of changees) {
      if (!r.selecteurs) return null;
      for (const sel of r.selecteurs) {
        const c = classesDe(sel);
        if (!c || !c.size) return null;
        alternatives.push(c);
      }
    }
    if (!alternatives.length) return new Set();
    const frontend = fichiers.filter((f) => f.startsWith('frontend/src/') && SOURCE.test(f) && !f.endsWith('.test.ts'));
    const serveur = fichiers.filter((f) => f.startsWith('src/') && f.endsWith('.ts') && !f.endsWith('.test.ts') && !f.startsWith('src/e2e/'));
    const textes = new Map();
    const texte = (f) => { if (!textes.has(f)) textes.set(f, lire(f) ?? ''); return textes.get(f); };
    const tousFront = frontend.map(texte).join('\n');
    const tousServeur = serveur.map(texte).join('\n');
    for (const classe of new Set(alternatives.flatMap((c) => [...c]))) {
      if (!peutEtreEmployee(classe, tousFront) || peutEtreEmployee(classe, tousServeur)) return null;
    }
    const atteints = new Set();
    for (const [nom, vus] of graphe) {
      if (!vus.has(UI_CSS)) continue;
      const sources = [...vus].filter((f) => SOURCE.test(f)).map(texte).join('\n');
      if (alternatives.some((c) => [...c].every((x) => peutEtreEmployee(x, sources)))) atteints.add(nom);
    }
    return atteints;
  } catch {
    return null;
  }
}

/**
 * The screens one changed file touches, `f → { atteints, doute }`, the graph read once. `doute`: a reader of
 * AD-ecrans-ui-3 to 5 had both versions of the file and could not bound the change (AD-temoin-1).
 * `inconnu`: no rule places the path, so it touches every screen by default.
 */
function lecteurDEcrans(fichiers, lire, lireBase) {
  const ecrans = ecransDe(fichiers);
  const { graphe, ecartes, demandes } = lireGraphe(fichiers, lire);
  const touchesTous = new Set(ecrans.keys());
  const existants = new Set(fichiers);
  return (f) => {
    const atteints = new Set();
    let doute = false;
    let inconnu = false;
    const rendre = () => ({ atteints, doute, inconnu });
    const deuxVersions = () => existants.has(f) && lireBase(f) != null;
    if (HARNAIS.test(f)) { touchesTous.forEach((n) => atteints.add(n)); return rendre(); }
    if (TEST_ECRAN.test(f)) return rendre(); // selected itself, touches no screen
    if (f === 'package.json') {
      const avant = lireBase(f), apres = lire(f);
      if (avant != null && apres != null && packageSans(avant, apres)) return rendre(); // AD-ecrans-ui-2
    }
    if (f === BARREL) {
      const lus = nomsDuBarrel(fichiers, lire, lireBase);
      if (lus) {
        for (const [nom, d] of demandes) {
          const demande = d.get(f);
          if (demande === undefined) continue;
          if (demande === true || [...demande].some((n) => lus.noms.has(n) || !lus.declares.has(n))) atteints.add(nom);
        }
        return rendre();
      }
      doute = deuxVersions();
    }
    if (f === UI_CSS && [...graphe.values()].some((vus) => vus.has(f))) {
      const avant = lireBase(f), apres = lire(f);
      const lus = avant != null && apres != null ? ecransDuCss(avant, apres, fichiers, lire, graphe) : null;
      if (lus) { lus.forEach((n) => atteints.add(n)); return rendre(); }
      doute = avant != null && apres != null;
    }
    if (f !== BARREL && f.startsWith(DOSSIER_UI) && /\.tsx?$/.test(f) && !f.endsWith('.test.ts')) {
      const reçus = [...demandes.values()].filter((d) => d.has(f));
      const avant = reçus.length ? lireBase(f) : null, apres = avant != null ? lire(f) : null;
      const lus = apres != null ? nomsDeclares(avant, apres, f) : null;
      if (lus) {
        for (const [nom, d] of demandes) {
          const demande = d.get(f);
          if (demande === undefined) continue;
          if (demande === true || [...demande].some((n) => lus.noms.has(n) || !lus.declares.has(n))) atteints.add(nom);
        }
        return rendre();
      }
      doute = apres != null;
    }
    const noeud = MODULE_RUST.exec(f);
    const atteint = (vus) => (noeud ? vus.has(`wasm:${nomDeModule(noeud[1])}`) : CARGO.includes(f) ? [...vus].some((v) => v.startsWith('wasm:')) : vus.has(f));
    const lies = [...graphe].filter(([, vus]) => atteint(vus)).map(([n]) => n);
    if (lies.length) { lies.forEach((n) => atteints.add(n)); return rendre(); }
    const m = PAGE.exec(f);
    if (m) { atteints.add(m[1]); return rendre(); } // a deleted page
    if (ecartes.has(f)) return rendre(); // seen by a page only through an erased type link or a symbol it does not import
    if (HORS_ECRAN.some((regle) => regle(f))) return rendre();
    inconnu = true;
    touchesTous.forEach((n) => atteints.add(n)); // unknown path: when in doubt, we play
    return rendre();
  };
}

/** The screens touched by the changed files `touches` (AD-niveau-2 and 3): a Set of screen names. */
export function ecransTouches(touches, fichiers, lire, lireBase = () => null) {
  const lecteur = lecteurDEcrans(fichiers, lire, lireBase);
  return new Set(touches.flatMap((f) => [...lecteur(f).atteints]));
}

/** AD-niveau-4 and 5: the screen test files to play for `touches`, sorted. */
export function choisirTestsEcran(touches, fichiers, lire = (f) => readFileSync(f, 'utf8'), lireBase = () => null) {
  const connus = ecransDe(fichiers);
  const atteints = ecransTouches(touches, fichiers, lire, lireBase);
  const modifies = new Set(touches);
  const nommables = touches.filter((f) => SANS_EFFET.has(f)); // they touch no screen, but a screen test may read them
  return fichiers
    .map((f) => f.split('\\').join('/'))
    .filter((f) => TEST_ECRAN.test(f))
    .filter((f) => {
      const source = lire(f);
      const declares = ecransDeclares(source, connus, f); // an unknown name is an error, chosen or not
      if (declares === null) throw new Error(`${f}: a screen test with no « // ecrans: » line (AD-touches-6); run scripts/proposer-ecrans.mjs and keep its line.`);
      if (modifies.has(f)) return true;
      if (nommables.some((n) => source.includes(n))) return true;
      if (!atteints.size) return false;
      return declares.some((n) => atteints.has(n));
    })
    .sort();
}

/** Files of a level: `ecrans` = the chosen screen tests; `fiche` = the suite minus the screen tests not chosen. */
export function choisirNiveau(niveau, touches, fichiers, lire, lireBase = () => null) {
  const ecrans = choisirTestsEcran(touches, fichiers, lire, lireBase);
  if (niveau === 'ecrans') return ecrans;
  const gardes = new Set(ecrans);
  return choisirFichiers(fichiers.filter((f) => f.startsWith('src/') || f.startsWith('frontend/src/')))
    .filter((f) => !TEST_ECRAN.test(f) || gardes.has(f));
}

// ---------------------------------------------------------------------------------------------
// Level `socle` (AD-socle-1 to 6): every test file a `{base}..HEAD` change can reach, screen tests included.
// ---------------------------------------------------------------------------------------------

const DOCUMENTATION = [
  (f) => f.startsWith('docs/'),
  (f) => ['README.md', 'ARCHITECTURE.md', 'CLAUDE.md'].includes(f),
  (f) => f.startsWith('.agent/'),
  (f) => f.startsWith('.github/'),
];
const estDoc = (f) => DOCUMENTATION.some((r) => r(f));
/** AD-doc-lue-1: the bare name of a documentation folder, no read when it is only an element of a list (a folder to copy). */
const DOSSIER_DOC = /^(docs|\.agent|\.github)\/?$/;
const TITRES = new Set(['it', 'test', 'describe', 'suite']);

/** True for a call that declares a test or a suite (`test(…)`, `describe.skip(…)`, `t.test(…, fn)`): its first argument is a title. */
function declareUnTest(appel) {
  const e = appel.expression;
  if (ts.isIdentifier(e)) return TITRES.has(e.text);
  if (!ts.isPropertyAccessExpression(e)) return false;
  if (ts.isIdentifier(e.expression) && TITRES.has(e.expression.text)) return true;
  // `/x/.test(text)` is no declaration: a subtest is given its function.
  return TITRES.has(e.name.text) && appel.arguments.some((a) => ts.isArrowFunction(a) || ts.isFunctionExpression(a));
}
const estTest = (f) => (f.startsWith('src/') || f.startsWith('frontend/src/')) && f.endsWith('.test.ts');
/** AD-socle-5: what prepares every test (the package lock, the compiler settings, the Node version). */
const PREPARE = (f) => f === 'package-lock.json' || /(^|\/)tsconfig[^/]*\.json$/.test(f) || /(^|\/)(\.nvmrc|\.node-version)$/.test(f);
/** The build configuration read by `npm run build` (AD-socle-4), beside `src/`, `frontend/` and `rust/`. */
const CONFIG_BUILD = /^(package(-lock)?\.json|tsconfig[^/]*\.json|vite\.config\.[^/]+|\.nvmrc|\.node-version|Dockerfile)$/;

const LECTURES = new Set(['readFileSync', 'readFile', 'readdirSync', 'readdir', 'statSync', 'lstatSync', 'existsSync', 'accessSync',
  'createReadStream', 'opendirSync', 'copyFileSync', 'cpSync', 'readlinkSync', 'realpathSync']);
const LANCEURS = new Set(['spawn', 'spawnSync', 'execFile', 'execFileSync', 'fork']);
const SHELLS = new Set(['exec', 'execSync']);
const BASES = new Set(['join', 'resolve', 'dirname', 'normalize', 'fileURLToPath', 'pathToFileURL']);

/**
 * What a source names or calls beyond its imports (AD-socle-4), from the parser: `litteraux` (every string literal and the
 * words of a command), `douteux` (a read, run or served call whose path argument is not literal), `construit` (a reference to the build),
 * `cites` (AD-doc-lue-1: the literals less the titles of tests and the documentation folders only listed).
 */
function lectures(source, fichier) {
  const genre = /\.tsx$/.test(fichier) ? ts.ScriptKind.TSX : SOURCE_JS.test(fichier) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(fichier, source, ts.ScriptTarget.Latest, false, genre);
  const K = ts.SyntaxKind;
  const litteraux = new Set();
  const cites = new Set();
  const nonCites = new Set(); // nodes: titles and listed folders, marked from their parent, which is visited first
  const consts = new Map();
  let douteux = false;
  let construit = false;
  const lit = (t, noeud) => {
    const ensembles = nonCites.has(noeud) ? [litteraux] : [litteraux, cites];
    const mots = /\s/.test(t) ? t.split(/\s+/).map((m) => m.replace(/^['"]|['"]$/g, '')) : [];
    for (const m of [t, ...mots]) ensembles.forEach((e) => e.add(m));
    if (/(^|[\/\s])dist(\/|$|\s)/.test(t) || /\bnpm run build\b/.test(t)) construit = true;
  };
  const initialiseurs = (n) => {
    if (n.kind === K.VariableDeclaration && n.initializer && ts.isIdentifier(n.name)) consts.set(n.name.text, n.initializer);
    ts.forEachChild(n, initialiseurs);
  };
  initialiseurs(sf);
  // AD-sous-systeme-1: `exec` / `execSync` launch only when called bare or as a property of a namespace bound to node:child_process.
  const espaces = new Set();
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteralLike(st.moduleSpecifier) || !/^(node:)?child_process$/.test(st.moduleSpecifier.text)) continue;
    const c = st.importClause;
    if (c?.name) espaces.add(c.name.text);
    if (c?.namedBindings && ts.isNamespaceImport(c.namedBindings)) espaces.add(c.namedBindings.name.text);
  }
  const shell = (e) => (ts.isIdentifier(e) ? SHELLS.has(e.text)
    : ts.isPropertyAccessExpression(e) && SHELLS.has(e.name.text) && ts.isIdentifier(e.expression) && espaces.has(e.expression.text));
  const nomAppel = (e) => (ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) ? e.name.text : null);
  const litteral = (e, prof = 0) => {
    if (!e || prof > 6) return false;
    if (ts.isStringLiteralLike(e)) return true;
    if (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e)) return litteral(e.expression, prof + 1);
    if (ts.isTemplateExpression(e)) return e.templateSpans.every((s) => litteral(s.expression, prof + 1));
    if (ts.isIdentifier(e)) return ['__dirname', '__filename'].includes(e.text) || (consts.has(e.text) && litteral(consts.get(e.text), prof + 1));
    if (ts.isPropertyAccessExpression(e)) {
      if (ts.isMetaProperty(e.expression)) return true; // import.meta.dirname / filename / url
      if (ts.isIdentifier(e.expression) && e.expression.text === 'process' && ['execPath', 'argv0'].includes(e.name.text)) return true;
      return false;
    }
    if (ts.isBinaryExpression(e) && e.operatorToken.kind === K.PlusToken) return litteral(e.left, prof + 1) && litteral(e.right, prof + 1);
    if (ts.isNewExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'URL') return (e.arguments ?? []).every((a) => litteral(a, prof + 1));
    if (ts.isCallExpression(e)) {
      const n = nomAppel(e.expression);
      if (n === 'cwd') return true;
      return BASES.has(n) && e.arguments.every((a) => litteral(a, prof + 1));
    }
    return false;
  };
  // AD-sous-systeme-1: the literals that build a path received by a read, a listing, a launch or an import(), directly, through
  // the path builders or through a constant; an application source keeps only these as edges.
  const litterauxLus = new Set();
  const recevoir = (e, vus = new Set()) => {
    if (!e) return;
    if (ts.isStringLiteralLike(e)) { litterauxLus.add(e.text); if (/\s/.test(e.text)) for (const m of e.text.split(/\s+/)) litterauxLus.add(m.replace(/^['"]|['"]$/g, '')); return; }
    if (ts.isIdentifier(e)) {
      if (consts.has(e.text) && !vus.has(e.text)) { vus.add(e.text); recevoir(consts.get(e.text), vus); }
      return;
    }
    if (ts.isTemplateExpression(e)) litterauxLus.add(e.head.text);
    ts.forEachChild(e, (c) => recevoir(c, vus));
    if (ts.isTemplateExpression(e)) for (const sp of e.templateSpans) litterauxLus.add(sp.literal.text);
  };
  const commande = (e) => ts.isStringLiteralLike(e) || (e && ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'process');
  const visiter = (n) => {
    if (ts.isStringLiteralLike(n)) {
      const p = n.parent;
      const specifieur = p && ((ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) && p.moduleSpecifier === n || ts.isExternalModuleReference(p)
        || (ts.isCallExpression(p) && p.expression.kind === K.ImportKeyword));
      if (!specifieur) lit(n.text, n);
    } else if (ts.isTemplateExpression(n)) {
      lit(n.head.text, n);
      for (const s of n.templateSpans) lit(s.literal.text, n);
    } else if (ts.isIdentifier(n) && n.text === 'FRONTEND_DIR') construit = true;
    else if (ts.isArrayLiteralExpression(n)) {
      const e = n.elements;
      for (const x of e) if (ts.isStringLiteralLike(x) && DOSSIER_DOC.test(x.text)) nonCites.add(x);
      for (let i = 0; i + 1 < e.length; i++) if (ts.isStringLiteralLike(e[i]) && e[i].text === 'run' && ts.isStringLiteralLike(e[i + 1]) && e[i + 1].text.startsWith('build')) construit = true;
    } else if (ts.isCallExpression(n)) {
      const nom = nomAppel(n.expression);
      const a = n.arguments[0];
      if (a && declareUnTest(n)) {
        const titre = (x) => {
          if (ts.isStringLiteralLike(x) || ts.isTemplateExpression(x)) nonCites.add(x);
          else if (ts.isBinaryExpression(x)) { titre(x.left); titre(x.right); }
          else if (ts.isParenthesizedExpression(x)) titre(x.expression);
        };
        titre(a);
      }
      if (LECTURES.has(nom) || LANCEURS.has(nom) || shell(n.expression) || n.expression.kind === K.ImportKeyword) n.arguments.forEach((x) => recevoir(x));
      if (LECTURES.has(nom) && !litteral(a)) douteux = true;
      else if (LANCEURS.has(nom) && !commande(a) && !litteral(a)) douteux = true;
      else if (shell(n.expression) && !litteral(a)) douteux = true;
    }
    ts.forEachChild(n, visiter);
  };
  visiter(sf);
  return { litteraux, litterauxLus, cites, douteux, construit };
}

/** The tracked files a literal names: a file, or a folder (every file under it), from the root then from the folder of `depuis`. */
function fichiersNommes(litteral, depuis, fichiers, dossiers) {
  const t = litteral.trim();
  if (t === '' || t.length > 240 || /[\n\r*]/.test(t) || t === '.' || t === '..' || t === '/') return null;
  const dossier = depuis.split('/').slice(0, -1).join('/');
  const trouves = new Set();
  let est_dossier = false;
  for (const c of [normaliser(t), normaliser(dossier + '/' + t)]) {
    if (!c) continue;
    if (fichiers.has(c)) trouves.add(c);
    const sous = dossiers.get(c);
    if (sous) { est_dossier = true; sous.forEach((f) => trouves.add(f)); }
  }
  return { trouves, dossier: est_dossier };
}

/** Folder → the files of `fichiers` under it. */
function dossiersDe(fichiers) {
  const dossiers = new Map();
  for (const f of fichiers) {
    const parts = f.split('/');
    for (let i = 1; i < parts.length; i++) {
      const d = parts.slice(0, i).join('/');
      if (!dossiers.has(d)) dossiers.set(d, new Set());
      dossiers.get(d).add(f);
    }
  }
  return dossiers;
}

/**
 * AD-doc-lue-1: the documentation paths each screen test reads, `Map<test, Set<path>>`: named (or held by a named folder) by
 * a literal of the test or of its `src/e2e/` helpers, or by a literal that builds a read path in a source or script it
 * reaches. The build it serves is not followed. `supprimes` are resolved too and never opened (AD-doc-lue-2).
 */
function docsLuesParLesEcrans(fichiers, lire, supprimes) {
  const existants = new Set(fichiers);
  const nommables = new Set([...fichiers, ...supprimes]);
  const dossiers = dossiersDe(nommables);
  const { analyse, cible } = outilsModules(fichiers, lire);
  const aretes = new Map();
  const aretesDe = (f) => {
    if (aretes.has(f)) return aretes.get(f);
    const r = { vers: new Set(), lus: new Set() };
    aretes.set(f, r);
    if (!existants.has(f) || !SOURCE.test(f)) return r;
    const a = analyse(f);
    for (const i of a.imports) { const t = cible(i.spec, f); if (t) r.vers.add(t); }
    for (const x of a.reexports) { if (x.type) continue; const t = cible(x.spec, f); if (t) r.vers.add(t); }
    for (const g of a.globs) for (const t of fichiersDuGlob(g.motifs, f, fichiers)) r.vers.add(t);
    const l = lectures(lire(f), f);
    for (const texte of f.startsWith('src/e2e/') ? l.cites : l.litterauxLus) {
      const n = fichiersNommes(texte, f, nommables, dossiers);
      if (!n) continue;
      for (const x of n.trouves) {
        if (estDoc(x)) r.lus.add(x);
        else if (!n.dossier && !x.endsWith('.test.ts')) r.vers.add(x); // a script (or source) named as a file is run or read
      }
    }
    return r;
  };
  const lues = (test) => {
    const vus = new Set([test]);
    const docs = new Set();
    for (const f of vus) { // a Set grows while it is walked
      const a = aretesDe(f);
      a.lus.forEach((d) => docs.add(d));
      a.vers.forEach((v) => vus.add(v));
    }
    return docs;
  };
  return new Map(fichiers.filter((f) => TEST_ECRAN.test(f)).map((t) => [t, lues(t)]));
}

/**
 * AD-socle-4: what each test file of `src/` and `frontend/src/` reaches, `Map<test, { vus, douteux, construit }>`: the files
 * (another test file among them), whether it is in doubt, whether it serves the build. Read by `choisirSocle` and by the guard of
 * the tests played for every change (AD-sous-systeme-6). A literal also names the deleted documentation paths `supprimes`,
 * never opened (AD-doc-lue-2).
 */
export function porteesSocle(fichiers, lire, supprimes = []) {
  const tous = choisirFichiers(fichiers.filter((f) => f.startsWith('src/') || f.startsWith('frontend/src/')));
  const existants = new Set(fichiers);
  const nommables = new Set([...fichiers, ...supprimes]);
  const dossiers = dossiersDe(nommables);
  const construits = fichiers.filter((f) => !f.endsWith('.test.ts') && (f.startsWith('src/') || f.startsWith('frontend/') || f.startsWith('rust/') || CONFIG_BUILD.test(f)));
  const { analyse, cible } = outilsModules(fichiers, lire);
  const modulesConnus = new Set(fichiers.map((f) => MODULE_RUST.exec(f)?.[1]).filter(Boolean).map(nomDeModule));
  const aretes = new Map();
  const aretesDe = (f) => {
    if (aretes.has(f)) return aretes.get(f);
    const r = { vers: new Set(), lus: new Set(), douteux: false, construit: false };
    aretes.set(f, r);
    if (!existants.has(f)) return r; // a deleted page
    if (/\.css$/.test(f)) {
      for (const m of lire(f).matchAll(/@import\s+(?:url\(\s*)?['"]([^'"]+)['"]/g)) { const t = resoudreImport(m[1], f, existants) ?? resoudreImport('./' + m[1], f, existants); if (t) r.vers.add(t); }
      return r;
    }
    if (!SOURCE.test(f)) return r;
    const a = analyse(f);
    for (const i of a.imports) { const t = cible(i.spec, f); if (t) r.vers.add(t); }
    for (const x of a.reexports) { if (x.type) continue; const t = cible(x.spec, f); if (t) r.vers.add(t); }
    for (const g of a.globs) for (const t of fichiersDuGlob(g.motifs, f, fichiers)) r.vers.add(t);
    for (const w of noeudsWasm(f, a, modulesConnus)) r.vers.add(w);
    const l = lectures(lire(f), f);
    let explique = false;
    // The application's own sources: a literal is an edge only when it builds a path that a read, a launch or an import() receives.
    const applicatif = (f.startsWith('src/') || f.startsWith('frontend/src/')) && !f.endsWith('.test.ts') && !f.startsWith('src/e2e/') && !f.startsWith('src/scripts-tests/');
    for (const t of applicatif ? l.litterauxLus : l.litteraux) {
      const n = fichiersNommes(t, f, nommables, dossiers);
      if (!n) continue;
      if (n.dossier) explique = true;
      n.trouves.forEach((x) => { if (x !== f) r.lus.add(x); });
    }
    // The application's own sources read volumes at run time (data dirs, uploads): that is not a read of the repository, and
    // counting it would put every test in doubt. The doubt is that of what a test, its harness and the scripts read.
    r.douteux = l.douteux && !explique && !applicatif;
    r.construit = l.construit && !applicatif; // the test or its harness serves the build; the application merely knows where it is
    return r;
  };
  const atteinte = (test) => {
    const vus = new Set([test]);
    const pile = [test];
    let douteux = false, construit = false;
    while (pile.length) {
      const f = pile.pop();
      const a = f.startsWith('wasm:') ? { vers: [], lus: [], douteux: false, construit: false } : aretesDe(f);
      douteux ||= a.douteux;
      if (a.construit && !construit) { construit = true; for (const c of construits) if (!vus.has(c)) { vus.add(c); pile.push(c); } }
      for (const v of a.vers) if (!vus.has(v)) { vus.add(v); pile.push(v); }
      // A test file read as data is a leaf: what it reads itself is its own business.
      for (const v of a.lus) if (!vus.has(v)) { vus.add(v); if (!v.endsWith('.test.ts')) pile.push(v); }
    }
    return { vus, douteux, construit };
  };
  const portees = new Map(tous.map((t) => [t, atteinte(t)]));
  return portees;
}

// ---------------------------------------------------------------------------------------------
// A common file in the socle (AD-temoin-1 and 2): the tests it is the subject of and one witness per screen.
// ---------------------------------------------------------------------------------------------

const CADRE = /^frontend\/src\/(Cadre\.tsx$|cadre\.css$|cadre\/)/;
const PEUT_ETRE_COMMUN = (f) => (CADRE.test(f) || f.startsWith(DOSSIER_UI)) && !f.endsWith('.test.ts');
const PART_COMMUNE = 0.8;

/** True when a `// sujet:` name covers `f`: `cadre` any frame file, `ui/<name>` the files of `ui/` named `<name>.…`. */
function couvre(sujet, f) {
  if (sujet === 'cadre') return CADRE.test(f);
  return f.startsWith(DOSSIER_UI) && sujet === `ui/${f.slice(DOSSIER_UI.length).split('.')[0]}`;
}

/** The files the frame imports, transitively: no page reaches the frame, so the screen graph places none of them. */
function importesParLeCadre(fichiers, lire) {
  const { analyse, cible } = outilsModules(fichiers, lire);
  const vus = new Set();
  const pile = fichiers.filter((f) => CADRE.test(f) && !f.endsWith('.test.ts'));
  while (pile.length) {
    const f = pile.pop();
    if (vus.has(f)) continue;
    vus.add(f);
    const a = analyse(f);
    for (const i of a ? [...a.imports, ...a.reexports.filter((r) => !r.type)] : []) {
      const t = cible(i.spec, f);
      if (t) pile.push(t);
    }
  }
  return vus;
}

/**
 * AD-temoin-2: `{ ecrans, temoins, sujets }` from the leading comment block of a screen test; throws on an
 * invalid `// temoin:` or `// sujet:` line.
 */
export function temoinsDeclares(source, ecransConnus, fichiers, fichier = '') {
  const ecrans = ecransDeclares(source, ecransConnus, fichier) ?? [];
  const lues = new Map();
  for (const ligne of source.split(/\r?\n/)) {
    const l = ligne.trim();
    if (l === '') continue;
    if (!l.startsWith('//')) break;
    const m = /^\/\/\s*(temoin|sujet)\s*:(.*)$/.exec(l);
    if (!m) continue;
    const [, cle, suite] = m;
    if (lues.has(cle)) throw new Error(`${fichier}: « // ${cle}: » is written twice.`);
    const noms = suite.split(',').map((n) => n.trim());
    if (noms.some((n) => n === '')) throw new Error(`${fichier}: « // ${cle}: » holds an empty name.`);
    lues.set(cle, [...new Set(noms)]);
  }
  const temoins = lues.get('temoin') ?? [];
  const sujets = lues.get('sujet') ?? [];
  for (const n of temoins) {
    if (!ecrans.includes(n)) throw new Error(`${fichier}: « // temoin: » names « ${n} », which is not in « // ecrans: ».`);
  }
  for (const s of sujets) {
    if (!fichiers.some((f) => couvre(s, f))) throw new Error(`${fichier}: « // sujet: » « ${s} » matches no tracked file (« cadre » or « ui/<name> »).`);
  }
  return { ecrans, temoins, sujets };
}

/**
 * AD-temoin-1: the screen tests of the socle, chosen touched file by touched file. A common file takes, among
 * those the screen levels choose for it, its subject tests and the witnesses of the screens it touches.
 */
function choisirTestsEcranSocle(touches, fichiers, lire, lireBase) {
  const choisis = choisirTestsEcran(touches, fichiers, lire, lireBase);
  const connus = ecransDe(fichiers);
  // Read for every screen test: an invalid line is an error whatever the change.
  const entetes = new Map(fichiers.filter((f) => TEST_ECRAN.test(f)).map((f) => [f, temoinsDeclares(lire(f), connus, fichiers, f)]));
  const temoignes = new Set([...entetes.values()].flatMap((e) => e.temoins));
  const ouvre = (entete, atteints) => entete.ecrans.filter((n) => atteints.has(n));
  const lecteur = lecteurDEcrans(fichiers, lire, lireBase);
  const duCadre = importesParLeCadre(fichiers, lire);
  const communs = [];
  const pleins = new Set();
  for (const f of touches) {
    const { atteints, doute, inconnu } = lecteur(f);
    // A frame file is placed by its path, a file the frame imports by that import; elsewhere, a path no rule places is not common.
    const place = !inconnu || CADRE.test(f) || duCadre.has(f);
    const part = () => [...entetes.values()].filter((e) => ouvre(e, atteints).length).length;
    if (PEUT_ETRE_COMMUN(f) && !doute && place && part() >= PART_COMMUNE * entetes.size) communs.push({ f, atteints });
    else atteints.forEach((n) => pleins.add(n));
  }
  const modifies = new Set(touches);
  const nommables = touches.filter((f) => SANS_EFFET.has(f));
  return choisis.filter((t) => {
    const entete = entetes.get(t);
    if (modifies.has(t) || ouvre(entete, pleins).length) return true;
    if (nommables.some((n) => lire(t).includes(n))) return true;
    return communs.some(({ f, atteints }) => {
      const ouverts = ouvre(entete, atteints);
      if (!ouverts.length) return false;
      return entete.sujets.some((s) => couvre(s, f)) || entete.temoins.some((n) => atteints.has(n)) || ouverts.some((n) => !temoignes.has(n));
    });
  });
}

/**
 * AD-socle-1 to 6: the test files (`src/`, `frontend/src/`) that the `touches` can reach, sorted; the screen tests are exactly
 * those `choisirTestsEcran` chooses (AD-socle-2), reduced for a common file (AD-temoin-1), plus those that read a touched
 * documentation path (AD-doc-lue-1). When in doubt, every test.
 */
export function choisirSocle(touches, fichiers, lire = (f) => readFileSync(f, 'utf8'), lireBase = () => null) {
  const ecrans = choisirTestsEcranSocle(touches, fichiers, lire, lireBase);
  const tous = choisirFichiers(fichiers.filter((f) => f.startsWith('src/') || f.startsWith('frontend/src/')));
  const horsEcran = tous.filter((f) => !TEST_ECRAN.test(f));
  const existants = new Set(fichiers);
  const choisis = new Set(ecrans);
  const toutJouer = () => horsEcran.forEach((f) => choisis.add(f));

  const { analyse, cible } = outilsModules(fichiers, lire);
  const modulesConnus = new Set(fichiers.map((f) => MODULE_RUST.exec(f)?.[1]).filter(Boolean).map(nomDeModule));
  const docs = touches.filter(estDoc);
  const supprimes = docs.filter((f) => !existants.has(f));
  if (docs.length) {
    for (const [t, lues] of docsLuesParLesEcrans(fichiers, lire, supprimes)) if (docs.some((d) => lues.has(d))) choisis.add(t);
  }
  const portees = porteesSocle(fichiers, lire, supprimes);
  const placees = new Set();
  for (const p of portees.values()) p.vus.forEach((f) => placees.add(f));
  const { graphe, ecartes } = lireGraphe(fichiers, lire);
  for (const v of graphe.values()) v.forEach((f) => placees.add(f));
  ecartes.forEach((f) => placees.add(f));
  // AD-socle-3: a file only imported as a type is erased by the build, no test reaches it, and it is no unknown path either.
  for (const f of fichiers) {
    if (!SOURCE.test(f)) continue;
    for (const spec of analyse(f).types) { const t = cible(spec, f); if (t) placees.add(t); }
  }
  const douteux = horsEcran.filter((t) => portees.get(t).douteux);

  for (const f of touches) {
    const test = f.endsWith('.test.ts');
    if (!existants.has(f)) { // AD-socle-6: the reach of a deleted file cannot be read from the head
      if (test) continue;
      if (estDoc(f)) { // AD-doc-lue-2: a deleted page chooses the tests that still name it, as a modified one does
        for (const t of horsEcran) if (portees.get(t).vus.has(f)) choisis.add(t);
        continue;
      }
      toutJouer();
      tous.filter((t) => TEST_ECRAN.test(t)).forEach((t) => choisis.add(t)); // the screens too: nothing tells what the file fed
      continue;
    }
    if (estTest(f) && !TEST_ECRAN.test(f)) choisis.add(f);
    let sans = false;
    if (PREPARE(f)) { toutJouer(); continue; }
    if (/(^|\/)package\.json$/.test(f)) {
      const avant = lireBase(f), apres = lire(f);
      if (f === 'package.json' && avant != null && apres != null && packageSans(avant, apres)) sans = true;
      else { toutJouer(); continue; }
    }
    const noeud = MODULE_RUST.exec(f);
    const atteint = (vus) => vus.has(f) || (noeud ? vus.has(`wasm:${nomDeModule(noeud[1])}`) : CARGO.includes(f) && [...vus].some((v) => v.startsWith('wasm:')));
    for (const t of horsEcran) if (atteint(portees.get(t).vus)) choisis.add(t);
    if (!estDoc(f)) douteux.forEach((t) => choisis.add(t));
    if (placees.has(f) || test || sans || estDoc(f) || SANS_EFFET.has(f) || f.startsWith('rust/')) continue;
    if (noeud || CARGO.includes(f)) continue;
    toutJouer(); // a path no rule places: when in doubt, we play
  }
  return [...choisis].sort();
}

// CLI: node scripts/niveaux-tests.mjs --liste ecrans|fiche|socle <base>
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [drapeau, niveau, base] = process.argv.slice(2);
  if (drapeau !== '--liste' || !['ecrans', 'fiche', 'socle'].includes(niveau) || !base) {
    console.error('Usage: node scripts/niveaux-tests.mjs --liste ecrans|fiche|socle <base>');
    process.exit(2);
  }
  const git = (...a) => {
    const r = spawnSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
    if (r.status !== 0) { console.error(`git ${a.join(' ')} failed: ${(r.stderr || '').trim()}`); process.exit(2); }
    return r.stdout.split('\n').filter(Boolean);
  };
  // The socle reads a rename as a deletion and an addition: the old path is a removed file (AD-socle-6).
  const touches = git('diff', '--name-only', ...(niveau === 'socle' ? ['--no-renames'] : []), base, 'HEAD');
  const fichiers = git('ls-files');
  try {
    const lireBase = (f) => {
      const r = spawnSync('git', ['show', `${base}:${f}`], { encoding: 'utf8', maxBuffer: 1 << 28 });
      return r.status === 0 ? r.stdout : null;
    };
    const lireTete = (f) => readFileSync(f, 'utf8');
    const choisis = niveau === 'socle' ? choisirSocle(touches, fichiers, lireTete, lireBase) : choisirNiveau(niveau, touches, fichiers, lireTete, lireBase);
    if (choisis.length) console.log(choisis.join('\n'));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
