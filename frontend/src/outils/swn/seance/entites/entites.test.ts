// The characters, the NPCs and the ships of the example session, played for real by the engine of the page: what is read of
// them, what each sheet draws (rendered on the server), and what each gesture WRITES then takes back. The touch itself and
// the measures are tried in a browser (`entites-dom.test.ts`).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createServer } from 'vite';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import type { EtatPj } from '../../../../../../src/outils/swn/seance/pj';
import type { EtatPnj } from '../../../../../../src/outils/swn/seance/pnj';
import type { EtatVaisseau } from '../../../../../../src/outils/swn/seance/vaisseau';
import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import type { AccesSeance, EtatAcces } from '../../../table/seance/donnees/port';
import type { MondeLu } from './monde';

const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const { MemoryRouter } = await import('react-router-dom');
const vite = await createServer({
  configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname,
  server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
});
test.after(() => vite.close());
const charger = async <T>(chemin: string): Promise<T> => (await vite.ssrLoadModule(chemin)) as T;
const L = await charger<typeof import('./lecture')>('./lecture.ts');
const { gestesDe, surEntite, surFil } = await charger<typeof import('./gestes')>('./gestes.ts');
const { memoireDe } = await charger<typeof import('./memoire')>('./memoire.ts');
const { accesEssai, CONTEXTE_ESSAI } = await charger<typeof import('./essai-entites')>('./essai-entites.ts');
const { allonger, derniersJets, JOURNAL_VIDE } = await charger<typeof import('../../../table/seance/journal/lecture')>('../../../table/seance/journal/lecture.ts');
const { FournisseurMonde } = await charger<typeof import('./monde')>('./monde.tsx');
const { ContexteCoquille } = await charger<typeof import('../../../table/seance/coquille/etat')>('../../../table/seance/coquille/etat.ts');
const { FournisseurSeanceTenue, tenueFixe } = await charger<typeof import('../../../table/seance/donnees/contexte')>('../../../table/seance/donnees/contexte.tsx');
const { lirePartOutil } = await charger<typeof import('../../../table/seance/donnees/part-outil')>('../../../table/seance/donnees/part-outil.ts');
const Personnages = (await charger<typeof import('./personnages')>('./personnages.tsx')).default;
const PANNEAUX = {
  'swn/pj': (await charger<typeof import('./fiche-pj')>('./fiche-pj.tsx')).default, 'swn/pnj': (await charger<typeof import('./fiche-pnj')>('./fiche-pnj.tsx')).default,
  'swn/vaisseau': (await charger<typeof import('./fiche-vaisseau')>('./fiche-vaisseau.tsx')).default,
};

const [ILSE, DORIAN, MINA, RHEA, GARDES, COLIBRI, MANTE] = ['pj.ilse-varn', 'pj.dorian-hale', 'pj.mina-ostrow', 'pnj.rhea-maddox', 'embuscade-au-relais.gardes', 'vaisseau.le-colibri', 'vaisseau.la-mante'];

