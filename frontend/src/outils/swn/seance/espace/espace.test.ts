// The space fight of the example session, played for real by the engine of the page: what the tab lists, what each post offers,
// what waits for an answer, and what each gesture WRITES then takes back. Every total is said by the test, never drawn: no die
// decides of an assertion. The touch itself and the measures are tried in a browser (`espace-dom.test.ts`).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createServer } from 'vite';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import type { AccesSeance } from '../../../table/seance/donnees/port';
import type { Journal } from '../../../table/seance/journal/lecture';
import type { MondeLu } from '../entites/monde';
import type { Combat } from './lecture';

const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({
  configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname,
  server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
});
test.after(() => vite.close());
const charger = async <T>(chemin: string): Promise<T> => (await vite.ssrLoadModule(chemin)) as T;
const L = await charger<typeof import('./lecture')>('./lecture.ts');
const E = await charger<typeof import('../entites/lecture')>('../entites/lecture.ts');
const G = await charger<typeof import('./gestes')>('./gestes.ts');
const M = await charger<typeof import('./memoire')>('./memoire.ts');
const P = await charger<typeof import('./panneaux')>('./panneaux.tsx');
const { accesEssai, CONTEXTE_ESSAI } = await charger<typeof import('./essai-espace')>('./essai-espace.ts');
const { allonger, JOURNAL_VIDE } = await charger<typeof import('../../../table/seance/journal/lecture')>('../../../table/seance/journal/lecture.ts');
const { FournisseurMonde } = await charger<typeof import('../entites/monde')>('../entites/monde.tsx');
const { ContexteCoquille } = await charger<typeof import('../../../table/seance/coquille/etat')>('../../../table/seance/coquille/etat.ts');
const { FournisseurSeanceTenue, tenueFixe } = await charger<typeof import('../../../table/seance/donnees/contexte')>('../../../table/seance/donnees/contexte.tsx');
const Vaisseaux = (await charger<typeof import('./vaisseaux')>('./vaisseaux.tsx')).default;
const OngletCombat = (await charger<typeof import('../sol/combat')>('../sol/combat.tsx')).default;
const LC = await charger<typeof import('../sol/liste-combats')>('../sol/liste-combats.ts');
const MS = await charger<typeof import('../sol/memoire')>('../sol/memoire.ts');
const VueJoueurs = (await charger<typeof import('./vue-joueurs')>('./vue-joueurs.tsx')).default;

const [ILSE, DORIAN, TEO, MINA, COLIBRI, MANTE] = ['pj.ilse-varn', 'pj.dorian-hale', 'pj.teo-brandt', 'pj.mina-ostrow', 'vaisseau.le-colibri', 'vaisseau.la-mante'];
const EP = 'accrochage.2';
const cmd = G.surCombat;

async function mondeDe(a: AccesSeance): Promise<MondeLu> {
  const [preparation, fil, etats] = await Promise.all([a.lirePreparation(), a.lireFil(), a.lireEtats()]);
  return { fil: fil.etat, preparation, etats, ctx: CONTEXTE_ESSAI, catalogue: 'pret', pret: true };
}
/** A session on the scene of the fight, and what a test does with it. */
async function partie(scene = 'sillage', paquet: typeof S.paquet = S.paquet) {
  const a = accesEssai(paquet, S.bail);
  await a.commander([G.surFil('lancer', { scene, mise_en_place: 'tout' })]);
  const jouer = async (...c: CommandeEnvoyee[]) => (await a.commander(c)).entrees.map((e) => e.entree);
  const c = async (ep = EP): Promise<Combat> => L.combatDe(await mondeDe(a), ep)!;
  const journal = async (): Promise<Journal> => {
    let j = JOURNAL_VIDE;
    for (let apres: number | null = 0; apres !== null;) { const p = await a.lireJournal(apres === 0 ? {} : { apres }); j = allonger(j, p.lignes); apres = p.suite; }
    return j;
  };
  const refus = (...x: CommandeEnvoyee[]) => assert.rejects(a.commander(x), (e: { code?: string }) => e.code === 'refuse');
  return { a, jouer, c, journal, refus, monde: () => mondeDe(a) };
}
/** The prepared fight, played again and begun: the players' ship first (8 and its bonus), the enemy last. */
async function combat(paquet?: typeof S.paquet) {
  const p = await partie('sillage', paquet);
  await p.jouer(G.ouvrirPrepare(EP, 'accrochage'));
  await p.jouer(cmd(EP, 'regler_tour', { vaisseau: COLIBRI, champ: 'initiative', valeur: 9 }), cmd(EP, 'regler_tour', { vaisseau: MANTE, champ: 'initiative', valeur: 3 }));
  await p.jouer(cmd(EP, 'debuter'));
  return p;
}
const pv = (c: Combat, v: string): number => L.chiffresCombat(c, v).pv!;
const noms = (l: readonly { nom: string }[]): string[] => l.map((x) => x.nom);
const dernier = <T>(o: Record<string, T>): string => Object.keys(o).at(-1)!;

/** The tab « Combat », or the tab « Vaisseaux ». */
async function rendre(a: AccesSeance, quoi: { montrable?: boolean; onglet?: 'combat' | 'vaisseaux'; ctx?: MondeLu['ctx'] } = {}): Promise<string> {
  const onglet = quoi.onglet ?? 'combat';
  const [seance, preparation, fil, lu] = await Promise.all([a.lireSeance(), a.lirePreparation(), a.lireFil(), mondeDe(a)]);
  const monde = quoi.ctx === undefined ? lu : { ...lu, ctx: quoi.ctx };
  const coquille = { onglet, onglets: ['notes', 'combat', 'vaisseaux'] as const, allerA: () => {}, panneau: null, ouvrir: () => {}, fermer: () => {}, montrable: quoi.montrable ?? false, rendreMontrable: () => {} };
  return renderToStaticMarkup(h(FournisseurSeanceTenue, { tenue: tenueFixe({ etat: 'ouverte', acces: a, seance, preparation, fil }) } as never,
    h(ContexteCoquille.Provider, { value: coquille }, h(FournisseurMonde, { monde } as never, h(onglet === 'combat' ? OngletCombat : Vaisseaux)))));
}

