// The page of the preparation: what it writes back of the lists the server takes whole, the form of an element drawn from its
// schema, and the page itself rendered on the server on the example session. The gestures are tried in `bout-en-bout.test.ts`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createServer } from 'vite';

import { QUOI_MANQUE } from '../../../../../../src/services/table/manques';
import { genresElementSocle } from '../../../../../../src/outils/table/seance/elements';
import { SEANCE_EXEMPLE } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { UNIVERS_EXEMPLE } from '../../../../../../src/outils/table/seance/exemples/seance-exemple';
import type { ElementPaquet } from '../../../../../../src/outils/table/seance/paquet';
import type { EssaiPreparation } from './acces-essai';
import * as F from './champs';
import * as C from './composition';
import { REMEDES, direErreur, remedeDe } from './textes';

const require = createRequire(import.meta.url);
const React = require('react') as typeof import('react');
const { createElement: h } = React;
// `Bouton` reads the connection with no server snapshot: on a server render the client value is the answer (as `ui/jeux-composants.test.ts`).
(React as { useSyncExternalStore: unknown }).useSyncExternalStore = (_s: unknown, lire: () => unknown) => lire();
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({
  configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname,
  server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
});
const { PageLue, lirePage } = (await vite.ssrLoadModule('./page.tsx')) as typeof import('./page');
const { CartesSeances } = (await vite.ssrLoadModule('./liste.tsx')) as typeof import('./liste');
const { grouper } = (await vite.ssrLoadModule('./elements.tsx')) as typeof import('./elements');
const { FournisseurPage } = (await vite.ssrLoadModule('./contexte.tsx')) as typeof import('./contexte');
const { EditeurLu } = (await vite.ssrLoadModule('./editeur.tsx')) as typeof import('./editeur');
const { preparationDuPaquet } = (await vite.ssrLoadModule('./acces-essai.ts')) as typeof import('./acces-essai');
const { ErreurAcces } = (await vite.ssrLoadModule('../donnees/port.ts')) as typeof import('../donnees/port');
const { MemoryRouter } = await import('react-router-dom');
test.after(() => vite.close());

const { paquet } = SEANCE_EXEMPLE;
const AVENTURES: EssaiPreparation['aventures'] = [
  { id: 1, cle: 'la-balise-muette', titre: 'La balise muette', sections: [{ cle: 'le-quai-9', titre: 'Le quai 9' }] },
  { id: 2, cle: 'une-dette-a-solder', titre: 'Une dette à solder', sections: [] },
];
const PREPAREE: EssaiPreparation = { aventures: AVENTURES, seance: { statut: 'preparee' } };

/** The page of the example session at a tab, read through its access as the site reads it. */
async function page(onglet: string, essai = PREPAREE, change: Partial<typeof paquet> = {}): Promise<string> {
  const { acces, entourage } = preparationDuPaquet({ ...paquet, ...change }, essai);
  const lecture = await lirePage(acces, entourage, paquet.seance.cle);
  const el = h(PageLue, { univers: UNIVERS_EXEMPLE, acces, entourage, lecture, relire: async () => lecture, poserManques: () => {} });
  return renderToStaticMarkup(h(MemoryRouter, { initialEntries: [`/x?onglet=${onglet}`] }, el));
}
const compter = (html: string, motif: RegExp): number => [...html.matchAll(motif)].length;
const lignes = (html: string): string[] => [...html.matchAll(/<span class="sp-nom">(.*?)<\/span>/g)].map((m) => m[1]!.replace(/<small>.*<\/small>/, ''));

// ───────────────────────────────────────────────────────────── the page

