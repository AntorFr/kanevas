// The frontier of the data of the session, on the page (AD-seance-3; `port.ts`). In the app the page plays with no server:
// a screen that reads the API, even once, is a screen that is empty at the table. So:
//
//   1. OUTSIDE `donnees/`, no source of the session of play names the API, the network, the frame's readers of the server,
//      nor the bridge of the app. A screen asks one of the accesses of `port.ts`; the folder `donnees/` decides who answers.
//      A gesture the accesses do not have (the report, the take-away) gets ITS OWN file under `donnees/`, never a call in a screen.
//   2. The page of the core names no game system: under `outils/table/seance/` only `modules.ts`, which lists the registries
//      of the tools, imports from a folder of one (AD-seance-1).
//
// What is judged: every source that is not a test under `outils/table/seance/` and under `outils/swn/seance/`, and the three
// screens of the session. The folder `outils/swn/seance/catalogues/` is NOT judged by rule 1: it manages two catalogues on
// a page of documents, with a connection by nature, and nothing of it is drawn in the game screen.
//
// Block comments and whole-line `//` comments are not judged (a comment may say what is forbidden); a trailing comment and a
// string are.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const SOCLE = 'frontend/src/outils/table/seance';
const SYSTEME = 'frontend/src/outils/swn/seance';
const ECRANS = ['frontend/src/ecrans/seance-jeu.tsx', 'frontend/src/ecrans/seance-affichage.tsx', 'frontend/src/ecrans/seance-accueil.tsx'];
/** The only file of the core's page that may import from a game system. */
const REGISTRE = 'frontend/src/outils/table/seance/modules.ts';

