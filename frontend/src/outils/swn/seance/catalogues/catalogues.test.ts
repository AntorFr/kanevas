// The management of the profiles and of the combat sheets: what the page computes, the form drawn from the schemas, and the page
// rendered on the server on the elements of the example session. The gestures are tried in `bout-en-bout.test.ts`.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createServer } from 'vite';

import { COMBATS_RESOLUS_EXEMPLE, FICHES_COMBAT_EXEMPLE, PROFILS_EXEMPLE } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { schemaFicheCombat, type ArmeSaisie, type FicheCombat } from '../../../../../../src/outils/swn/seance/types-combat';
import { schemaProfil, type Profil } from '../../../../../../src/outils/swn/seance/types-profil';
import type { AccesCatalogues, VueCombat } from './acces';
import * as C from './champs';
import * as M from './modele';
import type { LectureCatalogues } from './page';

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
const { PageCatalogues, VaisseauLu } = (await vite.ssrLoadModule('./page.tsx')) as typeof import('./page');
const { preparerCombat } = (await vite.ssrLoadModule('./vaisseau.tsx')) as typeof import('./vaisseau');
const { createMemoryRouter, RouterProvider } = await import('react-router-dom');
test.after(() => vite.close());

// ───────────────────────────────────────────────────────────── the example

const element = <T,>(cle: string, e: { nom: string; resume?: string; donnees: T }, plus: Partial<M.Element<T>> = {}): M.Element<T> =>
  ({ cle, nom: e.nom, resume: e.resume ?? '', origine: 'univers', masque: false, version: 1, enveloppe: {}, donnees: e.donnees, ...plus });
const EQUIPEMENT: M.Equipement[] = [
  { cle: 'fusil-du-relais', nom: 'Fusil du relais', degats: '1d10', portee: null, estArme: true },
  { cle: 'pistolet-court', nom: 'Pistolet court', degats: '1d6', portee: null, estArme: true },
  { cle: 'trousse', nom: 'Trousse', degats: null, portee: null, estArme: false },
];
const SERGENT: Profil = { v: 1, espece: 'humain', base: 'gardes-du-relais', dv: 2, sans: ['matraque'], actions: [{ cle: 'fusil', nom: 'Fusil réglé', t: 'arme', arme: 'fusil-du-relais', toucher: 3 }] };
const LECTURE: LectureCatalogues = {
  profils: [
    element('gardes-du-relais', PROFILS_EXEMPLE['gardes-du-relais']!, { origine: 'systeme' }), element('rhea-maddox', PROFILS_EXEMPLE['rhea-maddox']!, { masque: true }),
    element('sergent', { nom: 'Sergent', donnees: SERGENT }), element('rodeur', { nom: 'Rôdeur', donnees: { v: 1, espece: 'creature' } as Profil }, { origine: 'retire' }),
  ],
  vaisseaux: Object.entries(FICHES_COMBAT_EXEMPLE).map(([cle, f]) => element(cle, f)),
  equipement: EQUIPEMENT, conceptions: [{ cle: 'le-colibri', fiche: 12, titre: 'Le Colibri', coque: 'Frégate' }],
};
const COLIBRI: VueCombat = { cle: 'le-colibri', nom: 'Le Colibri', resume: null, version: 1, donnees: FICHES_COMBAT_EXEMPLE['le-colibri']!.donnees, combat: COMBATS_RESOLUS_EXEMPLE['le-colibri']!, manques: [], perime: false };
const ACCES = new Proxy({} as AccesCatalogues, { get: (_c, nom) => () => assert.fail(`${String(nom)} asked during a render`) });
const L = M.lectureDe(LECTURE.profils, EQUIPEMENT);

function page(suite: string, lecture: Partial<LectureCatalogues> = {}, vueLue?: VueCombat): string {
  const el = h(PageCatalogues, { univers: 7, acces: ACCES, lecture: { ...LECTURE, ...lecture }, relire: async () => {}, vueLue });
  return renderToStaticMarkup(h(RouterProvider, { router: createMemoryRouter([{ path: '/x', element: el }], { initialEntries: [`/x${suite}`] }) }));
}
const section = (html: string, nom: string): string => new RegExp(`<section class="cat-(?:section|joue)" aria-label="${nom}">(.*?)</section>`, 's').exec(html)?.[1] ?? assert.fail(`no section ${nom}`);
/** The labels of the fields of a piece of page. */
const champs = (html: string): string[] => [...html.matchAll(/<label class="lib-champ"[^>]*>(.*?)<\/label>/g)].map((m) => m[1]!);
const texte = (html: string): string => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ');