test('le déroulé montre les scénarios et leurs préfixes, les scènes dans l’ordre avec leur texte, et le lien pour jouer', async () => {
  const html = await page('deroule');
  assert.deepEqual(lignes(html), ['La balise muette', 'Une dette à solder', 'Le quai 9', 'Le relais Kestrel', 'Le sillage']);
  assert.match(html, /Scénario principal/);
  assert.match(html, /<code>dette\.<\/code>/);
  assert.match(html, new RegExp(`<a class="bouton principal" href="/univers/${UNIVERS_EXEMPLE}/outils/table/seance/${paquet.seance.cle}/jeu"[^>]*>.*? Ouvrir la séance</a>`));
  assert.equal(compter(html, /<summary>Lire la scène<\/summary>/g), paquet.scenes.length);
  assert.ok(html.includes('data-action="declencher-l-alarme"'), 'the prepared text is the server’s own HTML');
  for (const geste of ['Ajouter un scénario', 'Ajouter des scènes', 'Changer le préfixe de « Une dette à solder »', 'Retirer la scène « Le sillage » de la séance']) assert.ok(html.includes(geste), geste);
});

test('les participants : chacun son nom et qui le tient, la réserve à un clic ; plus rien ne s’ajoute une fois la séance ouverte', async () => {
  const html = await page('participants');
  assert.deepEqual(lignes(html), [...paquet.participants, ...paquet.reserve].map((p) => p.nom));
  assert.equal(compter(html, /est tenu par/g), paquet.participants.length);
  // Each with their picture; whoever has none keeps their initials.
  const media = paquet.fichiers.find((f) => f.cle === 'portrait-ilse-varn')!.media;
  assert.equal(compter(html, new RegExp(`<img class="avatar-image" src="${media}"`, 'g')), 1);
  assert.match(await page('participants', PREPAREE, { portraits: {} }), /<span class="avatar moyen" aria-hidden="true">IV<\/span>/);
  assert.match(html, /Ajouter quelqu’un/);
  assert.equal(compter(html, /Attendre<\/button>/g), paquet.reserve.length);
  const ouverte = await page('participants', { ...PREPAREE, seance: { statut: 'ouverte' } });
  assert.match(ouverte, /La séance a commencé/);
  assert.doesNotMatch(ouverte, /Ajouter quelqu’un|Attendre<\/button>|Retirer « /);
  assert.equal(compter(ouverte, /est tenu par/g), paquet.participants.length);
});

test('les éléments sont tous là, une fois, sous leur scène', async () => {
  const html = await page('elements');
  assert.equal(compter(html, /class="sp-element"/g), paquet.elements.length);
  assert.deepEqual([...html.matchAll(/<h3>(.*?)<\/h3>/g)].map((m) => m[1]), ['Le quai 9', 'Le relais Kestrel', 'Le sillage', 'Toute la séance']);
  assert.match(html, /Une dette à solder · <code>dette\.creancier<\/code>/);
});

test('un manque s’affiche avec son remède, sa place et le chemin pour y aller', async () => {
  const html = await page('manques');
  assert.match(html, /Manques \(1\)/);
  assert.match(html, /<li data-manque="son"><div class="sp-manque"><p class="sp-manque-quoi"><b>Son introuvable<\/b> <code>sirene-du-relais<\/code><\/p><p class="sp-manque-ou">Scène « Le relais Kestrel »<\/p><p class="sp-manque-remede">Ajoutez ce son à la bibliothèque sous cette clé, ou retirez-le de ce qui le cite\.<\/p><\/div><button[^>]*>Voir la scène<\/button>/);
  const vide = await page('manques', PREPAREE, { manques: [] });
  assert.match(vide, /Rien ne manque : la séance peut se jouer\./);
  // Cited by an element: the way opens that element, whatever list carries it, and the list of elements marks it.
  const cite = { manques: [{ quoi: 'fiche', cle: 'garrick-pell', ou: 'élément « dette.creancier »' }] };
  assert.match(await page('manques', PREPAREE, cite), /Ouvrir l’élément/);
  assert.equal(compter(await page('elements', PREPAREE, cite), /À corriger/g), 1);
});

test('chaque code de manque du serveur a son nom et son remède ; un code inconnu se dit quand même', () => {
  assert.deepEqual(Object.keys(REMEDES).sort(), [...QUOI_MANQUE].sort());
  for (const [quoi, r] of Object.entries(REMEDES)) assert.ok(r.nom.length > 3 && r.remede.endsWith('.'), quoi);
  assert.match(remedeDe('autre-chose').nom, /autre-chose/);
  assert.match(remedeDe('toString').nom, /toString/);
});