/** What a source outside `donnees/` must not contain, with what to do instead. */
const INTERDITS: { nom: string; motif: RegExp; plutot: string }[] = [
  { nom: 'the client of the API', motif: /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"][^'"]*\/api(?:\.ts)?['"]/, plutot: 'ask an access of `donnees/port.ts`' },
  { nom: 'an address of the API', motif: /\/api\//, plutot: 'an address comes from the access (`adresseMedia`, `adresseArtefact`)' },
  { nom: 'fetch', motif: /\bfetch\s*\(/, plutot: 'ask an access of `donnees/port.ts`' },
  { nom: 'XMLHttpRequest', motif: /\bXMLHttpRequest\b/, plutot: 'ask an access of `donnees/port.ts`' },
  { nom: 'sendBeacon', motif: /\bsendBeacon\b/, plutot: 'nothing is sent behind the back of the access' },
  { nom: 'EventSource', motif: /\bEventSource\b/, plutot: '`suivre` of the access' },
  { nom: 'WebSocket', motif: /\bWebSocket\b/, plutot: '`suivre` of the access' },
  { nom: 'useCharge', motif: /\buseCharge\b/, plutot: 'read through the access: the frame reads the server, which is absent in the app' },
  { nom: 'useConnexionPerdue', motif: /\buseConnexionPerdue\b/, plutot: '`etat()` and `abonnerEtat` of the access' },
  { nom: 'navigator.onLine', motif: /\bnavigator\s*\.\s*onLine\b/, plutot: '`etat()` of the access: a tablet on a network without Internet says it is online' },
  { nom: 'the bridge of the app', motif: /\bmessageHandlers\b|\bwebkit\s*\.\s*messageHandlers\b|__kanevas\b/, plutot: 'the bridge is held by `donnees/` alone (`Pont` of `contrat.ts`)' },
];

/** An import, static or dynamic, of a folder of a game system: a path with a segment `swn`. */
const IMPORT_SYSTEME = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"][^'"]*(?:^|\/)swn(?:\/[^'"]*)?['"]/;

/** The source without its block comments and its whole-line comments. */
const sansCommentaires = (source: string): string => source.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((ligne) => !/^\s*\/\//.test(ligne)).join('\n');

/** What a source outside `donnees/` names that it must not, by the name of the rule. */
const fautesDeDonnees = (source: string): string[] => INTERDITS.filter((i) => i.motif.test(sansCommentaires(source))).map((i) => i.nom);
/** Whether a source imports from a folder of a game system. */
const importeUnSysteme = (source: string): boolean => IMPORT_SYSTEME.test(sansCommentaires(source));

/** Every source that is not a test under a folder, by its path from the root of the repository. */
function sources(dossier: string): string[] {
  if (!existsSync(dossier)) return [];
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = `${dossier}/${e.name}`;
    if (e.isDirectory()) return sources(chemin);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [chemin] : [];
  });
}

const duSocle = sources(SOCLE);
const duSysteme = sources(SYSTEME);
const horsDonnees = [
  ...duSocle.filter((f) => !f.startsWith(`${SOCLE}/donnees/`)),
  ...duSysteme.filter((f) => !f.startsWith(`${SYSTEME}/catalogues/`)),
  ...ECRANS,
];

test('hors du dossier des données, aucune source de la séance ne nomme l’API, le réseau, les lecteurs du cadre ni le pont de l’app', () => {
  assert.ok(horsDonnees.length >= 6, 'the sources of the session were not found: was the test run from the root of the repository?');
  const fautes = horsDonnees.flatMap((f) => fautesDeDonnees(readFileSync(f, 'utf8')).map((nom) => {
    const regle = INTERDITS.find((i) => i.nom === nom)!;
    return `${f}: ${nom} (${regle.plutot})`;
  }));
  assert.deepEqual(fautes, []);
});

test('la page du socle ne nomme aucun système de jeu : seul le registre des modules importe d’un outil de système', () => {
  assert.ok(duSocle.includes(REGISTRE));
  assert.deepEqual(duSocle.filter((f) => f !== REGISTRE && importeUnSysteme(readFileSync(f, 'utf8'))), []);
  assert.ok(importeUnSysteme(readFileSync(REGISTRE, 'utf8')), 'the registry of the modules lists the registries of the tools');
});

test('le dossier des données porte l’accès et le contrat du pont, et l’accès n’exécute rien', () => {
  for (const nom of ['port.ts', 'contrat.ts']) assert.ok(duSocle.includes(`${SOCLE}/donnees/${nom}`), nom);
  // `port.ts` is types and two small functions: no import of it runs code, so any screen may import it.
  const imports = [...sansCommentaires(readFileSync(`${SOCLE}/donnees/port.ts`, 'utf8')).matchAll(/^import\s+(type\s+)?/gm)];
  assert.ok(imports.length > 0);
  assert.deepEqual(imports.filter((m) => m[1] === undefined).length, 0, '`port.ts` has an import that is not a type');
});

test('le moteur de la page n’a pas sa copie des règles d’autour du noyau : le statut, ses refus, les noms d’un journal', () => {
  // The server and the page play the same session: these rules are written once, in `src/outils/table/seance/autour.ts`.
  const moteur = readFileSync(`${SOCLE}/donnees/moteur.ts`, 'utf8');
  assert.doesNotMatch(moteur, /(?:function|const) (?:aPlat|statutDuJournal|refusDuStatut|refusDuLot|nomsDuJournal|nomsCites)\b/);
  assert.match(moteur, /seance\/autour/);
});

test('le détecteur échoue sur chaque interdit, et laisse passer ce qui n’en est pas un', () => {
  const fautifs: [string, string][] = [
    ["import { lire } from '../../../api';", 'the client of the API'],
    ["const m = await import('../../api.ts');", 'the client of the API'],
    ['const a = `/api/univers/${id}/outils/table/seance`;', 'an address of the API'],
    ["const r = await fetch('/ailleurs');", 'fetch'],
    ['const x = new XMLHttpRequest();', 'XMLHttpRequest'],
    ["navigator.sendBeacon('/x', '');", 'sendBeacon'],
    ["const flux = new EventSource('/x');", 'EventSource'],
    ["const s = new WebSocket('wss://exemple.invalid');", 'WebSocket'],
    ["const [u] = useCharge<Univers>('/x');", 'useCharge'],
    ["import { useCharge } from '../../../cadre-contexte';", 'useCharge'],
    ['const perdue = useConnexionPerdue();', 'useConnexionPerdue'],
    ['if (navigator.onLine) envoyer();', 'navigator.onLine'],
    ['window.webkit.messageHandlers.kanevas.postMessage(m);', 'the bridge of the app'],
    ['window.__kanevas = { recevoir };', 'the bridge of the app'],
    ["const x = 1; // then fetch('/x')", 'fetch'],
  ];
  for (const [source, nom] of fautifs) assert.ok(fautesDeDonnees(source).includes(nom), source);

  const permis = [
    "import type { AccesSeance } from './donnees/port';",
    "import { rapide } from './rapidement';",
    '// never through useCharge( nor fetch(',
    '/** The frame reads the server with `useCharge(`; a screen of the session never does. */',
    '  /* EventSource, WebSocket */',
    'const refetch = 1; const prefetchDe = (x: number) => x;',
    "const adresse = acces.adresseMedia(ref); const capitale = 'Apia';",
  ];
  for (const source of permis) assert.deepEqual(fautesDeDonnees(source), [], source);

  for (const source of ["import { SWN_SEANCE } from '../../swn/seance/registre';", "const m = await import('../../swn/seance/sol/panneau');", "import x from '../../../../../src/outils/swn/seance/sol';"]) {
    assert.ok(importeUnSysteme(source), source);
  }
  for (const source of ["import { Bouton } from '../../../ui';", "import { swnifier } from './swnifier';", "// import x from '../../swn/seance/registre';"]) {
    assert.ok(!importeUnSysteme(source), source);
  }
});