// ───────────────────────────────────────────────────────────── the form and its words

test('chaque champ des deux schémas a son champ d’écran, son nom et ses choix en français', () => {
  const vus = new Set<string>();
  const marcher = (nom: string, noeud: C.Noeud): void => {
    const n = C.natureDe(noeud);
    if (nom !== '' && n.sorte !== 'constante') { vus.add(nom); assert.ok(C.aUnLibelle(nom), `no word for ${nom}`); }
    if (n.sorte === 'choix') for (const v of n.valeurs) assert.ok(C.aUneValeurDite(nom, v), `no word for ${nom}.${v}`);
    if (n.sorte === 'formule') for (const v of n.par) assert.ok(C.aUneValeurDite('par', v), `no word for par.${v}`);
    if (n.sorte === 'objet') for (const c of n.champs) marcher(c.nom, c.noeud);
    if (n.sorte === 'liste') marcher('', n.de);
    if (n.sorte === 'variantes') for (const v of n.variantes) { assert.ok(C.aUneValeurDite('t', v.t), `no word for t.${v.t}`); marcher('', v.noeud); }
  };
  // The fields the page draws by hand (links, keys of what is not kept, crew) are left out.
  const { v: _v, sans: _s, fiche: _f, appartient: _a, ...profil } = C.NOEUD_PROFIL.properties!;
  for (const [nom, noeud] of Object.entries(profil)) marcher(nom, noeud);
  for (const nom of ['classe', 'pv', 'ca', 'armure', 'vitesse', 'armes', 'systemes']) marcher(nom, C.noeudDeCoque(nom));
  for (const nom of ['recharge', 'perforant', 'modificateurs', 'fraction']) assert.ok(vus.has(nom), nom);
  assert.equal(vus.has('esquive'), false, 'a weapon to dodge is an installation’s, never a ship’s');
});

test('une ligne neuve ne dit rien que personne n’a choisi, et changer de genre garde ce que les deux partagent', () => {
  const actions = C.natureDe(C.noeudDeLigne('actions')) as Extract<C.Nature, { sorte: 'variantes' }>;
  assert.deepEqual(C.valeurInitiale(C.noeudDeLigne('actions')), { t: 'arme' });
  const tir = { cle: 'tir', nom: 'Tir', t: 'arme', arme: 'fusil-du-relais', toucher: 3, portee_m: 30 };
  assert.deepEqual(C.changerDeForme(actions, tir, 'naturelle'), { cle: 'tir', nom: 'Tir', t: 'naturelle', toucher: 3, portee_m: 30 });
  assert.deepEqual(C.changerDeForme(actions, tir, 'pouvoir'), { cle: 'tir', nom: 'Tir', t: 'pouvoir', effets: [], cible: 'soi', toucher: 3, portee_m: 30 });
});

test('les fautes se disent en français, à leur place, avec les mots de l’écran', () => {
  const p = { v: 1, espece: 'humain', dv: 40, ca: 12, attaque: 1, sauvegarde: 15, actions: [
    { cle: 'griffe', nom: 'Griffe', t: 'naturelle', degats: 'beaucoup' }, { cle: 'souffle', nom: 'Souffle', t: 'zone', zone: { forme: 'cone' } }] } as unknown as Profil;
  const f = M.fautesProfil('x', p, L);
  assert.deepEqual([...f], [['dv', '30 au plus'], ['actions.0.degats', 'des dés attendus, comme 2d6 ou 1d8+2'], ['actions.1.zone.taille_m', 'à remplir']]);
  assert.equal(C.direChemin('actions.0.degats', p), 'Actions, « Griffe », Dégâts');
  assert.equal(C.direChemin('actions.1.zone.taille_m', p), 'Actions, « Souffle », Zone, Taille (m)');
  assert.deepEqual([...M.fautesProfil('x', { v: 1, espece: 'humain' }, L).keys()], ['dv', 'ca', 'attaque', 'sauvegarde']);
  const vide = { ...FICHES_COMBAT_EXEMPLE['le-colibri']!.donnees, coque: { source: 'conception', conception: '' } } as FicheCombat;
  assert.deepEqual([...M.fautesCombat(vide)], [['coque.conception', 'à remplir']]);
});