test('sur un appareil : la page dit lequel et depuis quand, et la composition n’offre plus aucun geste', async () => {
  const bail = { bail: 'b1', appareil: 'Tablette', statut: 'actif' as const, depuis_rang: 0, dernier_n: 0, pris_le: '2031-01-01T19:30:00.000Z', rendu_le: null };
  const html = await page('deroule', { ...PREPAREE, seance: { statut: 'ouverte', bail } });
  assert.match(html, /La séance se joue sur « Tablette » depuis le 1 janvier/);
  assert.doesNotMatch(html, /Ajouter|Retirer|Autres gestes sur la séance/);
  assert.match(html, /Lire la scène/);
  // Given back, the lease is history: the page writes again.
  assert.match(await page('deroule', { ...PREPAREE, seance: { bail: { ...bail, statut: 'rendu', rendu_le: '2031-01-01T23:00:00.000Z' } } }), /Ajouter un scénario/);
});

test('une adresse qui nomme un onglet inconnu rend le déroulé ; un élément inconnu le dit', async () => {
  assert.match(await page('journal'), /aria-selected="true"[^>]*>Déroulé</);
  assert.match(await page('elements&element=personne'), /« personne » n’est pas un élément de cette séance/);
});

test('la liste : une carte par séance, son image, sa série, son état et la dernière scène jouée ; la toucher la joue, « Préparer » reste à sa portée', () => {
  const seance = { ...paquet.seance, ouverte_le: null, close_le: null, bail: null };
  const html = renderToStaticMarkup(h(MemoryRouter, null, h(CartesSeances, { univers: UNIVERS_EXEMPLE, seances: [
    { ...seance, image: '/api/univers/7/fichiers/3?v=a', arret: { rang: 2, titre: 'Le relais' } },
    { ...seance, cle: 'close', serie: '', statut: 'close', close_le: '2031-01-02T00:30:00.000Z', image: null, arret: null },
    { ...seance, cle: 'neuve', statut: 'preparee', image: null, arret: null, bail: { ...SEANCE_EXEMPLE.bail, statut: 'actif', appareil: 'Tablette' } },
  ] })));
  const [une, close, neuve] = html.split('<li>').slice(1) as [string, string, string];
  assert.match(une, new RegExp(`href="/univers/${UNIVERS_EXEMPLE}/outils/table/seance/${seance.cle}/jeu"`));
  assert.match(une, new RegExp(`aria-label="Préparer : La balise muette" href="/univers/${UNIVERS_EXEMPLE}/outils/table/seance/${seance.cle}"`));
  assert.match(une, /<img src="\/api\/univers\/7\/fichiers\/3\?v=a" alt=""/);
  assert.match(une, /Les confins<.*La balise muette<.*Ouverte.*Arrêtée à : Scène 2, Le relais/s);
  assert.match(close, /Close le 2 janvier 2031|Close le 1 janvier 2031/);
  assert.doesNotMatch(close, /<img|ts-accueil-serie/);
  assert.match(neuve, /Pas encore ouverte.*Sur « Tablette »/s);
});

test('une panne se dit dans les mots de la page, un refus dans ceux du serveur, jamais le message d’un journal', () => {
  assert.equal(direErreur(new ErreurAcces('refuse', 'scene_citee', { code: 'scene_citee', raison: 'La scène a déjà servi.' })), 'La scène a déjà servi.');
  for (const e of [new ErreurAcces('invalide', 'english words'), new Error('english words'), 'english words']) assert.doesNotMatch(direErreur(e), /english/);
});

// ───────────────────────────────────────────────────────────── the form