const lancer = (scene: string): CommandeEnvoyee => surFil('lancer', { scene, mise_en_place: 'tout' });
async function ouvrir(scene = 'relais'): Promise<AccesSeance> {
  const acces = accesEssai(S.paquet, S.bail);
  await acces.commander([lancer(scene)]);
  return acces;
}
const etat = async <E>(a: AccesSeance, qui: string): Promise<E> => (await a.lireEtats([`entite:${qui}`]))[`entite:${qui}`]!.etat as E;
async function mondeDe(a: AccesSeance, plus: Partial<MondeLu> = {}): Promise<MondeLu> {
  const [preparation, fil, etats] = await Promise.all([a.lirePreparation(), a.lireFil(), a.lireEtats()]);
  return { fil: fil.etat, preparation, etats, ctx: CONTEXTE_ESSAI, catalogue: 'pret', pret: true, ...plus };
}
/** The part, or the panel of one entity, on what the access holds now. `lien`: the state the access says it is in. */
async function rendre(acces: AccesSeance, quoi: { ouverte?: string | null; panneau?: string; montrable?: boolean; monde?: Partial<MondeLu>; lien?: EtatAcces } = {}): Promise<string> {
  const a: AccesSeance = quoi.lien ? { ...acces, etat: () => quoi.lien! } : acces;
  const [seance, preparation, fil, monde] = await Promise.all([a.lireSeance(), a.lirePreparation(), a.lireFil(), mondeDe(a, quoi.monde)]);
  if (quoi.ouverte !== undefined) memoireDe(a).changer({ ouverte: quoi.ouverte });
  const coquille = { onglet: 'personnages', onglets: ['notes', 'personnages'], allerA: () => {}, panneau: null, ouvrir: () => {}, fermer: () => {}, montrable: quoi.montrable ?? false, rendreMontrable: () => {} };
  const document = quoi.panneau === undefined ? null : monde.etats[`entite:${quoi.panneau}`]!;
  const dedans = document ? h(PANNEAUX[document.module as keyof typeof PANNEAUX], { espace: `entite:${quoi.panneau}`, document }) : h(Personnages);
  return renderToStaticMarkup(h(MemoryRouter, null, h(FournisseurSeanceTenue, { tenue: tenueFixe({ etat: 'ouverte', acces: a, seance, preparation, fil }) }, h(ContexteCoquille.Provider, { value: coquille as never }, h(FournisseurMonde, { monde, children: dedans })))));
}
/** The files of this folder, tests apart: named one by one, so that the reach of this test is read. */
const SOURCES: [string, string][] = [
  ['commun.tsx', readFileSync(new URL('./commun.tsx', import.meta.url), 'utf8')],
  ['entites.css', readFileSync(new URL('./entites.css', import.meta.url), 'utf8')],
  ['essai-entites.ts', readFileSync(new URL('./essai-entites.ts', import.meta.url), 'utf8')],
  ['fiche-pj.tsx', readFileSync(new URL('./fiche-pj.tsx', import.meta.url), 'utf8')],
  ['fiche-pnj.tsx', readFileSync(new URL('./fiche-pnj.tsx', import.meta.url), 'utf8')],
  ['fiche-vaisseau.tsx', readFileSync(new URL('./fiche-vaisseau.tsx', import.meta.url), 'utf8')],
  ['regler-vaisseau.tsx', readFileSync(new URL('./regler-vaisseau.tsx', import.meta.url), 'utf8')],
  ['galerie.tsx', readFileSync(new URL('./galerie.tsx', import.meta.url), 'utf8')],
  ['gestes.ts', readFileSync(new URL('./gestes.ts', import.meta.url), 'utf8')],
  ['inventaire.tsx', readFileSync(new URL('./inventaire.tsx', import.meta.url), 'utf8')],
  ['lecture.ts', readFileSync(new URL('./lecture.ts', import.meta.url), 'utf8')],
  ['memoire.ts', readFileSync(new URL('./memoire.ts', import.meta.url), 'utf8')],
  ['monde.tsx', readFileSync(new URL('./monde.tsx', import.meta.url), 'utf8')],
  ['personnages.tsx', readFileSync(new URL('./personnages.tsx', import.meta.url), 'utf8')],
  ['bord.tsx', readFileSync(new URL('./bord.tsx', import.meta.url), 'utf8')],
  ['postes-inconnus.tsx', readFileSync(new URL('./postes-inconnus.tsx', import.meta.url), 'utf8')],
  ['vaisseau.css', readFileSync(new URL('./vaisseau.css', import.meta.url), 'utf8')],
  ['propres.tsx', readFileSync(new URL('./propres.tsx', import.meta.url), 'utf8')],
];
const mots = (html: string): string => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, '\'').replace(/\s+/g, ' ').trim();

// ───────────────────────────────────────────────────────────── what is read

test('qui est là : les joueurs, ceux de la scène en cours, les autres ; un hôte sans chiffres compte aussi', async () => {
  const a = await ouvrir('quai');
  const quai = L.gensDe(await mondeDe(a));
  assert.deepEqual(quai.joueurs.map((x) => x.nom), ['Ilse Varn', 'Dorian Hale', 'Mina Ostrow', 'Teo Brandt']);
  assert.deepEqual(quai.ici.map((x) => [x.nom, x.role, x.genre]), [['Osric Tallow', 'Chef de quai', 'hote']]);
  assert.deepEqual(quai.ailleurs.map((x) => x.nom).sort(), ['Gardes du relais', 'Garrick Pell', 'Rhea Maddox']);
  await a.commander([lancer('relais')]);
  const relais = L.gensDe(await mondeDe(a));
  // The squad by its episode, its chief by the notes too: each one once.
  assert.deepEqual(relais.ici.map((x) => x.cle).sort(), [GARDES, RHEA]);
  assert.equal(relais.ici.find((x) => x.cle === RHEA)!.role, 'Tient le relais');
});

test('chercher un nom : sans accent ni casse, dans le nom et dans le rôle ; rien de trouvé se dit', async () => {
  const a = await ouvrir('quai');
  const gens = L.gensDe(await mondeDe(a));
  const trouves = (m: string) => L.toutLeMonde(L.chercher(gens, m)).map((x) => x.nom);
  assert.deepEqual(trouves('ÍLSE'), ['Ilse Varn']);
  assert.deepEqual(trouves('chef de'), ['Osric Tallow']);
  assert.equal(trouves('  ').length, L.toutLeMonde(gens).length);
  memoireDe(a).changer({ recherche: 'zzz' });
  assert.match(mots(await rendre(a)), /Personne ne s’appelle « zzz »\. Tout revoir/);
});