// ───────────────────────────────────────────────────────────── what the page computes

test('la clé suit le nom d’une ligne neuve, jamais celle que le catalogue ou une autre ligne connaît', () => {
  assert.equal(M.cleDepuis('Œil de l’Été !'), 'oeil-de-l-ete');
  assert.equal(M.cleDepuis('Fusil', new Set(['fusil', 'fusil-2'])), 'fusil-3');
  assert.equal(M.cleSuivie({ cle: 'fusil', nom: 'Fusil' }, 'Carabine', false, false, new Set(['fusil'])), 'carabine');
  assert.equal(M.cleSuivie({ cle: 'fusil', nom: 'Fusil' }, 'Carabine', true, false, new Set(['fusil'])), 'fusil');
  assert.equal(M.cleSuivie({ cle: 'fusil', nom: 'Fusil' }, 'Carabine', false, true, new Set(['fusil'])), 'fusil');
  assert.equal(M.estCitee({ v: 1, espece: 'robot', actions: [{ cle: 's', nom: 'S', t: 'serie', serie: ['a', 'b'] }] }, 'b'), true);
});

test('un héritier : ce que la base donne, ce qu’il change, ce qu’il ne garde pas', () => {
  const base = M.heritage('sergent', SERGENT, L)!;
  const lignes = M.lignesHeritees<{ cle: string }>(SERGENT.actions, base.actions, SERGENT.sans);
  assert.deepEqual(lignes.map((x) => [x.cle, x.etat, x.rang]), [['fusil', 'change', 0], ['matraque', 'retire', null]]);
  assert.deepEqual(M.garder(SERGENT, 'matraque', true).sans, undefined);
  assert.deepEqual(M.garder(SERGENT, 'fusil', false).sans, ['matraque', 'fusil']);
  assert.equal('sans' in M.changerBase(SERGENT, undefined), false);
  assert.equal(M.heritage('a', { v: 1, espece: 'humain', base: 'nulle-part' }, L), null);
  const r = M.resolu('sergent', SERGENT, L);
  assert.ok('resolu' in r);
  assert.equal(M.direProfil(r.resolu), '2 DV · 9 PV · CA 13 · attaque +1 · escouade de 4');
});

test('le bonus de l’équipage suit une arme renommée ou déplacée, et part avec celle qui part', () => {
  const arme = (cle: string): ArmeSaisie => ({ cle, nom: cle, degats: '1d6' });
  const eq = { genre: 'pnj' as const, pc: 3, competence: 1, bonus: { laser: 4, canon: 1 } };
  const bonus = (apres: ArmeSaisie[]) => (M.suivreArmes(eq, [arme('laser'), arme('canon')], apres) as typeof eq).bonus;
  assert.deepEqual(bonus([arme('rayon'), arme('canon')]), { rayon: 4, canon: 1 });
  assert.deepEqual(bonus([arme('canon'), arme('laser')]), { canon: 1, laser: 4 });
  assert.deepEqual(bonus([arme('canon')]), { canon: 1 });
  assert.equal('bonus' in M.suivreArmes(eq, [arme('laser')], []), false);
  assert.equal(M.bonusHabituel(eq, 'laser'), 3);
});

test('les chiffres d’une conception saisis à leur tour font une fiche valable ; une ligne vide n’est pas envoyée', () => {
  const coque = M.saisieDepuis(COMBATS_RESOLUS_EXEMPLE['le-colibri']!);
  assert.deepEqual([coque.pv, coque.armes[0]!.perforant, coque.systemes], [20, 5, ['Baie de soin', 'Soute blindée']]);
  const f = schemaFicheCombat.parse({ v: 1, coque, equipage: M.EQUIPAGE_VIDE });
  assert.equal(M.fautesCombat(f).size, 0);
  const sale = { ...f, coque: { ...coque, systemes: ['', ' Soute '], armes: [{ ...coque.armes[0]!, traits: [''] }] } };
  const net = preparerCombat(sale).coque as typeof coque;
  assert.deepEqual([net.systemes, 'traits' in net.armes[0]!], [['Soute'], false]);
  for (const e of [M.PROFIL_VIDE, M.COMBAT_VIDE]) assert.ok((e === M.PROFIL_VIDE ? schemaProfil : schemaFicheCombat).safeParse(e).success);
});