const liste = (m: MondeLu) => LC.tousLesCombats(m).map((x) => [x.genre, x.episode ?? x.cle, x.statut]);
test('l’onglet « Combat » mêle les combats au sol et en vaisseau, celui de la scène d’abord, et s’ouvre sur celui en cours', async () => {
  const { a, jouer, monde } = await partie();
  assert.deepEqual(liste(await monde()), [['espace', 'accrochage', 'fini'], ['sol', 'embuscade-au-relais', 'fini']], 'la scène en cours, puis les autres');
  const html = await rendre(a);
  for (const m of ['Rejouer : Accrochage dans le sillage', 'Rejouer : Embuscade au relais', 'En vaisseau', 'Au sol', 'Nouveau combat']) assert.ok(html.includes(m), m);
  const x = LC.tousLesCombats(await monde())[0]!;
  const { episode, commande } = LC.ouvrirCombatPrepare(await monde(), { genre: 'espace', element: x.element! }, (await a.lireSeance()).scenarios);
  assert.equal(episode, EP);
  await jouer(commande);
  let l = LC.tousLesCombats(await monde());
  assert.deepEqual([l.filter((y) => y.genre === 'espace').length, l[0]!.episode, l[0]!.statut], [1, EP, 'preparation'], 'une ligne par combat préparé : la dernière fois');
  assert.deepEqual(noms(l[0]!.adversaires), ['La Mante'], 'en face, jamais le vaisseau des joueurs');
  assert.equal(LC.combatEnCours(l), null, 'un combat à préparer ne s’ouvre pas tout seul');
  await jouer(cmd(EP, 'debuter'));
  assert.equal(LC.combatEnCours(LC.tousLesCombats(await monde())), EP);
  assert.match(await rendre(a), /Tour suivant/, 'l’onglet s’ouvre sur le combat en cours');
  await jouer(G.surFil('lancer', { scene: 'quai', mise_en_place: 'tout' }));
  l = LC.tousLesCombats(await monde());
  assert.deepEqual([l[0]!.episode, l[0]!.ici], [EP, false], 'resté ouvert dans une autre scène, il est en tête');
  // The list, chosen by hand, holds until the tab is left.
  MS.ouvrirCombat(a, null);
  assert.match(await rendre(a), /Reprendre : Accrochage dans le sillage/);
});

test('un combat en vaisseau jamais ouvert se lit sur son élément, avec qui sera en face', async () => {
  const { monde } = await partie('quai');
  const m = await monde();
  const { accrochage: _joue, ...episodes } = m.fil.episodes;
  const [r] = L.combatsEspace({ ...m, fil: { ...m.fil, episodes } });
  assert.deepEqual([r!.episode, r!.statut, r!.element, r!.scene?.cle, noms(r!.adversaires)], [null, 'prepare', 'accrochage', 'sillage', ['La Mante']]);
  // Nobody of it is in the session yet: its picture is the one its combat sheet names, in the reserve.
  const { 'vaisseau.la-mante': _entree, ...participants } = m.fil.participants;
  const { 'entite:vaisseau.la-mante': _etat, ...etats } = m.etats;
  const preparation = {
    ...m.preparation, participants: [], fichiers: [{ cle: 'image-mante', nom: 'mante.png', media: '/fichiers/9' }],
    reserve: [{ genre: 'swn/vaisseau', source: 'la-mante', nom: 'La Mante', amorce: { combat: { portrait: 'image-mante' } } }],
  } as typeof m.preparation;
  const [neuf] = L.combatsEspace({ ...m, etats, preparation, fil: { ...m.fil, episodes, participants } });
  assert.deepEqual(neuf!.adversaires.map((x) => x.media), ['/fichiers/9']);
  assert.equal(L.cleAOuvrir({ fil: { ...m.fil, episodes, scene: 'b.sillage' } }, 'accrochage', [{ position: 1, fiche: 'x', prefixe: 'b' }] as never), 'b.accrochage', 'le second scénario garde son préfixe');
});

test('deux combats en cours à la fois : la scène en cours tranche, sinon la liste', async () => {
  const x = { genre: 'sol' as const, cle: 'a', element: null, episode: 'a', titre: 'A', scene: null, ici: false, statut: 'cours' as const, round: 1, adversaires: [] };
  assert.equal(LC.combatEnCours([x, { ...x, cle: 'b', episode: 'b' }]), null);
  assert.equal(LC.combatEnCours([x, { ...x, cle: 'b', episode: 'b', ici: true }]), 'b');
});

test('une compétence de poste inconnue du catalogue se dit, elle ne compte pas en silence', async () => {
  const { a, c } = await combat();
  assert.doesNotMatch(await rendre(a), /introuvable/, 'toutes connues : rien');
  const { natures } = CONTEXTE_ESSAI.personnages.catalogue;
  const sans = structuredClone(CONTEXTE_ESSAI);
  sans.personnages.catalogue.natures.competences = (natures.competences as { cle: string }[]).filter((x) => x.cle !== 'pilotage' && x.cle !== 'tir') as never;
  assert.equal((await c()).e.courant, COLIBRI);
  M.memoireEspace(a).changer({ membres: { [COLIBRI]: ILSE } });
  const carte = await rendre(a, { ctx: sans });
  assert.match(carte, /Compétence introuvable au catalogue des personnages/);
  assert.match(carte, /« pilotage » \(Passerelle\)/);
  assert.doesNotMatch(carte, /« tir »/, 'sur la carte, seulement les postes de celui qu’on touche');
  M.ouvrirVaisseau(a, COLIBRI);
  assert.match(await rendre(a, { ctx: sans, onglet: 'vaisseaux' }), /« pilotage » \(Passerelle\), « tir » \(Artillerie\)/);
});