test('d’une personne à l’autre : le ruban fait le tour, dans les deux sens', () => {
  const tous = [{ cle: 'a' }, { cle: 'b' }, { cle: 'c' }];
  assert.deepEqual([L.voisin(tous, 'c', 1), L.voisin(tous, 'a', -1), L.voisin(tous, 'b', 1), L.voisin(tous, 'x', 1)], ['a', 'c', 'c', 'x']);
});

// ───────────────────────────────────────────────────────────── what is drawn

test('les points de vie sont une case, jamais une jauge : galerie, fiche d’un joueur, d’un PNJ, d’un vaisseau', async () => {
  const a = await ouvrir();
  for (const html of [await rendre(a, { ouverte: null }), await rendre(a, { ouverte: ILSE }), await rendre(a, { ouverte: RHEA }), await rendre(a, { ouverte: GARDES }), await rendre(a, { panneau: COLIBRI })]) {
    assert.doesNotMatch(html, /<(progress|meter)|role="(progressbar|meter)"/);
    // The only gauges are those a counter of the preparation asks for; none is about hit points.
    for (const [jauge] of html.matchAll(/<span class="ts-jauge">.*?<\/span><\/button><\/span>/g)) assert.doesNotMatch(jauge, /PV|vie|coque/i);
    assert.match(html, /<input class="compteur-saisie"[^>]* aria-label="(PV|Coque)[^"]*"/);
  }
  assert.match(await rendre(a, { ouverte: ILSE }), /PV d’Ilse Varn/);
  assert.equal((await rendre(a, { ouverte: GARDES })).match(/<input[^>]*aria-label="PV de Gardes du relais, n° \d"/g)!.length, 4);
});

test('la fiche d’un joueur : ses chiffres sont ceux du calcul des personnages sur l’état de la séance', async () => {
  const a = await ouvrir();
  const t = mots(await rendre(a, { ouverte: DORIAN }));
  const fiche = L.ficheDe(await etat<EtatPj>(a, DORIAN), CONTEXTE_ESSAI)!;
  for (const m of ['Dorian Hale', 'Guerrier, niveau 2', 'Le Colibri', 'Artillerie', 'Fusil d’assaut', 'Dextérité', 'Toute autre', 'Sur soi', 'Dans le sac', 'À bord', 'Toucher quand même', `Déplacement : ${fiche.enc.mouvement} m`]) assert.ok(t.includes(m), m);
  assert.ok(t.includes(`${fiche.armes[0].nom} ${L.signe(fiche.armes[0].toucher)} ${fiche.armes[0].degats}`), t);
  assert.doesNotMatch(t, /réussi|échec|Pouvoirs psy/i);
  // More than three powers are folded.
  const mina = mots(await rendre(a, { ouverte: MINA }));
  assert.match(mina, /Effort dépensé reste \d sur \d/);
  assert.match(mina, /Voir ses 4 pouvoirs/);
  assert.doesNotMatch(mina, /Contre-chant/);
});

test('ce que la séance ajoute à quelqu’un : son compteur et son rappel, au MJ seul ; rien de prévu, pas de bloc', async () => {
  const a = await ouvrir();
  assert.match(mots(await rendre(a, { ouverte: ILSE })), /Propre à la séance · La balise muette MJ seul.*Réserve d’air 1d6.*Sa dette Le créancier/);
  await a.commander([lancer('quai')]);
  // The reserve of air belongs to the other scene.
  assert.doesNotMatch(mots(await rendre(a, { ouverte: DORIAN })), /Propre à la séance|Réserve d’air/);
});

test('sans catalogue, la fiche dit ce qu’elle ne peut pas calculer et garde ce qui se règle', async () => {
  const a = await ouvrir();
  const html = await rendre(a, { ouverte: MINA, monde: { ctx: null, catalogue: 'absent' } });
  assert.match(mots(html), /ne se calcule pas ici/);
  assert.match(html, /PV de Mina Ostrow/);
  assert.match(mots(html), /Effort dépensé/);
  assert.doesNotMatch(mots(html), /niveau \d|NaN|undefined/);
});