test('un vaisseau n’a qu’un jeu de chiffres, et ses armes ne s’esquivent pas : une ancienne variante n’est ni montrée ni réécrite', () => {
  const mante = FICHES_COMBAT_EXEMPLE['la-mante']!;
  const coque = mante.donnees.coque as Extract<FicheCombat['coque'], { source: 'saisie' }>;
  const ancienne = { ...mante.donnees, coque: { ...coque, armes: coque.armes.map((a) => ({ ...a, esquive: 9 })) }, variantes: [{ cle: 'renforcee', nom: 'Renforcée', pv: 32 }] } as unknown as FicheCombat;
  const net = preparerCombat(ancienne);
  assert.equal('variantes' in net, false);
  assert.ok(net.coque.source === 'saisie' && net.coque.armes.length > 0 && net.coque.armes.every((a) => !('esquive' in a)));
  assert.equal(schemaFicheCombat.safeParse(net).success, true);
  const html = page('?onglet=vaisseaux&element=la-mante', { vaisseaux: [element('la-mante', { nom: 'La Mante', donnees: ancienne })] });
  assert.doesNotMatch(texte(html), /variante|Renforcée|esquiv/i);
});

test('avant d’effacer, la page dit quelles séances et quels profils s’en servent, et ce que cela change', () => {
  assert.deepEqual(M.direUsages({ seances: [], profils: [] }, 'supprimer'), { phrase: 'Aucune séance à jouer ne s’en sert.', lignes: [], suite: null });
  const seance = { cle: 'soir', titre: 'Le quai 9', statut: 'preparee' as const, ou: ['combat au sol « Le hangar »'] };
  const un = M.direUsages({ seances: [seance], profils: [] }, 'original');
  assert.deepEqual([un.phrase, un.lignes.map((l) => l.texte), un.lignes[0]!.ou], ['1 séance s’en sert :', ['Séance « Le quai 9 », préparée'], seance.ou]);
  const deux = M.direUsages({ seances: [{ ...seance, statut: 'ouverte' }], profils: [{ cle: 'a', nom: 'Sergent', lien: 'herite' }, { cle: 'b', nom: 'Sirène', lien: 'appelle' }] }, 'supprimer');
  assert.equal(deux.phrase, '1 séance et 2 autres profils s’en servent :');
  assert.deepEqual(deux.lignes.map((l) => l.texte), ['Séance « Le quai 9 », en cours', 'Profil « Sergent », qui en hérite', 'Profil « Sirène », qui l’appelle en renfort']);
  assert.notEqual(deux.suite, un.suite);
});

// ───────────────────────────────────────────────────────────── the page