/** The editor of one element, as it opens. */
async function editeur(element: ElementPaquet): Promise<string> {
  const { acces, entourage } = preparationDuPaquet(paquet, PREPAREE);
  const lecture = await lirePage(acces, entourage, paquet.seance.cle);
  const contexte = { univers: UNIVERS_EXEMPLE, acces, entourage, lecture, emportee: false, relire: async () => lecture, poserManques: () => {}, aller: () => {}, noterBrouillon: () => {}, sources: new Map() };
  return renderToStaticMarkup(h(FournisseurPage, { value: contexte }, h(EditeurLu, {
    depart: { porteur: { scenario: 'la-balise-muette' }, cle: element.cle, genre: element.genre }, lu: element, voisins: paquet.elements, onFermer: () => {}, onRelire: () => {},
  })));
}

test('chaque élément de la séance d’exemple s’ouvre dans un formulaire qui montre toutes ses valeurs', async () => {
  const echapper = (s: string): string => renderToStaticMarkup(h('i', null, s)).slice(3, -4);
  const LIBRES = ['etat', 'branches', 'reglages', 'sys'];
  // The genres of a tool have their own form, tried beside it; the key of a line is the page's own business, and is not shown.
  for (const e of paquet.elements.filter((x) => F.estDuSocle(x.genre))) {
    const html = await editeur(e);
    assert.doesNotMatch(html, />JSON<|>Clé</, e.cle);
    const visiter = (v: unknown, champ: string): void => {
      if (typeof v === 'string' && !LIBRES.includes(champ)) assert.ok([v, F.libelleValeur(champ, v)].some((x) => html.includes(echapper(x))), `${e.cle} : ${v}`);
      else if (typeof v === 'object' && v !== null) for (const [k, x] of Object.entries(v)) if (!LIBRES.includes(k) && (k !== 'cle' || champ === 'jet')) visiter(x, Array.isArray(v) ? champ : k);
    };
    visiter(e.donnees, '');
    assert.doesNotMatch(html, /<button type="button" class="bouton principal"[^>]*>Créer/, e.cle);
  }
});

test('tout champ et toute valeur des schémas du socle a son nom français', () => {
  const vus = new Set<string>();
  const visiter = (noeud: F.Noeud, nom: string): void => {
    const n = F.natureDe(noeud);
    vus.add(n.sorte);
    if (n.sorte === 'choix') for (const v of n.valeurs) assert.ok(F.aUneValeurDite(nom, v), `${nom}=${v}`);
    if (n.sorte === 'objet') for (const c of n.champs) { if (c.noeud.const === undefined) assert.ok(F.aUnLibelle(c.nom), c.nom); visiter(c.noeud, c.nom); }
    if (n.sorte === 'liste') visiter(n.de, nom);
    if (n.sorte === 'nul') visiter(n.de, nom);
    if (n.sorte === 'variantes') for (const v of n.variantes) { assert.ok(F.aUneValeurDite(n.selon, v.cle), `${n.selon}=${v.cle}`); visiter(v.noeud, nom); }
  };
  for (const g of genresElementSocle) visiter(F.noeudDuGenre(g.genre, {}), g.genre);
  // Every kind of field is met: the walk above is not looking beside the schemas.
  for (const sorte of ['texte', 'nombre', 'case', 'choix', 'constante', 'objet', 'liste', 'variantes', 'nul']) assert.ok(vus.has(sorte), sorte);
});

test('un élément neuf part de ce que son genre exige ; vide, il se dit à remplir, champ par champ', () => {
  for (const { genre } of F.GENRES_PROPOSES) {
    const depart = F.valeurInitiale(F.noeudDuGenre(genre, {})) as F.Donnees;
    assert.ok(F.fautesDe(genre, depart).size > 0, genre);
    assert.ok(![...F.fautesDe(genre, depart).values()].includes('valeur refusée'), genre);
  }
  assert.deepEqual([...F.fautesDe('issue', { titre: '', texte: 'Par la coursive.', vers_scene: 'relais' })], [['titre', 'à remplir']]);
  const compteur = (e: object) => [...F.fautesDe('action', { libelle: 'Monter', effets: [{ effet: 'compteur', sur: 'mefiance', ...e }] }).values()];
  assert.deepEqual([compteur({ delta: 1 }), compteur({ valeur: 0 })], [[], []]);
  assert.equal(compteur({ delta: 1, valeur: 0 }).length, 1);
  // The effect of a tool: the server knows it, the page lets it through and still judges the rest.
  assert.equal(F.fautesDe('action', { libelle: 'Tirer', effets: [{ effet: 'outil/effet', force: 2 }] }).size, 0);
  assert.equal(F.fautesDe('action', { libelle: '', effets: [{ effet: 'outil/effet' }] }).size, 1);
  for (const e of paquet.elements) assert.equal(F.fautesDe(e.genre, e.donnees).size, 0, e.cle);
});