test('la fiche d’un PNJ : ses chiffres, ce qu’il révèle, comment le jouer ; sans statistiques ni notes, une ligne le dit', async () => {
  const a = await ouvrir();
  const rhea = mots(await rendre(a, { ouverte: RHEA }));
  for (const m of ['Tient le relais', 'Montrer le portrait', 'En combat', 'Écran de ceinture', 'Pistolet court × 2', 'À révéler', 'La balise est coupée d’ici', 'Négoce, 9', 'L’interpréter', 'Sèche, sans hausser le ton.', 'Pourquoi couper la balise ?', 'À ne pas dire', 'Sang-froid']) assert.ok(rhea.includes(m), m);
  assert.match(mots(await rendre(a, { ouverte: GARDES })), /La préparation ne dit rien de plus/);
  const osric = await rendre(a, { ouverte: 'fiche:osric-tallow' });
  assert.match(mots(osric), /Aucune statistique de combat/);
  assert.match(osric, /<img src=/);
  // No picture: the initials, and nothing to show.
  const pell = await rendre(a, { ouverte: 'fiche:garrick-pell' });
  assert.match(mots(pell), /GP/);
  assert.doesNotMatch(mots(pell), /Montrer le portrait/);
});

test('la fiche d’un vaisseau : coque en case, systèmes, équipage par poste, ou réglé d’un bloc', async () => {
  const a = await ouvrir();
  const colibri = mots(await rendre(a, { panneau: COLIBRI }));
  for (const m of ['Le Colibri', 'Frégate', 'PV sur 20', 'Canon jumelé', 'Moteurs', 'Baie de soin', 'Ilse Varn Passerelle, Capitaine', 'Dorian Hale Artillerie']) assert.ok(colibri.includes(m), m);
  const mante = mots(await rendre(a, { panneau: MANTE }));
  for (const m of ['PC par tour', 'à ses jets de 2d6', 'Lance à ions +5 · 3d6']) assert.ok(mante.includes(m), `${m} : ${mante}`);
});