test('la liste des profils : chiffres dépliés de la base, origine, masqué, retiré, base citée', () => {
  const html = page('?onglet=profils');
  const t = texte(html);
  for (const dit of ['Gardes du relais 1 DV · 5 PV · CA 13 · attaque +1 · escouade de 4', 'Miliciens du relais', 'Masqué aux joueurs', 'Hérite de Gardes du relais', 'Retiré de l’univers', '4 profils']) assert.ok(t.includes(dit), dit);
  assert.match(html, /<li class="retire">/);
  assert.equal([...html.matchAll(/aria-label="Gestes sur/g)].length, 4);
});

test('la liste des vaisseaux dit d’où vient la coque et qui est à bord ; un catalogue vide propose d’en créer', () => {
  const t = texte(page('?onglet=vaisseaux'));
  assert.ok(t.includes('Le Colibri Coque d’après sa conception · équipage : les joueurs'));
  assert.ok(t.includes('Frégate · 25 PV · CA 14 · armure 5 · vitesse 3 · équipage (aguerri) : 4 PC, compétence 2'));
  assert.ok(texte(page('?onglet=vaisseaux', { vaisseaux: [] })).includes('Aucun vaisseau de combat.'));
});

test('un profil hérité : les chiffres de la base en filigrane, ses lignes à part, et ce qui se jouera à côté', () => {
  const html = page('?onglet=profils&element=sergent');
  assert.match(section(html, 'Chiffres'), /placeholder="13 \(hérité\)"/);
  const actions = section(html, 'Actions');
  for (const dit of ['Modifié ici', 'Rendre à la base', 'Retiré ici', 'Reprendre']) assert.ok(actions.includes(dit), dit);
  const joue = texte(section(html, 'Tel qu’il se joue'));
  assert.ok(joue.includes('2 DV · 9 PV · CA 13'), joue);
  assert.ok(joue.includes('Fusil réglé Fusil du relais, 1d10 · toucher +3'), joue);
  assert.ok(!joue.includes('Matraque'));
});

test('retoucher un élément du système prévient qu’il devient celui de l’univers ; un élément retiré se rétablit d’abord', () => {
  assert.ok(texte(page('?onglet=profils&element=gardes-du-relais')).includes('L’enregistrer ici crée la version de cet univers'));
  const retire = page('?onglet=profils&element=rodeur');
  assert.ok(retire.includes('Rétablir dans cet univers'));
  assert.deepEqual(champs(retire), []);
  assert.ok(texte(page('?onglet=profils&element=personne')).includes('n’est plus au catalogue'));
});

test('une coque venue d’une conception se lit et ne se saisit pas ; une coque saisie se saisit', () => {
  const lue = section(page('?onglet=vaisseaux&element=le-colibri', {}, COLIBRI), 'Coque');
  assert.deepEqual(champs(lue), ['Conception'], 'the choice of the design is the only field');
  assert.doesNotMatch(lue, /<input|<textarea/);
  assert.ok(texte(lue).includes('Classe Frégate PV 20 CA 16 Armure 5 Vitesse 4 Moteur rang 1'));
  assert.ok(lue.includes('/univers/7/outils/swn/vaisseaux?fiche=12'));
  const saisie = section(page('?onglet=vaisseaux&element=la-mante'), 'Coque');
  for (const c of ['Classe', 'PV', 'CA', 'Armure', 'Vitesse', 'Perforant']) assert.ok(champs(saisie).includes(c), c);
  assert.match(saisie, /value="25"/);
});

test('l’équipage de PNJ se règle d’un bloc, avec un bonus par arme ; celui des joueurs ne porte aucun chiffre', () => {
  const pnj = section(page('?onglet=vaisseaux&element=le-butor'), 'Équipage');
  assert.deepEqual(champs(pnj), ['Points de commandement', 'Compétence', 'Initiative', 'Qualité', 'Canon léger']);
  assert.match(pnj, /placeholder="\+3 \(habituel\)"/);
  const joueurs = section(page('?onglet=vaisseaux&element=le-colibri', {}, COLIBRI), 'Équipage');
  assert.deepEqual(champs(joueurs), []);
  assert.ok(texte(joueurs).includes('viennent des personnages présents'));
});

test('dupliquer ne reprend pas la fiche de lore, qui n’en a qu’un ; hériter pose la base', () => {
  const copie = page('?onglet=profils&nouveau=1&copie=rhea-maddox');
  assert.match(copie, /value="Rhea Maddox \(copie\)"/);
  assert.match(copie, /value="rhea-maddox-copie"/);
  assert.ok(section(copie, 'Dans l’univers').includes('Choisir la fiche'));
  assert.match(section(page('?onglet=profils&nouveau=1&base=rhea-maddox'), 'Identité'), /<option value="rhea-maddox" selected="">/);
});

test('un joueur lit la fiche de combat de son vaisseau, sans un geste ni un champ', () => {
  const router = createMemoryRouter([{ path: '/', element: h(VaisseauLu, { vue: COLIBRI }) }]);
  const html = renderToStaticMarkup(h(RouterProvider, { router }));
  assert.ok(texte(html).includes('Canon jumelé 2d6 · perforant 5'));
  assert.doesNotMatch(html, /<button|<input|<select/);
});