test('un champ facultatif vidé quitte les données ; un genre d’outil a le formulaire de ses propres données', () => {
  assert.deepEqual(F.avecChamp({ a: 1, b: 2 }, 'b', undefined), { a: 1 });
  assert.deepEqual(F.avecChamp({ a: 1 }, 'b', false), { a: 1, b: false });
  const n = F.natureDe(F.noeudDeduit({ titre: 'x', lignes: [{ cle: 'a', nombre: 4 }, { cle: 'b', pnj: 'c' }], vide: [] }));
  assert.ok(n.sorte === 'objet');
  const liste = F.natureDe(n.champs.find((c) => c.nom === 'lignes')!.noeud);
  assert.ok(liste.sorte === 'liste');
  const ligne = F.natureDe(liste.de);
  assert.deepEqual(ligne.sorte === 'objet' && ligne.champs.map((c) => [c.nom, c.requis]), [['cle', true], ['nombre', false], ['pnj', false]]);
  assert.equal(F.natureDe(n.champs.find((c) => c.nom === 'vide')!.noeud).sorte, 'brut');
});

// ───────────────────────────────────────────────────────────── what is written back

test('une clé se tire d’un titre, sans accent, et se numérote quand elle est prise', () => {
  assert.equal(C.cleDepuis('L’Épave du cœur, n° 2 !'), 'l-epave-du-coeur-n-2');
  assert.equal(C.cleDepuis('Le quai', new Set(['le-quai', 'le-quai-2'])), 'le-quai-3');
  assert.equal(C.cleDepuis('« … »'), '');
  const longue = C.cleDepuis('a'.repeat(80), new Set(['a'.repeat(64)]));
  assert.deepEqual([longue.length, longue.endsWith('-2')], [64, true]);
});

test('les scénarios : le premier perd son préfixe, celui qui recule en reçoit un, les autres gardent le leur', () => {
  assert.deepEqual(C.prefixer([{ fiche: 'dette', prefixe: 'dette' }, { fiche: 'la-balise-muette' }, { fiche: 'x', prefixe: 'x' }]),
    [{ fiche: 'dette' }, { fiche: 'la-balise-muette', prefixe: 'la-balise-muette' }, { fiche: 'x', prefixe: 'x' }]);
  assert.deepEqual(C.prefixer([{ fiche: 'a' }, { fiche: '2147' }, { fiche: '9-b' }, { fiche: 'aventure:une-dette-a-solder-demain' }]).map((s) => s.prefixe), [undefined, 'annexe', 'b', 'une-dette-a-solder']);
});

test('les scènes : la section d’un scénario annexe retrouve sa clé nue, une section disparue n’est pas inventée', () => {
  const scenarios = [{ position: 0, fiche: 'balise', prefixe: '' }, { position: 1, fiche: 'dette', prefixe: 'dette' }];
  const scene = (cle: string, section: string | null, fiche?: string | null) => ({ cle, position: 0, titre: cle, section, html: '', sons: [], fichiers: [], ...(fiche === undefined ? {} : { fiche }) });
  assert.deepEqual(C.scenesAPoser([scene('a', 'le-quai'), scene('b', 'dette.le-comptoir'), scene('c', 'dette.le-quai', 'dette'), scene('d', null, null), scene('e', 'perdue', null)], scenarios), [
    { cle: 'a', titre: 'a', fiche: 'balise', section: 'le-quai' }, { cle: 'b', titre: 'b', fiche: 'dette', section: 'le-comptoir' },
    { cle: 'c', titre: 'c', fiche: 'dette', section: 'le-quai' }, { cle: 'd', titre: 'd' }, { cle: 'e', titre: 'e' },
  ]);
});