test('tablette tournée vers les joueurs : la CA et les PV de chacun, − et + ; ni PNJ, ni fiche, ni note ; les panneaux ne rendent rien', async () => {
  const a = await ouvrir();
  const joueurs = ['Ilse Varn', 'Dorian Hale', 'Mina Ostrow', 'Teo Brandt'];
  for (const ouverte of [null, ILSE, RHEA]) {
    const html = await rendre(a, { ouverte, montrable: true });
    assert.match(mots(html), /^Les joueurs/);
    for (const cle of [ILSE, DORIAN]) {
      const e = await etat<EtatPj>(a, cle);
      assert.ok(mots(html).includes(`CA ${L.ficheDe(e, CONTEXTE_ESSAI)!.ca} ${cle === ILSE ? 'Ilse Varn' : 'Dorian Hale'} Le Colibri ${e.jeu.pv_actuels} PV`), mots(html));
    }
    assert.doesNotMatch(mots(html), /Rhea|Gardes|Osric|Pell|MJ|Sa dette|Réserve d’air|Fiche complète/);
    // The only keys are − and +, two for each character; nothing is typed, nothing opens.
    assert.deepEqual([...html.matchAll(/<button[^>]*aria-label="([^"]*)"/g)].map((m) => m[1]), joueurs.flatMap((n) => [`Retirer un : PV ${deNom(n)}`, `Ajouter un : PV ${deNom(n)}`]));
    assert.equal(html.match(/<button/g)!.length, 8);
    assert.doesNotMatch(html, /<input|<a |Ouvrir la fiche/);
  }
  // Without the catalogue the armour class is unknown: it is left out, the hit points stay.
  const sans = await rendre(a, { montrable: true, monde: { ctx: null, catalogue: 'absent' } });
  assert.doesNotMatch(mots(sans), /CA|NaN|undefined/);
  assert.match(sans, /Retirer un : PV d’Ilse Varn/);
  for (const panneau of [ILSE, RHEA, COLIBRI]) assert.equal(await rendre(a, { panneau, montrable: true }), '');
});

test('tablette tournée vers les joueurs : un geste refusé sur un personnage se dit, un refus sur un PNJ jamais', async () => {
  const a = await ouvrir();
  const g = gestesDe(a);
  await g.faire('x', surEntite('swn/pnj', 'pv', RHEA, { membre: 'inconnu', delta: -1 }));
  assert.ok(memoireDe(a).lire().avis!.echec);
  assert.match(await rendre(a), /role="alert"/);
  assert.doesNotMatch(await rendre(a, { montrable: true }), /role="alert"/);
  await g.faire('x', surEntite('swn/pj', 'usage', ILSE, { capacite: 'zzz', fait: 'zzz' }));
  assert.ok(memoireDe(a).lire().avis!.echec);
  assert.match(await rendre(a, { montrable: true }), /role="alert"/);
});

test('« Fiche complète » : ouverte en ligne ; éteinte avec sa raison sans connexion et dans l’app ; jamais sur un PNJ', async () => {
  const a = await ouvrir();
  const lien = async (l?: EtatAcces, ou: { ouverte?: string; panneau?: string } = { ouverte: ILSE }): Promise<string[]> =>
    [...(await rendre(a, { ...ou, ...(l ? { lien: l } : {}) })).matchAll(/<button[^>]*role="link"[^>]*>.*?<\/button>/g)].map(([x]) => `${/ disabled=""/.test(x) ? 'éteint' : 'actif'} : ${mots(x)}`);
  for (const connexion of ['connexion', 'direct', 'sondage'] as const) assert.deepEqual(await lien({ mode: 'serveur', connexion }), ['actif : Fiche complète']);
  assert.deepEqual(await lien({ mode: 'serveur', connexion: 'perdue' }), ['éteint : Fiche complète Connexion perdue']);
  assert.deepEqual(await lien(), ['éteint : Fiche complète Sur le site, en ligne']);
  assert.deepEqual(await lien({ mode: 'serveur', connexion: 'direct' }, { panneau: ILSE }), ['actif : Fiche complète']);
  assert.deepEqual(await lien({ mode: 'serveur', connexion: 'direct' }, { ouverte: RHEA }), []);
});

test('à zéro : portrait éteint et « Hors de combat », partout ; un point rendu, la mention part', async () => {
  const a = await ouvrir();
  const g = gestesDe(a);
  await g.faire('x', surEntite('swn/pj', 'pv', ILSE, { delta: -99 }));
  for (const ouverte of [null, ILSE]) {
    const html = await rendre(a, { ouverte });
    assert.match(mots(html), /Hors de combat/);
    assert.match(html, /ts-eteint/);
  }
  await g.faire('x', surEntite('swn/pj', 'pv', ILSE, { delta: 1 }));
  assert.doesNotMatch(mots(await rendre(a, { ouverte: ILSE })), /Hors de combat/);
  // The squad of the example has fled: it alone still says it.
  assert.equal(mots(await rendre(a, { ouverte: null })).match(/Hors de combat/g)!.length, 1);
});

// ───────────────────────────────────────────────────────────── what is written, and taken back

/** Every command these screens send, on the example: none is left out of « everything is taken back ». */
const GESTES: [string, string, CommandeEnvoyee][] = [
  ['PV d’un joueur', ILSE, surEntite('swn/pj', 'pv', ILSE, { delta: -3 })],
  ['tension', ILSE, surEntite('swn/pj', 'tension', ILSE, { delta: 1 })],
  ['Effort de la scène', MINA, surEntite('swn/pj', 'effort', MINA, { duree: 'scene', delta: 1 })],
  ['capacité de classe', ILSE, surEntite('swn/pj', 'usage', ILSE, { capacite: 'relance-competence', fait: true })],
  ['charges', MINA, surEntite('swn/pj', 'charges', MINA, { ligne: '1', delta: -1 })],
  ['quantité', DORIAN, surEntite('swn/pj', 'objet_quantite', DORIAN, { ligne: '2', delta: -1 })],
  ['déplacer tout', DORIAN, surEntite('swn/pj', 'objet_deplacer', DORIAN, { ligne: '1', vers: 'bord' })],
  ['déplacer une partie', DORIAN, surEntite('swn/pj', 'objet_deplacer', DORIAN, { ligne: '2', vers: 'range', n: 1 })],
  ['ajouter du catalogue', ILSE, surEntite('swn/pj', 'objet_ajouter', ILSE, { id: 'corde', qte: 2, lieu: 'range' })],
  ['ajouter un nom libre', ILSE, surEntite('swn/pj', 'objet_ajouter', ILSE, { nom: 'Une clé rouillée', qte: 1, lieu: 'pret' })],
  ['retirer', ILSE, surEntite('swn/pj', 'objet_retirer', ILSE, { ligne: '3' })],
  ['crédits', ILSE, surEntite('swn/pj', 'credits', ILSE, { delta: -50 })],
  ['PV d’un PNJ', GARDES, surEntite('swn/pnj', 'pv', GARDES, { membre: 'm2', delta: -2 })],
  ['fuite', GARDES, surEntite('swn/pnj', 'fuite', GARDES, { membre: 'm1', en_fuite: true })],
  ['ressource', RHEA, surEntite('swn/pnj', 'ressource', RHEA, { cle: 'ecran', delta: 2 })],
  ['camp d’un PNJ', RHEA, surEntite('swn/pnj', 'camp', RHEA, { camp: 'neutre' })],
  ['coque', COLIBRI, surEntite('swn/vaisseau', 'pv', COLIBRI, { delta: -4 })],
  ['tout réparer', COLIBRI, surEntite('swn/vaisseau', 'reparer', COLIBRI, {})],
  ['système', COLIBRI, surEntite('swn/vaisseau', 'systeme', COLIBRI, { id: 'baie-de-soin', etat: 'desactive' })],
  ['moteurs', COLIBRI, surEntite('swn/vaisseau', 'systeme', COLIBRI, { id: 'moteurs', rang: 0 })],
  ['poste', COLIBRI, surEntite('swn/vaisseau', 'equipage', COLIBRI, { membre: DORIAN, poste: 'capitaine' })],
  ['poste libre', COLIBRI, surEntite('swn/vaisseau', 'poste_liberer', COLIBRI, { poste: 'comms' })],
  ['chiffres', MANTE, surEntite('swn/vaisseau', 'regler', MANTE, { ca: 16, vitesse: 2, armure: 6, pv_max: 28 })],
  ['arme changée', MANTE, surEntite('swn/vaisseau', 'arme_poser', MANTE, { id: 'lance-a-ions', nom: 'Lance lourde', degats: '4d6', perforant: 12, traits: ['peu_maniable'], bonus: 3 })],
  ['comme au départ', MANTE, surEntite('swn/vaisseau', 'comme_au_depart', MANTE, {})],
  ['arme mise de côté', MANTE, surEntite('swn/vaisseau', 'arme', MANTE, { id: 'lance-a-ions', garde: false })],
  ['camp d’un vaisseau', MANTE, surEntite('swn/vaisseau', 'camp', MANTE, { camp: 'neutre' })],
];
for (const [nom, qui, commande] of GESTES) {
  test(`tout se défait : ${nom}`, async () => {
    const a = await ouvrir();
    const g = gestesDe(a);
    // A first wound, so that a repair or a point given back changes something.
    if (nom === 'tout réparer') await g.faire('x', surEntite('swn/vaisseau', 'pv', COLIBRI, { delta: -4 }));
    if (nom === 'comme au départ') await g.faire('x', surEntite('swn/vaisseau', 'regler', MANTE, { ca: 18 }));
    const avant = await etat<unknown>(a, qui);
    assert.ok(await g.faire(nom, commande), memoireDe(a).lire().avis?.phrase);
    assert.notDeepEqual(await etat<unknown>(a, qui), avant);
    const { avis } = memoireDe(a).lire();
    assert.deepEqual([avis!.phrase, typeof avis!.cible], [nom, 'string']);
    await g.annuler(avis!.cible!, avis!.phrase);
    assert.deepEqual(await etat<unknown>(a, qui), avant);
    assert.deepEqual(memoireDe(a).lire().avis, { phrase: `Annulé : ${nom}`, cible: null });
  });
}

test('aucune commande envoyée par ces écrans n’échappe à l’essai « tout se défait »', () => {
  assert.deepEqual(SOURCES.map(([f]) => f).sort(), readdirSync(new URL('.', import.meta.url)).filter((f) => !f.endsWith('.test.ts')).sort());
  const sources = SOURCES.filter(([f]) => f.endsWith('.tsx')).map(([, texte]) => texte).join('\n');
  const envoyees = new Set([...[...sources.matchAll(/surEntite\('(swn\/\w+)', '(\w+)'/g)].map((m) => `${m[1]}:${m[2]}`), ...[...sources.matchAll(/envoyer\((?:`[^`]*`|'[^']*'|[^,]+)(?:\.\w+\([^)]*\))*, '(\w+)', \{/g)].map((m) => `swn/vaisseau:${m[1]}`),
    ...[...sources.matchAll(/envoyer\('(\w+)', /g)].map((m) => `swn/vaisseau:${m[1]}`)]);
  assert.ok(['regler', 'arme', 'arme_poser', 'comme_au_depart'].every((x) => envoyees.has(`swn/vaisseau:${x}`)));
  const essayees = new Set(GESTES.map(([, , c]) => c.sorte));
  // Giving all the Effort back at once is tried apart.
  assert.deepEqual([...envoyees].filter((s) => !essayees.has(s)), ['swn/pj:effort_rendre']);
});

test('l’Effort rendu d’un geste, le compteur de quelqu’un, l’état d’un usage hors de sa scène', async () => {
  const a = await ouvrir();
  const g = gestesDe(a);
  await g.faire('deux', surEntite('swn/pj', 'effort', MINA, { duree: 'jour', delta: 2 }));
  const avant = await etat<EtatPj>(a, MINA);
  await g.faire('rendre', surEntite('swn/pj', 'effort_rendre', MINA, { duree: 'jour' }));
  assert.equal((await etat<EtatPj>(a, MINA)).jeu.effort_engage.jour, 0);
  await g.annuler(memoireDe(a).lire().avis!.cible!, 'rendre');
  assert.deepEqual(await etat<EtatPj>(a, MINA), avant);

  await g.faire('air', surFil('compteur', { sur: 'air', delta: -1, participant: ILSE }));
  assert.equal(L.propresA(await mondeDe(a), ILSE).compteurs[0]!.valeur, 5);
  assert.equal(L.propresA(await mondeDe(a), DORIAN).compteurs[0]!.valeur, 6);

  await g.faire('capacité', surEntite('swn/pj', 'usage', ILSE, { capacite: 'relance-competence', fait: true }));
  assert.match(mots(await rendre(a, { ouverte: ILSE })), /Utilisée/);
  await a.commander([lancer('quai')]);
  assert.doesNotMatch(mots(await rendre(a, { ouverte: ILSE })), /Utilisée/);
});

test('deux touches rapides s’additionnent : chaque geste écrit une différence, jamais une valeur', async () => {
  const a = await ouvrir();
  const g = gestesDe(a);
  const avant = (await etat<EtatPj>(a, DORIAN)).jeu.pv_actuels;
  await Promise.all([g.faire('un', surEntite('swn/pj', 'pv', DORIAN, { delta: -1 })), g.faire('deux', surEntite('swn/pj', 'pv', DORIAN, { delta: -1 }))]);
  assert.equal((await etat<EtatPj>(a, DORIAN)).jeu.pv_actuels, avant - 2);
});

test('un jet montre ses dés sans verdict ; pour une compétence l’attribut s’ajoute après ; il s’annule', async () => {
  const a = await ouvrir();
  const g = gestesDe(a);
  await g.jeter({ participant: ILSE, nom: 'Ilse Varn' }, 'Conduite', 'comp', { genre: 'competence', competence: 'conduite' }, [{ id: 'DEX', mod: 1 }, { id: 'FOR', mod: 0 }]);
  const { jet } = memoireDe(a).lire();
  const [j] = jet!.jets;
  assert.equal(j!.total, j!.des.filter((d) => d.garde).reduce((s, d) => s + d.valeur, 1));
  assert.match(mots(await rendre(a, { ouverte: ILSE })), new RegExp(`Ilse Varn · Conduite.* ${j!.total} .*Avec quel attribut`));
  // Two touches at once write one attribute, not two.
  await Promise.all([g.completer('DEX'), g.completer('FOR')]);
  const html = mots(await rendre(a, { ouverte: ILSE }));
  assert.match(html, new RegExp(` ${j!.total! + 1} .*\\+1 DEX`));
  assert.doesNotMatch(html, /réussi|raté !|échec/i);
  // The journal says the same total as the sheet, whatever the choice; another one takes the place of the first.
  const auJournal = async () => derniersJets(allonger(JOURNAL_VIDE, (await a.lireJournal()).lignes))[0]!;
  assert.deepEqual([(await auJournal()).jet.total, (await auJournal()).nom], [j!.total! + 1, 'Ilse Varn : jet de Conduite']);
  await g.completer('FOR');
  assert.deepEqual([memoireDe(a).lire().jet!.attribut!.choisi!.id, (await auJournal()).jet.total, (await auJournal()).jet.sys!.attribut], ['FOR', j!.total, 'FOR']);
  await g.annuler(jet!.entree, jet!.nom);
  assert.equal(memoireDe(a).lire().jet, null);
  assert.notEqual((await auJournal())?.nom, 'Ilse Varn : jet de Conduite', 'annulé, le jet et son attribut ne comptent plus');
  // An attack gives its two rolls; a save, what it must reach.
  await g.jeter({ participant: DORIAN, nom: 'Dorian Hale' }, 'Fusil d’assaut', 'combat', { genre: 'attaque', arme: 'Fusil d’assaut' });
  assert.deepEqual(memoireDe(a).lire().jet!.jets.map((x) => x.cle), ['toucher', 'degats']);
  await g.jeter({ participant: DORIAN, nom: 'Dorian Hale' }, 'Sauvegarde physique', 'attr', { genre: 'sauvegarde', sauvegarde: 'physique' });
  assert.match(mots(await rendre(a, { ouverte: DORIAN })), /à atteindre : \d+/);
});

test('montrer un portrait le met seul à l’écran, et la même touche rend l’écran d’avant', async () => {
  const a = await ouvrir();
  const g = gestesDe(a);
  const avant = (await a.lireFil()).etat.ecran;
  await g.faire('montré', surFil('montrer', { vue: { genre: 'portrait', participant: RHEA } }));
  const html = await rendre(a, { ouverte: RHEA });
  assert.match(mots(html), /Remettre l’écran d’avant/);
  assert.match(html, /Rhea Maddox, montré aux joueurs/);
  await g.faire('remis', surFil('remettre_ecran', {}));
  assert.deepEqual((await a.lireFil()).etat.ecran.vue, avant.vue);
});

test('un refus et une panne se disent, et rien n’est à annuler', async () => {
  const a = await ouvrir();
  const g = gestesDe(a);
  assert.equal(await g.faire('x', surEntite('swn/pj', 'effort', ILSE, { duree: 'jour', delta: 9 })), null);
  assert.deepEqual(memoireDe(a).lire().avis, { phrase: 'Il ne reste que 0 point(s) d\'Effort.', cible: null, echec: true, espace: `entite:${ILSE}` });
  await gestesDe({ ...a, commander: () => Promise.reject(new Error('coupé')) }).faire('x', surFil('masquer', {}));
});

test('un PNJ et un vaisseau : l’écran absorbe d’abord, une coque à zéro se dit', async () => {
  const a = await ouvrir();
  const g = gestesDe(a);
  const avant = await etat<EtatPnj>(a, RHEA);
  await g.faire('x', surEntite('swn/pnj', 'pv', RHEA, { membre: 'm1', delta: -2 }));
  const apres = await etat<EtatPnj>(a, RHEA);
  assert.equal(avant.ressources.ecran!.reste + avant.membres.m1!.pv - 2, apres.ressources.ecran!.reste + apres.membres.m1!.pv);
  await g.faire('x', surEntite('swn/vaisseau', 'pv', COLIBRI, { delta: -99 }));
  assert.equal((await etat<EtatVaisseau>(a, COLIBRI)).coque.pv, 0);
  assert.match(mots(await rendre(a, { panneau: COLIBRI })), /Désemparé/);
});

// ───────────────────────────────────────────────────────────── the share of a tool

test('la part d’un outil : au site par son adresse, dans l’app par le paquet du pont ; une panne est une erreur d’accès', async () => {
  const demande = { univers: 3, seance: 'soir', outil: 'essai/outil', chemin: 'essai/catalogue' };
  const vus: string[] = [];
  const site = await lirePartOutil(demande, { pont: null, appeler: (async (m: string, c: string) => { vus.push(`${m} ${c}`); return { a: 1 }; }) as never });
  assert.deepEqual([site, vus], [{ source: 'site', part: { a: 1 } }, ['GET /api/univers/3/outils/essai/catalogue']]);
  await assert.rejects(lirePartOutil(demande, { pont: null, appeler: (() => Promise.reject({ statut: 404, code: 'introuvable', message: '' })) as never }), { name: 'ErreurAcces', code: 'introuvable' });

  const pont = (univers: number) => ({
    ecouter: () => () => {},
    envoyer: async (cle: string) => (cle === 'seances' ? { seances: [{ univers, seance: S.paquet.seance.cle, empreinte: S.paquet.empreinte }] } : { paquet: JSON.stringify(S.paquet) }),
  });
  const app = { univers: 3, seance: S.paquet.seance.cle, outil: 'swn/seance', chemin: '' };
  assert.deepEqual(await lirePartOutil(app, { pont: pont(3) as never }), { source: 'paquet', part: JSON.parse(JSON.stringify(S.paquet.contributions['swn/seance'])) });
  await assert.rejects(lirePartOutil({ ...app, outil: 'essai/absent' }, { pont: pont(3) as never }), { code: 'introuvable' });
  await assert.rejects(lirePartOutil(app, { pont: pont(4) as never }), { code: 'introuvable' });
});

// ───────────────────────────────────────────────────────────── the sources

test('la palette de la table et elle seule : aucune variable de la fiche de Personnages, aucune couleur, aucun texte sous 14 px', () => {
  const css = readFileSync(new URL('./entites.css', import.meta.url), 'utf8');
  const palette = readFileSync(new URL('../../../table/seance/ui/palette.css', import.meta.url), 'utf8') + readFileSync(new URL('../../../../ui/tokens.css', import.meta.url), 'utf8') + readFileSync(new URL('../../../table/seance/ui/ui.css', import.meta.url), 'utf8');
  for (const [f, source] of SOURCES) {
    assert.doesNotMatch(source, /--pj-/, f);
    assert.doesNotMatch(source.replace(/«[^»]*»/g, ''), /#[0-9a-f]{3,8}\b(?![^<]*>)|rgba?\(|hsla?\(/i, f);
  }
  for (const [, jeton] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(palette.includes(`${jeton}:`), jeton);
  assert.doesNotMatch(css, /--t-1[23]\b|font-size: \d/);
});