test('une seule coque : ce que le combat enlève se lit pareil dans la galerie, la fiche et la carte, et le vaisseau n’y est qu’une fois', async () => {
  const { a, jouer, c, monde } = await combat();
  await jouer(G.surNavire(MANTE, 'pv', { delta: -4 }), G.surNavire(MANTE, 'systeme', { id: 'lance-a-ions', etat: 'desactive' }));
  assert.equal(pv(await c(), MANTE), 17);
  const galerie = await rendre(a, { onglet: 'vaisseaux' });
  assert.match(galerie, /<strong>17<\/strong> PV/);
  assert.equal(galerie.match(/Ouvrir la fiche de La Mante"/g)?.length, 1);
  assert.match(galerie, /En combat/);
  M.ouvrirVaisseau(a, MANTE, EP);
  const fiche = await rendre(a, { onglet: 'vaisseaux' });
  assert.match(fiche, /value="17"/);
  assert.match(fiche, /Revenir au combat/);
  assert.match(fiche, /Accrochage dans le sillage/, 'la fiche d’un vaisseau du MJ dit dans quel combat il est');
  assert.deepEqual(L.combatsAvec(await monde(), MANTE).map((x) => x.episode), [EP]);
  assert.equal((await c()).navire(MANTE)!.systemes['lance-a-ions']!.etat, 'desactive');
});

test('finir laisse les dégâts, rouvrir reprend le combat, le départ remet l’adversaire à neuf', async () => {
  const { a, jouer, c, journal, monde } = await combat();
  await jouer(G.surNavire(MANTE, 'pv', { delta: -4 }));
  const { espacesARemettre } = await vite.ssrLoadModule('../../../../../../src/outils/swn/seance/espace.ts') as typeof import('../../../../../../src/outils/swn/seance/espace');
  const avant = pv(await c(), MANTE);
  await jouer(G.finir(EP));
  assert.equal((await monde()).fil.episodes[EP]!.statut, 'fini');
  assert.equal(LC.tousLesCombats(await monde()).find((x) => x.episode === EP)!.tour, null, 'fini, ce n’est plus le tour de personne');
  const cloture = G.clotureDe(await journal(), EP)!;
  await jouer(G.surSocle('annuler', { cible: cloture }));
  assert.equal((await monde()).fil.episodes[EP]!.statut, 'en_cours');
  assert.equal(G.clotureDe(await journal(), EP), null);
  assert.equal(pv(await c(), MANTE), avant);
  await jouer(G.surSocle('remettre', { espaces: espacesARemettre((await c()).l, `episode:${EP}`), repere: 'debut' }));
  assert.equal(pv(await c(), MANTE), avant + 4);
  assert.equal((await a.lireFil()).etat.episodes[EP]!.statut, 'en_cours');
});

test('avant le combat : l’initiative dite ou réglée, l’égalité départagée, un poste donné et repris', async () => {
  const { jouer, c } = await partie();
  await jouer(G.ouvrirPrepare(EP, 'accrochage'));
  await jouer(cmd(EP, 'composer', { ajouter: { source: { combat: 'le-butor' }, camp: 'ennemi' } }));
  const butor = L.ordre(await c()).find((v) => ![COLIBRI, MANTE].includes(v))!;
  await jouer(cmd(EP, 'initiative', { vaisseau: COLIBRI, de: 5 }));
  const bonus = L.chiffresCombat(await c(), COLIBRI).initiative! - 5;
  assert.ok(bonus >= 0, 'le bonus du pilote s’ajoute');
  for (const v of [MANTE, butor]) await jouer(cmd(EP, 'regler_tour', { vaisseau: v, champ: 'initiative', valeur: 4 }));
  assert.deepEqual(L.egalites(await c()).map((e) => [e.init, e.cles.length]), [[4, 2]]);
  await jouer(cmd(EP, 'departager', { init: 4, ordre: [butor, MANTE] }));
  assert.deepEqual([L.egalites(await c()), L.ordre(await c()).filter((v) => v !== COLIBRI)], [[], [butor, MANTE]]);
  await jouer(G.surNavire(COLIBRI, 'poste_liberer', { poste: 'comms' }));
  assert.equal(L.membresDe(await c(), COLIBRI).find((x) => x.cle === MINA)?.postes.includes('comms') ?? false, false);
  await jouer(G.surNavire(COLIBRI, 'equipage', { membre: MINA, poste: 'comms' }));
  assert.ok(L.membresDe(await c(), COLIBRI).find((x) => x.cle === MINA)!.postes.includes('comms'));
});

test('chaque poste offre ses actions, avec le prix, le jet, ou la raison qui l’éteint', async () => {
  const { jouer, c, refus } = await combat();
  const pc = L.chiffresCombat(await c(), COLIBRI).pc!;
  assert.deepEqual(L.membresDe(await c(), COLIBRI).map((x) => x.cle).sort(), [DORIAN, ILSE, MINA, TEO].sort());
  const cles = async (v: string, poste: 'passerelle' | 'ingenierie' | 'comms' | 'capitaine') => L.offresDuPoste(await c(), v, poste).map((o) => o.action);
  assert.deepEqual(await cles(COLIBRI, 'passerelle'), ['evasives', 'fuir', 'poursuivre']);
  assert.deepEqual(await cles(COLIBRI, 'ingenierie'), ['booster', 'controle', 'reparations']);
  assert.deepEqual(await cles(COLIBRI, 'comms'), ['surcharge', 'contremesures', 'fantome']);
  assert.deepEqual(await cles(COLIBRI, 'capitaine'), ['soutien', 'fournaise']);
  const sur = async (poste: 'passerelle' | 'ingenierie' | 'comms' | 'capitaine', action: string) => L.offresDuPoste(await c(), COLIBRI, poste).find((o) => o.action === action)!;
  assert.match((await sur('passerelle', 'evasives')).jet!, /^2d6 [+−]\d+ ≥ 9$/);
  assert.equal((await sur('passerelle', 'evasives')).prix, '2 PC');
  assert.equal((await sur('passerelle', 'poursuivre')).raison, 'Personne ne le fuit.');
  assert.match((await sur('comms', 'fantome')).raison!, /Sans effet/, 'Mina n’a que le niveau 0');
  await refus(cmd(EP, 'agir', { vaisseau: COLIBRI, action: 'fantome' }, { pour: MINA }));

  await jouer(cmd(EP, 'soutenir', { vaisseau: COLIBRI, poste: 'ingenierie' }, { pour: ILSE }));
  assert.equal((await sur('ingenierie', 'booster')).prix, '0 PC');
  assert.match((await sur('passerelle', 'evasives')).raison!, /déjà agi/, 'le capitaine a pris son tour');
  await jouer(cmd(EP, 'agir', { vaisseau: COLIBRI, action: 'booster' }, { pour: TEO }));
  assert.equal(L.chiffresCombat(await c(), COLIBRI).pc, pc);
  assert.equal(L.premierMembre(L.membresDe(await c(), COLIBRI)), DORIAN, 'la carte passe à qui n’a pas agi');
  const [attente] = L.attentesDe(await c());
  assert.ok(attente!.genre === 'jet' && attente.attend === 'total');
  await jouer(cmd(EP, 'total', { jet: attente.nom, total: 12 }));
  assert.equal(L.attentesDe(await c()).length, 0, 'l’application compare et conclut');
  assert.ok(L.poidsSur(await c(), COLIBRI).some((x) => x.nom === 'Moteurs boostés'));
});

test('au lieu du poste : le devoir, se dépasser, gérer une crise ; et la fournaise du capitaine', async () => {
  const { jouer, c } = await combat();
  const pc = async (): Promise<number> => L.chiffresCombat(await c(), COLIBRI).pc!;
  const depart = await pc();
  await jouer(cmd(EP, 'devoir', { vaisseau: COLIBRI }, { pour: MINA }));
  assert.equal(await pc(), depart + 1);
  assert.ok(L.offresGenerales(await c(), COLIBRI, MINA).every((o) => o.raison !== undefined), 'elle a pris son tour');
  await jouer(cmd(EP, 'depasser', { vaisseau: COLIBRI }, { pour: TEO }));
  let [a] = L.attentesDe(await c());
  assert.ok(a!.genre === 'jet');
  await jouer(cmd(EP, 'jet_regler', { jet: a.nom, attribut: 'INT', competence: 'reparation' }));
  await jouer(cmd(EP, 'total', { jet: a.nom, total: 11 }));
  assert.equal(await pc(), depart + 1 + 3, 'niveau 2 : trois points');
  await jouer(cmd(EP, 'agir', { vaisseau: COLIBRI, action: 'fournaise' }, { pour: ILSE }));
  const crise = dernier((await c()).e.vx[COLIBRI]!.crises);
  assert.ok(L.poidsSur(await c(), COLIBRI).some((x) => x.genre === 'crise' && x.nom === 'Équipage perdu' && x.valeur === 'aiguë'));
  assert.ok(L.offresGenerales(await c(), COLIBRI, DORIAN).some((o) => o.action === 'gerer' && o.crise === crise));
  await jouer(cmd(EP, 'gerer', { vaisseau: COLIBRI, crise }, { pour: DORIAN }));
  [a] = L.attentesDe(await c());
  await jouer(cmd(EP, 'total', { jet: a!.nom, total: 12 }));
  assert.deepEqual((await c()).e.vx[COLIBRI]!.crises, {});
});

test('un tir des joueurs : il attend, dit ce qu’il prendrait, se règle dans n’importe quel ordre, se change', async () => {
  const { jouer, c, journal } = await combat();
  const { armes } = L.offresArmes(await c(), COLIBRI);
  assert.equal(armes[0]!.arme.nom, 'Canon jumelé');
  await jouer(cmd(EP, 'tirer', { vaisseau: COLIBRI, armes: [armes[0]!.arme.id] }, { pour: DORIAN }));
  const [a] = L.attentesDe(await c());
  assert.ok(a!.genre === 'tir' && a.tir.degats === null, 'les joueurs lancent leurs dés');
  const avant = pv(await c(), MANTE);
  const pris = L.prendraitAvec(await c(), a.tir, MANTE, 9, null);
  const cibles = L.ciblesDe(await c(), a.tir, COLIBRI);
  assert.deepEqual(cibles.map((x) => x.cle), [MANTE]);
  assert.match(cibles[0]!.precision, /CA \d+ · \d+ PV · armure \d+/);
  await jouer(cmd(EP, 'tir_degats', { tir: a.nom, total: 9 }), cmd(EP, 'regler', { tir: a.nom, sur: MANTE }));
  assert.equal(pv(await c(), MANTE), avant - pris);
  const entree = G.conclusionsDe(await journal()).tirs.get(a.nom)!;
  await jouer(cmd(EP, 'regler', { tir: a.nom, rate: true }, { remplace: entree }));
  assert.equal(pv(await c(), MANTE), avant, 'changer rend ce qui avait été pris');
  const rate = G.conclusionsDe(await journal()).tirs.get(a.nom)!;
  assert.notEqual(rate, entree);
  await jouer(G.surSocle('annuler', { cible: rate }));
  assert.ok(L.attentesDe(await c()).length <= 1);
});

test('la classe de coque se lit sous chaque vaisseau, et un chasseur visé dit ce qu’il change au tir', async () => {
  const { a, jouer, c } = await combat();
  await jouer(cmd(EP, 'composer', { ajouter: { source: { combat: 'le-butor' }, camp: 'ennemi' } }));
  const [arme] = L.offresArmes(await c(), COLIBRI).armes;
  await jouer(G.surNavire(COLIBRI, 'arme_poser', { id: arme!.arme.id, nom: 'Canon jumelé', degats: '2d6', traits: ['flak', 'peu_maniable'] }));
  assert.deepEqual(L.offresArmes(await c(), COLIBRI).armes.map((x) => [x.arme.nom, x.arme.changee]), [['Canon jumelé', true]], 'une arme de la fiche se change à sa place');
  await jouer(cmd(EP, 'tirer', { vaisseau: COLIBRI, armes: [arme!.arme.id] }, { pour: DORIAN }));
  const [t] = L.attentesDe(await c());
  assert.ok(t!.genre === 'tir');
  const cibles = L.ciblesDe(await c(), t.tir, COLIBRI);
  assert.deepEqual(Object.fromEntries(cibles.map((x) => [x.nom, x.classe])), { 'La Mante': 'fregate', 'Le Butor': 'chasseur' });
  assert.deepEqual(E.contreChasseur(cibles[0]!.traits), ['Flak\u00a0: deux jets, le meilleur compte', 'Peu maniable\u00a0: −4 pour toucher']);
  assert.deepEqual(E.contreChasseur(['chauffe']), []);
  assert.equal(L.sousNom(await c(), MANTE), 'Ennemi · Frégate · initiative 3');
  const html = await rendre(a);
  for (const x of ['>Chasseur<', '>Frégate<']) assert.ok(html.includes(x), x);
});

test('un tir visé demande un système, et ne prend que la moitié', async () => {
  const { jouer, c, refus } = await combat();
  const id = L.offresArmes(await c(), COLIBRI).armes[0]!.arme.id;
  await jouer(cmd(EP, 'tirer', { vaisseau: COLIBRI, armes: [id], vise: true }, { pour: DORIAN }));
  const [a] = L.attentesDe(await c());
  assert.ok(a!.genre === 'tir');
  assert.ok(L.prendraitAvec(await c(), a.tir, MANTE, 40, null) > 0);
  await refus(cmd(EP, 'tir_degats', { tir: a.nom, total: 40 }), cmd(EP, 'regler', { tir: a.nom, sur: MANTE }));
  assert.equal((await c()).e.tirs[a.nom]!.degats, null, 'refusé en bloc : rien d’écrit à moitié');
  const systeme = L.visables(await c(), MANTE)[0]!;
  await jouer(cmd(EP, 'tir_degats', { tir: a.nom, total: 40 }), cmd(EP, 'regler', { tir: a.nom, sur: MANTE, systeme }));
  assert.equal((await c()).e.tirs[a.nom]!.regle!.systeme, systeme);
});

test('un PNJ tire : l’application lance ; le coup reçu devient une crise, « Tenez bon ! », puis plus rien', async () => {
  const { jouer, c, journal } = await combat();
  await jouer(cmd(EP, 'suivant', { depuis_pas: 1 }));
  assert.equal((await c()).e.courant, MANTE);
  const { armes } = L.offresArmes(await c(), MANTE);
  await jouer(cmd(EP, 'tirer', { vaisseau: MANTE, armes: [armes[0]!.arme.id] }));
  const [a] = L.attentesDe(await c());
  assert.ok(a!.genre === 'tir' && a.tir.toucher !== null && a.tir.degats !== null);
  const avant = pv(await c(), COLIBRI);
  await jouer(cmd(EP, 'tir_degats', { tir: a.nom, total: 12 }), cmd(EP, 'regler', { tir: a.nom, sur: COLIBRI }));
  assert.ok(pv(await c(), COLIBRI) < avant);
  assert.deepEqual(L.refusDeCrise(await c(), COLIBRI), { crise: null, tenezbon: null });
  const regle = async () => G.conclusionsDe(await journal()).tirs.get(a.nom)!;
  await jouer(cmd(EP, 'crise_a_la_place', { tir: a.nom, sur: COLIBRI, crise: 4 }, { remplace: await regle() }));
  assert.equal(pv(await c(), COLIBRI), avant);
  assert.ok(L.refusDeCrise(await c(), COLIBRI).crise, 'une seule crise acceptée par round');
  assert.equal(L.offresDuPoste(await c(), COLIBRI, 'passerelle')[0]!.raison, 'Ses moteurs sont bloqués par une crise.');
  await jouer(cmd(EP, 'echanger', { tir: a.nom, crise: 9 }));
  assert.match(L.offresArmes(await c(), COLIBRI).armes[0]!.tir.raison!, /ciblage/);
  await jouer(cmd(EP, 'sans_crise', { tir: a.nom }));
  assert.ok(pv(await c(), COLIBRI) < avant);
  // Two steps back, to the crisis taken first; another settlement then takes ITS place.
  await jouer(G.surSocle('annuler', { cible: await regle() }));
  await jouer(G.surSocle('annuler', { cible: await regle() }));
  await jouer(cmd(EP, 'crise_a_la_place', { tir: a.nom, sur: COLIBRI, crise: 6, tenez_bon: true }, { remplace: await regle() }));
  assert.equal(pv(await c(), COLIBRI), avant);
  assert.ok(L.refusDeCrise(await c(), COLIBRI).tenezbon);
  const [crise] = L.poidsSur(await c(), COLIBRI).filter((x) => x.genre === 'crise');
  await jouer(cmd(EP, crise!.oter!.commande, crise!.oter!.donnees));
  assert.equal(L.poidsSur(await c(), COLIBRI).filter((x) => x.genre === 'crise').length, 0);
});

test('fuir : un total par adversaire, on coche, on valide ; à trois points partout il s’en va, et peut revenir', async () => {
  const { jouer, c } = await combat();
  await jouer(cmd(EP, 'regler_tour', { vaisseau: COLIBRI, champ: 'pc', valeur: 9 }), cmd(EP, 'fuite_regler', { a: COLIBRI, b: MANTE, n: 2 }));
  assert.ok(L.poidsSur(await c(), COLIBRI).some((x) => x.genre === 'avance' && x.valeur === '2 sur 3'));
  await jouer(cmd(EP, 'agir', { vaisseau: COLIBRI, action: 'fuir' }, { pour: ILSE }));
  let [a] = L.attentesDe(await c());
  assert.ok(a!.genre === 'jet' && a.attend === 'total');
  assert.deepEqual(L.manquants(a.j), [null], 'le PNJ a lancé, il manque le total du pilote');
  await jouer(cmd(EP, 'total', { jet: a.nom, total: 40 }));
  [a] = L.attentesDe(await c());
  assert.ok(a!.genre === 'jet' && a.attend === 'mj' && a.j.vs![MANTE]!.ok);
  await jouer(cmd(EP, 'cocher', { jet: a.nom, contre: MANTE, res: false }), cmd(EP, 'cocher', { jet: a.nom, contre: MANTE, res: true }));
  await jouer(cmd(EP, 'valider', { jet: a.nom }));
  assert.equal(L.ditHors(await c(), COLIBRI), 'A semé tout le monde');
  await jouer(cmd(EP, 'sortir', { vaisseau: COLIBRI, revient: true }));
  assert.equal(L.ditHors(await c(), COLIBRI), null);
});

test('une action contre un vaisseau : on dit qui avant ou après ; l’égalité et l’issue forcée sont au MJ', async () => {
  const { jouer, c, journal } = await combat();
  await jouer(cmd(EP, 'regler_tour', { vaisseau: MANTE, champ: 'pc', valeur: 9 }));
  assert.deepEqual(L.opposables(await c(), MANTE).map((x) => x.cle), [COLIBRI]);
  await jouer(cmd(EP, 'agir', { vaisseau: MANTE, action: 'surcharge' }));
  let [a] = L.attentesDe(await c());
  assert.ok(a!.genre === 'jet' && a.attend === 'contre');
  await jouer(cmd(EP, 'jet_regler', { jet: a.nom, contre: COLIBRI }));
  [a] = L.attentesDe(await c());
  assert.ok(a!.genre === 'jet');
  assert.deepEqual(L.manquants(a.j), [COLIBRI]);
  await jouer(cmd(EP, 'total_contre', { jet: a.nom, total: L.totalDe(a.j)! }));
  [a] = L.attentesDe(await c());
  assert.ok(a!.genre === 'jet' && a.attend === 'egalite');
  await jouer(cmd(EP, 'trancher', { jet: a.nom, res: 'fait' }));
  assert.ok((await c()).e.vx[COLIBRI]!.malus > 0);
  await jouer(cmd(EP, 'trancher', { jet: a.nom, res: 'rate' }, { remplace: G.conclusionsDe(await journal()).jets.get(a.nom)! }));
  assert.equal((await c()).e.vx[COLIBRI]!.malus, 0, 'changer l’issue rend l’effet');
});

test('un vaisseau arrive du catalogue, en plusieurs exemplaires, et lance son initiative en entrant', async () => {
  const { a, jouer, c, monde } = await combat();
  const [r] = (await monde()).preparation.reserve.filter((x) => x.genre === 'swn/vaisseau');
  assert.equal(P.ditNavire(P.departLu(r!)!), 'Chasseur · CA 16 · 12 PV · 3 PC · Canon léger 1d8');
  const ligne = { ajouter: { source: { combat: r!.source }, camp: 'ennemi' } };
  await jouer(cmd(EP, 'composer', ligne), cmd(EP, 'composer', ligne));
  const c0 = await c();
  const neufs = L.ordre(c0).filter((v) => ![COLIBRI, MANTE].includes(v));
  assert.deepEqual(neufs.map((v) => L.nomDe(c0, v)).sort(), ['Le Butor', 'Le Butor 2']);
  assert.ok(neufs.every((v) => (c0.e.vx[v]!.init ?? 0) >= 1));
  await jouer(cmd(EP, 'composer', { retirer: neufs[0] }));
  assert.equal(L.ordre(await c()).length, 3);
  assert.ok(await rendre(a));
});

test('un vaisseau improvisé à la table entre avec sa coque saisie, et se garde au catalogue ensuite', async () => {
  const { a, jouer, c, journal } = await combat();
  await jouer(cmd(EP, 'composer', { ajouter: G.ligneImprovisee({ nom: ' L’Épave grise ', classe: 'fregate', pv: 18, ca: 13, armure: 3, vitesse: 2, pc: 4, competence: 1, arme: 'Harpon', degats: '2d4', camp: 'neutre' }) }));
  const v = L.ordre(await c()).find((x) => ![COLIBRI, MANTE].includes(x))!;
  assert.equal(L.nomDe(await c(), v), 'L’Épave grise');
  assert.deepEqual((({ pv: p, ca, armure, vitesse }) => [p, ca, armure, vitesse])(L.chiffresCombat(await c(), v)), [18, 13, 3, 2]);
  assert.equal(L.offresArmes(await c(), v).armes[0]!.arme.nom, 'Harpon');
  assert.equal((await c()).navire(v)!.source, null);
  M.memoireEspace(a).changer({ regardee: { episode: EP, v: v! } });
  assert.match(await rendre(a), /Garder au catalogue/);
  const [e] = await jouer(G.surNavire(v, 'garder'));
  assert.match(JSON.stringify(e!.durables), /creer_fiche/, 'le bilan de la séance créera la fiche');
  assert.equal(G.gardeDe(await journal(), v), e!.id);
  await jouer(G.surSocle('annuler', { cible: e!.id }));
  assert.equal(G.gardeDe(await journal(), v), null, 'et on peut y renoncer');
  M.memoireEspace(a).changer({ regardee: { episode: EP, v: MANTE! } });
  assert.doesNotMatch(await rendre(a), /Garder au catalogue/, 'un vaisseau du catalogue y est déjà');
});

test('un combat improvisé s’ouvre vide dans la scène en cours et se compose ensuite', async () => {
  const { jouer, c, monde } = await partie('quai');
  await jouer(G.ouvrirImprovise('combat-spatial-1', 'Une rencontre'));
  assert.deepEqual(L.combatsEspace(await monde()).filter((x) => x.ici).map((x) => [x.titre, x.statut, x.element]), [['Une rencontre', 'preparation', null]]);
  await jouer(cmd('combat-spatial-1', 'composer', { ajouter: { source: { participant: COLIBRI }, camp: 'joueurs' } }));
  assert.deepEqual(L.ordre(await c('combat-spatial-1')), [COLIBRI]);
});

test('l’équipage d’un vaisseau de PNJ se règle d’un bloc, et tout le reste du tour à la main', async () => {
  const { jouer, c, refus } = await combat();
  assert.deepEqual(L.membresDe(await c(), MANTE), []);
  await refus(cmd(EP, 'devoir', { vaisseau: MANTE }));
  const bonus = (await c()).navire(MANTE)!;
  await jouer(G.surNavire(MANTE, 'regler', { competence: 4 }), G.surNavire(MANTE, 'regler', { pc_max: 7 }), G.surNavire(MANTE, 'regler', { initiative: 2 }));
  assert.match(L.offresDuPoste(await c(), MANTE, 'ingenierie')[0]!.jet!, /\+4/);
  assert.equal(L.chiffresCombat(await c(), MANTE).pc_base, 7);
  assert.notDeepEqual((await c()).navire(MANTE)!.reglages, bonus.reglages);
  await jouer(cmd(EP, 'regler_tour', { vaisseau: MANTE, champ: 'duree', valeur: 1 }), cmd(EP, 'vue', { vaisseau: MANTE, vue: 'silhouette' }));
  assert.ok(L.poidsSur(await c(), MANTE).some((x) => x.valeur === '1 tour'));
  await jouer(cmd(EP, 'suivant', { depuis_pas: 1 }));
  await jouer(cmd(EP, 'suivant', { depuis_pas: 2 }));
  assert.equal(L.ditHors(await c(), MANTE), 'Parti');
  await jouer(cmd(EP, 'crise', { vaisseau: COLIBRI, crise: 1 }));
  assert.equal((await c()).e.round, 2);
});

test('les chiffres et les armes d’un vaisseau se règlent dans le combat, et reviennent au départ', async () => {
  const { a, jouer, c } = await combat();
  const avant = [L.chiffresCombat(await c(), MANTE), L.offresArmes(await c(), MANTE).armes.map((x) => x.arme.nom)] as const;
  await jouer(G.surNavire(MANTE, 'regler', { ca: 18, armure: 9, vitesse: 6, pv_max: 30 }));
  const f = L.chiffresCombat(await c(), MANTE);
  assert.deepEqual([f.ca, f.armure, f.vitesse, f.pv_max], [18, 9, 6, 30]);
  const [pose] = await jouer(G.surNavire(MANTE, 'arme_poser', { nom: 'Éperon', degats: '3d4', perforant: 4, traits: ['flak'], bonus: 2 }));
  const posee = L.offresArmes(await c(), MANTE).armes.find((x) => x.arme.nom === 'Éperon')!;
  assert.match(posee.note, /1d20 \+2, 3d4/);
  assert.ok(pose);
  // A design may name a weapon without its damage: the screen says they are to be said, never an empty formula.
  await jouer(G.surNavire(MANTE, 'arme_poser', { nom: 'Harpon', degats: ' ', bonus: 1 }));
  const harpon = L.offresArmes(await c(), MANTE).armes.find((x) => x.arme.nom === 'Harpon')!;
  assert.equal(harpon.note, '1d20 +1, dégâts à dire');
  await jouer(G.surNavire(MANTE, 'arme', { id: harpon.arme.id, garde: false }));
  await jouer(G.surNavire(MANTE, 'arme', { id: posee.arme.id, garde: false }));
  assert.deepEqual(L.offresArmes(await c(), MANTE).armes.map((x) => x.arme.nom), avant[1], 'mise de côté, elle ne tire plus');
  await jouer(G.surNavire(MANTE, 'arme', { id: posee.arme.id, garde: true }), G.surNavire(MANTE, 'comme_au_depart'));
  assert.deepEqual([L.chiffresCombat(await c(), MANTE), L.offresArmes(await c(), MANTE).armes.map((x) => x.arme.nom)], [...avant]);
  assert.ok(await rendre(a));
});

test('une arme à esquiver : on dit sur qui, le pilote visé lance ; réussi, rien ; raté, les dégâts passent l’armure', async () => {
  // Only an installation has such a weapon: one is added to the prepared fight.
  const BATTERIE = 'installation.batterie';
  const installations = [{ cle: 'batterie', nom: 'Batterie du quai', armes: [{ cle: 'torpille', nom: 'Torpille', degats: '3d6', perforant: 5, esquive: 9 }] }];
  const { a, jouer, c } = await combat({ ...S.paquet, elements: S.paquet.elements.map((e) => (e.cle === 'accrochage' ? { ...e, donnees: { ...e.donnees, installations } } : e)) });
  await assert.rejects(a.commander([G.surNavire(MANTE, 'arme_poser', { nom: 'Torpille', degats: '3d6', esquive: 9 })]), 'jamais sur un vaisseau');
  await jouer(cmd(EP, 'regler_tour', { installation: BATTERIE, champ: 'initiative', valeur: 5 }), cmd(EP, 'suivant', { depuis_pas: 1 }));
  assert.equal((await c()).e.courant, BATTERIE);
  const o = L.offresArmes(await c(), BATTERIE).armes.find((x) => x.arme.nom === 'Torpille')!;
  assert.deepEqual([o.tir.choix, L.ditQualites(o.arme)], ['adversaire', ['perforant 5', 'esquive à 9']]);
  const viser = async (total: number): Promise<number> => {
    await jouer(cmd(EP, 'esquive', { installation: BATTERIE, arme: o.arme.id, cible: COLIBRI }));
    const [t] = L.attentesDe(await c()).filter((x) => x.genre === 'tir' || x.genre === 'jet');
    assert.ok(t);
    assert.ok(await rendre(a));
    const tir = dernier((await c()).e.tirs);
    if ((await c()).e.tirs[tir]!.degats === null) await jouer(cmd(EP, 'tir_degats', { tir, total: 9 }));
    await jouer(cmd(EP, 'total', { jet: dernier((await c()).e.jets), total }));
    return (await c()).e.tirs[tir]!.regle!.perdu;
  };
  const avant = pv(await c(), COLIBRI);
  assert.equal(await viser(12), 0);
  assert.equal(pv(await c(), COLIBRI), avant);
  const perdu = await viser(4);
  assert.ok(perdu > 0);
  assert.equal(pv(await c(), COLIBRI), avant - perdu);
});

test('la fiche détaillée et la carte de combat sont deux choses ; la fiche s’atteint du combat et de la liste', async () => {
  const { a } = await combat();
  const carte = await rendre(a);
  assert.match(carte, /aria-label="Carte de combat du Colibri"/);
  assert.match(carte, /Au lieu du poste/);
  M.ouvrirVaisseau(a, MANTE);
  const fiche = await rendre(a, { onglet: 'vaisseaux' });
  assert.match(fiche, /aria-label="Fiche de La Mante"/);
  assert.doesNotMatch(fiche, /Au lieu du poste|Tour suivant/);
  M.memoireEspace(a).changer({ fiche: null });
  const liste = await rendre(a, { onglet: 'vaisseaux' });
  assert.match(liste, /aria-label="Ouvrir la fiche du Colibri"/);
  assert.match(liste, /aria-label="Ouvrir la fiche de La Mante"/);
  assert.match(liste, /Au catalogue/);
  assert.doesNotMatch(liste, /Reprendre|Rejouer|Nouveau combat/, 'les combats sont dans « Combat »');
  // Who flies it finds a ship as well as its name.
  M.memoireEspace(a).changer({ recherche: 'dorian' });
  const trouves = [...(await rendre(a, { onglet: 'vaisseaux' })).matchAll(/aria-label="Ouvrir la fiche (?:de |du |des |d’)([^"]+)"/g)].map((x) => x[1]);
  assert.deepEqual(trouves, ['Colibri']);
  // A sheet of the catalogue is read, never set.
  M.memoireEspace(a).changer({ recherche: '', fiche: { catalogue: 'le-butor' } });
  const lue = (await rendre(a, { onglet: 'vaisseaux' })).split('aria-label="Fiche du Butor"')[1]!;
  assert.match(lue, /pas dans la séance/);
  assert.doesNotMatch(lue, /<button|<input/);
});

test('les joueurs voient l’ordre et le nom de qui joue, aucun chiffre ; la tablette montrée non plus', async () => {
  const { a, jouer, c } = await combat();
  await jouer(G.surNavire(MANTE, 'pv', { delta: -3 }), cmd(EP, 'vue', { vaisseau: MANTE, vue: 'silhouette' }));
  const { espace } = await vite.ssrLoadModule('../../../../../../src/outils/swn/seance/espace.ts') as typeof import('../../../../../../src/outils/swn/seance/espace');
  const combat_ = await c();
  const donnees = espace.vue!(combat_.e, combat_.l as never) as import('../../../../../../src/outils/swn/seance/espace').VueEspace;
  assert.doesNotMatch(JSON.stringify(donnees), /pv|"ca"|armure|mante/i);
  const nous = donnees.ordre[0]!.qui!;
  const dessin = (d: unknown): string => renderToStaticMarkup(h(VueJoueurs, { place: 'vue', donnees: d, annuaire: { [nous]: { nom: 'Le Colibri', media: null } }, calme: true, adresseMedia: (x: string) => x } as never));
  const html = dessin(donnees);
  assert.match(html, /Le Colibri/);
  assert.match(html, /Round 1/);
  assert.doesNotMatch(html.replace(/<[^>]+>/g, ' ').replace('Round 1', ''), /\d|PV|CA|Mante/);
  assert.match(dessin({ ...donnees, tour: null, a_suivre: true }), /À suivre/);
  assert.equal(dessin({ ...donnees, phase: 'preparation' }), '');
  const tablette = (await rendre(a, { montrable: true })).replace(/<[^>]+>/g, ' ');
  assert.match(tablette, /Au tour du Colibri/);
  assert.doesNotMatch(tablette.replace('Round 1', ''), /\d|PV|Mante/);
  const flotte = (await rendre(a, { montrable: true, onglet: 'vaisseaux' })).replace(/<[^>]+>/g, ' ');
  assert.match(flotte, /Le Colibri/);
  assert.doesNotMatch(flotte, /\d|PV|Mante/);
});

test('le journal du combat se range par round, et chaque conclusion garde sa ligne', async () => {
  const { jouer, journal } = await combat();
  await jouer(cmd(EP, 'suivant', { depuis_pas: 1 }));
  await jouer(cmd(EP, 'suivant', { depuis_pas: 2 }));
  await jouer(cmd(EP, 'devoir', { vaisseau: COLIBRI }, { pour: MINA }));
  // A gesture of the thread between two shots is of the round; what comes once the fight is over is not.
  await jouer({ sorte: 'table/fil:noter', forme: 1, donnees: { texte: 'Entre deux tirs' } });
  await jouer(G.finir(EP));
  await jouer({ sorte: 'table/fil:noter', forme: 1, donnees: { texte: 'Plus tard' } });
  const j = await journal();
  const rounds = G.roundsDe(j, EP);
  assert.deepEqual([...new Set(rounds.values())], ['Préparation', 'Round 1', 'Round 2', 'Après le combat']);
  const deLaNote = (texte: string) => rounds.get(j.lignes.find((l) => 'entree' in l && (l.entree.donnees as { texte?: string }).texte === texte)!.rang);
  assert.deepEqual([deLaNote('Entre deux tirs'), deLaNote('Plus tard')], ['Round 2', 'Après le combat']);
});

test('aucune couleur hors de la palette, aucune adresse, aucun nom de la séance d’exemple dans le code', () => {
  const css = readFileSync(new URL('./espace.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  // Named one by one, so that the reach of this test is read.
  const SOURCES = {
    'lecture.ts': readFileSync(new URL('./lecture.ts', import.meta.url), 'utf8'),
    'gestes.ts': readFileSync(new URL('./gestes.ts', import.meta.url), 'utf8'),
    'memoire.ts': readFileSync(new URL('./memoire.ts', import.meta.url), 'utf8'),
    'combat.tsx': readFileSync(new URL('./combat.tsx', import.meta.url), 'utf8'),
    'reglement.tsx': readFileSync(new URL('./reglement.tsx', import.meta.url), 'utf8'),
    'panneaux.tsx': readFileSync(new URL('./panneaux.tsx', import.meta.url), 'utf8'),
    'preparer.tsx': readFileSync(new URL('./preparer.tsx', import.meta.url), 'utf8'),
    'vaisseaux.tsx': readFileSync(new URL('./vaisseaux.tsx', import.meta.url), 'utf8'),
    'vue-joueurs.tsx': readFileSync(new URL('./vue-joueurs.tsx', import.meta.url), 'utf8'),
  };
  for (const [f, code] of Object.entries(SOURCES)) assert.doesNotMatch(code, /\/api\/|fetch\(|EventSource|Colibri|Mante|Butor|Ilse|Dorian/, f);
});