test('les participants : chacun est réécrit avec sa source ; sans source, il est nommé et rien n’est deviné de sa clé', () => {
  const p = (cle: string, source: string | null) => ({ cle, pid: cle, genre: 'jeu/heros', nom: cle, source });
  assert.deepEqual(C.participantsAPoser([p('heros.ilse', 'personnage:ilse')]), { participants: [{ genre: 'jeu/heros', source: 'personnage:ilse', nom: 'heros.ilse' }] });
  assert.deepEqual(C.participantsAPoser([p('heros.ilse', 'personnage:ilse'), p('heros.mina', null)]), { inconnus: ['heros.mina'] });
});

test('un élément porte le nom de ce qu’il cite : celui de la fiche, celui du son ; sa clé quand rien ne le dit', () => {
  const p = { scenes: [{ cle: 'a', position: 0, titre: 'A', section: null, html: '', fichiers: [], sons: [{ cle: 'alarme', nom: 'Alarme du pont', media: 'x', lecture: 'bruitage' as const, boucle: false, gain_db: 0 }] }], fiches: { 'garrick-pell': { nom: 'Garrick Pell', portrait: null } } };
  const nom = (donnees: Record<string, unknown>, q?: typeof p) => F.nomDElement({ cle: 'e', donnees }, q);
  assert.deepEqual([nom({ son: 'alarme' }, p), nom({ fiche: 'garrick-pell' }, p), nom({ son: 'cloche' }, p), nom({ fiche: 'garrick-pell' }), nom({ titre: 'T', son: 'alarme' }, p), nom({})],
    ['Alarme du pont', 'Garrick Pell', 'cloche', 'garrick-pell', 'T', 'e']);
});

test('un élément est écrit dans la liste qui le porte, sous la clé que cette liste connaît', () => {
  const [propres, scenarios] = [new Set(['accrochage']), paquet.scenarios];
  const place = (cle: string) => { const s = C.situer(paquet.elements.find((e) => e.cle === cle)!, 'soir', propres, scenarios)!; return [s.porteur, s.cle]; };
  assert.deepEqual(place('mefiance'), [{ scenario: 'la-balise-muette' }, 'mefiance']);
  assert.deepEqual(place('dette.creancier'), [{ scenario: 'une-dette-a-solder' }, 'creancier']);
  assert.deepEqual(place('accrochage'), [{ seance: 'soir' }, 'accrochage']);
});

test('deux éléments échangent leur place, entiers ; des places confondues se renumérotent', () => {
  const e = (cle: string, position: number): ElementPaquet => ({ cle, genre: 'son', section: 'q', position, forme: 1, version: 3, donnees: { son: cle, favori: true } });
  assert.deepEqual(C.echanger([e('a', 0), e('b', 4), e('c', 9)], 'c', 'a').map((x) => [x.cle, x.position, x.section, x.version_lue]), [['c', 0, 'q', 3], ['a', 9, 'q', 3]]);
  assert.deepEqual(C.echanger([e('a', 0), e('b', 0), e('c', 0)], 'a', 'b').map((x) => [x.cle, x.position]), [['a', 1], ['c', 2]]);
  assert.deepEqual(C.echanger([e('a', 0)], 'a', 'z'), []);
});

test('un élément dont la section n’est citée par aucune scène reste visible, et une scène vide se propose à remplir', () => {
  const p = { ...paquet, artefacts: [] };
  const g = grouper({ preparation: { ...p, scenes: p.scenes.slice(0, 2), elements: p.elements.filter((e) => e.section !== 'le-relais-kestrel') } });
  assert.deepEqual(g.map((x) => [x.cle, x.elements.length > 0]), [['scene:quai', true], ['scene:relais', false], ['seance', true], ['section:le-sillage', true]]);
});

test('la page garde le thème de Kanevas : ni couleur écrite, ni palette de la table', () => {
  const css = readFileSync(new URL('./preparer.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch|color-mix)a?\(|--ts-/i);
});
