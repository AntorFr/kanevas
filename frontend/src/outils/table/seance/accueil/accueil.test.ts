// The home of the app on the example session: one test at least per function of the home (resume, open another, picture, stop and
// players, screen plugged, music that goes on, download, first time, no session, damaged session), on a simulated bridge.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createServer } from 'vite';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import type { Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { EtatFil } from '../../../../../../src/outils/table/seance/types-fil';
import { accueilDuPont, type AccesAccueil, type EtatAccueil } from '../donnees/accueil';
import { schemaMessagePont, schemaSeancesReponse, type EvenementPont, type MessagePont, type PartieLocale, type Pont, type SeanceLocale } from '../donnees/contrat';
import type { EtatSortieSon, SortieSon } from '../donnees/port';
import type { OutilSeance, ReglesOutil } from '../modules';
import { descenteDite, etatDit, legendeDite } from './mots';
import { etatSurAppareil, imageAccueil, ouvrable, ranger, type SeanceAccueil } from './seance';

const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({
  configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
});
const { Accueil } = (await vite.ssrLoadModule('./accueil.tsx')) as typeof import('./accueil');
const { AccueilBranche, adresseDeJeu } = (await vite.ssrLoadModule('./ecran.tsx')) as typeof import('./ecran');
const { PanneauDescendre } = (await vite.ssrLoadModule('./descendre.tsx')) as typeof import('./descendre');
const { PanneauVolume } = (await vite.ssrLoadModule('./volume.tsx')) as typeof import('./volume');
test.after(() => vite.close());

const exemple = <T,>(nom: string): T => JSON.parse(readFileSync(`src/outils/table/seance/exemples/pont/${nom}.json`, 'utf8')) as T;
const [LOCALE, AUTRE] = schemaSeancesReponse.parse(exemple('reponses/seances')).seances as [SeanceLocale, SeanceLocale];
const PARTIE = exemple<{ partie: PartieLocale; etats: Record<string, string> }>('reponses/lire-partie');
const FIL = S.paquet.etats.fil!.etat as EtatFil;
const GENRE_PJ = S.paquet.participants.find((p) => p.cle === 'pj.ilse-varn')!.genre;
/** The game system as it says who the players play and by which rules, the only things the home reads. */
const OUTILS: OutilSeance[] = [{ outil: Object.keys(S.paquet.contributions)[0]!, modules: {}, regles: async () => ({ modules: () => S.paquet.modules.filter((m) => m.cle !== 'table/socle' && m.cle !== 'table/fil'), genresParticipant: [{ genre: GENRE_PJ, module: GENRE_PJ, libelle: '', joueurs: true }] }) as unknown as ReglesOutil }];
const paquetDe = (cle: string, titre: string, fil: Partial<EtatFil>): Paquet => ({
  ...S.paquet, seance: { ...S.paquet.seance, cle, titre }, etats: { ...S.paquet.etats, fil: { ...S.paquet.etats.fil!, etat: { ...FIL, ...fil } } },
});

interface App { pont: Pont; postes: MessagePont[]; dire(e: EvenementPont): void; oreilles: Set<unknown> }
/** An app that answers from its examples; `rendre` answers in its place, or refuses by a code. */
function app(rendre: Partial<Record<MessagePont['type'], (m: never) => unknown>> = {}): App {
  const postes: MessagePont[] = [];
  const oreilles = new Set<(e: EvenementPont) => void>();
  const reponses: Record<string, unknown> = {
    seances: { seances: [LOCALE] }, etat: { ...exemple<object>('reponses/etat'), reseau: true }, lire_paquet: { paquet: JSON.stringify(S.paquet) }, lire_partie: PARTIE,
    seances_serveur: exemple('reponses/seances-serveur'), descendre: exemple('reponses/descendre'),
  };
  return {
    postes, oreilles, dire: (e) => { for (const f of [...oreilles]) f(e); },
    pont: {
      ecouter: (f) => { oreilles.add(f); return () => void oreilles.delete(f); },
      envoyer: async (_cle, message) => {
        const m = schemaMessagePont.parse(message);
        postes.push(m);
        const r = rendre[m.type] ? (rendre[m.type] as (m: MessagePont) => unknown)(m) : reponses[m.type];
        if (r === undefined) throw new Error('non_pris_en_charge');
        return (await r) as never;
      },
    },
  };
}
const jusqua = (acces: AccesAccueil, vrai: (e: EtatAccueil) => boolean): Promise<EtatAccueil> => new Promise((ok) => {
  if (vrai(acces.etat())) return ok(acces.etat());
  const arreter = acces.abonner(() => { if (vrai(acces.etat())) { arreter(); ok(acces.etat()); } });
});
const lu = (a: App): Promise<{ acces: AccesAccueil; etat: EtatAccueil }> => { const acces = accueilDuPont(a.pont, OUTILS); return jusqua(acces, (e) => e.pret).then((etat) => ({ acces, etat })); };

const rien = (): void => {};
const SON: EtatSortieSon = {
  sons: [{ id: 'f', nom: 'Moteurs', lecture: 'fond', boucle: true, gainDb: 0, statut: 'joue' }, { id: 'm', nom: 'Thème des confins', lecture: 'musique', boucle: true, gainDb: 0, statut: 'joue' }],
  volumes: { general: 0.9, musique: 0.7, fond: 0.6, bruitage: 1 }, bloque: false, interrompu: false,
};
const ecran = (etat: EtatAccueil, plus = {}): string => renderToStaticMarkup(h(Accueil, {
  etat, son: SON, adresseMedia: (m: string) => `essai:${m}`, onOuvrir: rien, onRelire: rien, onOublierDescente: rien, ouvert: null, onPanneau: rien, ...plus,
}));
const pleines = (html: string): number => [...html.matchAll(/ts-principal/g)].length;

test('reprendre : la dernière séance en premier, avec son image, sa série, sa scène d’arrêt, ses joueurs et une seule touche pleine', async () => {
  const { acces, etat } = await lu(app());
  const { une } = ranger(etat.seances);
  assert.deepEqual([une!.titre, une!.serie, une!.arret, une!.etat], ['La balise muette', 'Les confins', { rang: 3, titre: 'Le sillage' }, 'prete']);
  assert.deepEqual(une!.joueurs.map((j) => j.nom), ['Ilse Varn', 'Dorian Hale', 'Mina Ostrow', 'Teo Brandt']);
  const html = ecran(etat);
  assert.match(html, /Les confins<\/span><h1>La balise muette<\/h1><p class="ts-accueil-ou">Arrêtée à : <b>Scène 3, Le sillage<\/b>/);
  assert.match(html, /Reprendre<\/button>/);
  assert.equal(pleines(html), 1);
  for (const nom of ['Ilse', 'Dorian', 'Mina', 'Teo']) assert.ok(html.includes(`</span>${nom}</li>`), nom);
  assert.ok(html.includes(`<img src="essai:${S.fichiers['champ-d-epaves']!.sha256}"`));
  // What the site has not received yet, and that it plays without a network, are said before one opens it.
  assert.match(html, /Prête hors ligne.*4 lignes à remonter/s);
  assert.equal(adresseDeJeu(une!), '/univers/7/outils/table/seance/balise-muette-1/jeu');
  acces.fermer();
});

test('l’image : la première de la scène atteinte, sinon de la séance, jamais une image marquée surprise', () => {
  const empreinte = (cle: string): string => S.fichiers[cle]!.sha256;
  assert.equal(imageAccueil(S.paquet, 'relais'), empreinte('relais-kestrel'));
  assert.equal(imageAccueil(S.paquet, null), empreinte('plan-du-quai'));
  const surprise = (...fichiers: string[]): Paquet => ({ ...S.paquet, elements: [...S.paquet.elements, ...fichiers.map((fichier, i) => ({ cle: `s${i}`, genre: 'image', section: null, position: 99 + i, forme: 1, version: 1, donnees: { fichier, titre: 'x', surprise: true } }))] });
  assert.equal(imageAccueil(surprise('relais-kestrel'), 'relais'), empreinte('plan-du-quai'));
  assert.notEqual(imageAccueil(surprise('plan-du-quai'), 'quai'), empreinte('salle-des-machines'), 'the example marks it as a surprise');
  assert.equal(imageAccueil({ ...S.paquet, scenes: [] }, null), null);
});

test('ouvrir une autre : une carte chacune, où elle s’est arrêtée, si elle se joue hors ligne ; une séance seulement descendue ne s’ouvre pas', async () => {
  const ancienne = paquetDe('ancienne', 'Une ancienne', { scene: 'quai', soirees: { 1: { ouverte_le: '2026-01-02T20:00:00.000Z', fermee_le: null } } });
  const jamais = paquetDe('escale-a-brume', 'Escale à Brume', { scene: null, soirees: {} });
  const locales = [{ ...AUTRE, empreinte: 'b'.repeat(32) }, { ...LOCALE, seance: 'ancienne', titre: 'Une ancienne', empreinte: 'a'.repeat(32), partie: null, medias: { attendus: 9, presents: 7 } }, LOCALE];
  const { acces, etat } = await lu(app({
    seances: () => ({ seances: locales }), lire_paquet: (m: { empreinte: string }) => ({ paquet: JSON.stringify(m.empreinte.startsWith('a') ? ancienne : m.empreinte.startsWith('b') ? jamais : S.paquet) }),
  }));
  const { une, autres } = ranger(etat.seances);
  assert.equal(une!.titre, 'La balise muette', 'the one played last goes first, not the one that came down last');
  assert.deepEqual(autres.map((s) => [s.titre, legendeDite(s), etatDit(s), ouvrable(s)]), [
    ['Une ancienne', 'Arrêtée à : Scène 1, Le quai 9', 'Il manque 2 fichiers', true], ['Escale à Brume', 'Pas encore ouverte', 'À emporter pour jouer', false],
  ]);
  const html = ecran(etat);
  assert.match(html, /Les autres séances/);
  assert.equal([...html.matchAll(/ts-accueil-carte"/g)].length, 2);
  assert.match(html, /<button type="button" disabled="" class="ts-touche ts-accueil-carte">.*Escale à Brume/s);
  assert.equal(pleines(html), 1);
  acces.fermer();
});

test('où en est une séance sur l’appareil : son bail, puis ses fichiers', () => {
  const partie = (statut_bail: PartieLocale['statut_bail']): PartieLocale => ({ ...PARTIE.partie, statut_bail });
  assert.deepEqual([
    etatSurAppareil({ ...LOCALE, bail: null }, null), etatSurAppareil(LOCALE, null), etatSurAppareil(LOCALE, partie('actif')), etatSurAppareil({ ...LOCALE, medias: { attendus: 3, presents: 1 } }, partie('actif')),
    etatSurAppareil(LOCALE, partie('fin_demandee')), etatSurAppareil(LOCALE, partie('rendu')), etatSurAppareil(LOCALE, partie('rompu')),
  ], ['a_emporter', 'prete', 'prete', 'incomplete', 'remontee', 'rendue', 'rendue']);
});

test('l’écran des joueurs, branché ou non, se voit et suit le câble', async () => {
  const a = app();
  const { acces, etat } = await lu(a);
  assert.match(ecran(etat), /ts-sens-table.*Écran joueurs branché/s);
  a.dire(exemple('evenements/ecran--debranche'));
  assert.match(ecran(acces.etat()), /Écran joueurs débranché/);
  acces.fermer();
  assert.equal(a.oreilles.size, 0);
});

test('la musique continue à l’accueil : la touche la nomme, le volume se règle, et l’accueil n’arrête ni ne lance rien de lui-même', async () => {
  const ordres: string[] = [];
  const noter = (nom: string) => async (...args: unknown[]): Promise<void> => { ordres.push(`${nom} ${args.join(' ')}`.trim()); };
  const sortie = { etat: () => SON, abonner: () => rien, demarrer: noter('demarrer'), arreter: noter('arreter'), reglerGain: noter('gain'), toutCouper: noter('couper'), reglerVolume: noter('volume'), activer: noter('activer') } as unknown as SortieSon;
  const a = app();
  const { acces, etat } = await lu(a);
  const html = renderToStaticMarkup(h(AccueilBranche, { acces, sortie, onOuvrir: rien }));
  assert.match(html, /aria-label="Son et volume : Thème des confins"/);
  assert.deepEqual(ordres, []);
  assert.ok(a.postes.every((m) => m.type !== 'son'));
  const panneau = renderToStaticMarkup(h(PanneauVolume, { etat: SON, sortie, onFermer: rien }));
  for (const nom of ['Général', 'Musique', 'Fonds', 'Bruitages']) assert.ok(panneau.includes(`aria-label="Baisser : ${nom}"`), nom);
  assert.match(panneau, /<b>Musique<\/b><small>Thème des confins<\/small>/);
  assert.match(renderToStaticMarkup(h(PanneauVolume, { etat: { ...SON, sons: [] }, sortie, onFermer: rien })), /disabled="".*Tout couper<\/span><small>Rien ne joue/s);
  assert.match(ecran(etat, { son: { ...SON, sons: [] } }), /aria-label="Son et volume : Son"/);
  assert.doesNotMatch(ecran(etat, { son: null }), /Son et volume/);
  acces.fermer();
});

test('descendre une séance : la liste du site sans celles d’ici, la progression, puis la séance relue ; un refus est dit', async () => {
  const site = exemple<{ reponse: string }>('reponses/seances-serveur');
  const lues = JSON.parse(site.reponse) as { seances: { cle: string; titre: string }[] };
  lues.seances.push({ ...lues.seances[0]!, cle: 'le-convoi', titre: 'Le convoi' });
  const a = app({ seances_serveur: () => ({ reponse: JSON.stringify({ ...lues, curseur: null }) }) });
  const { acces } = await lu(a);
  const offertes = await acces.offertes();
  assert.ok(offertes.some((s) => s.seance === 'le-convoi') && !offertes.some((s) => s.seance === LOCALE.seance));
  assert.match(renderToStaticMarkup(h(PanneauDescendre, { offre: { seances: offertes }, descente: null, onDescendre: rien, onRedemander: rien, onFermer: rien })), /aria-label="Descendre : Le convoi"/);

  const convoi = offertes.find((s) => s.seance === 'le-convoi')!;
  await acces.descendre(convoi);
  await acces.descendre(convoi);
  assert.equal(a.postes.filter((m) => m.type === 'descendre').length, 1, 'one download at a time');
  const { suivi } = exemple<{ suivi: string }>('reponses/descendre');
  const pas = { ...exemple<EvenementPont & { type: 'progression' }>('evenements/progression'), geste: 'descendre' as const, suivi };
  a.dire({ ...pas, suivi: 'autre', fait: 1 });
  assert.equal(acces.etat().descente!.fait, 0, 'the steps of another gesture are not ours');
  a.dire(pas);
  assert.equal(descenteDite(acces.etat().descente!), 'Les images et les sons : 5,0 sur 11 Mo');
  const html = ecran(acces.etat());
  assert.match(html, /disabled="".*Descente en cours<\/button>/s);
  assert.match(html, /« Le convoi »<\/b> descend\. Les images et les sons : 5,0 sur 11 Mo/);
  const avant = a.postes.filter((m) => m.type === 'seances').length;
  a.dire({ ...pas, fini: true, refus: 'place_insuffisante' });
  assert.match(ecran(acces.etat()), /role="alert".*« Le convoi »<\/b> n’est pas descendue : il n’y a pas assez de place/s);
  assert.equal(a.postes.filter((m) => m.type === 'seances').length, avant + 1, 'what the device holds is read again');
  acces.oublierDescente();
  assert.equal(acces.etat().descente, null);
  acces.fermer();

  const sans = await lu(app({ descendre: () => { throw new Error('hors_reseau'); }, etat: () => ({ ...exemple<object>('reponses/etat'), reseau: false }) }));
  assert.match(ecran(sans.etat), /disabled="".*Descendre une séance<\/span><small>Pas de réseau/s);
  await sans.acces.descendre(convoi);
  assert.deepEqual([sans.acces.etat().descente!.fini, sans.acces.etat().descente!.refus], [true, 'hors_reseau']);
  sans.acces.fermer();
});

test('une descente dont la fin s’est perdue pendant la veille se termine à la reprise', async () => {
  let locales = [LOCALE];
  const a = app({ seances: () => ({ seances: locales }) });
  const { acces } = await lu(a);
  await acces.descendre({ univers: 7, seance: AUTRE.seance, titre: AUTRE.titre, serie: '' });
  locales = [{ ...AUTRE, medias: { attendus: 9, presents: 9 } }, LOCALE];
  a.dire(exemple('evenements/reprise'));
  assert.deepEqual((await jusqua(acces, (e) => e.descente?.fini === true)).descente!.refus, null);
  acces.fermer();
});

test('première fois : aucune séance jouée, toutes sont proposées à égalité, sans touche pleine', async () => {
  const neuve = paquetDe('neuve', 'Neuve', { scene: null, soirees: {} });
  const { acces, etat } = await lu(app({ seances: () => ({ seances: [{ ...LOCALE, partie: null }] }), lire_paquet: () => ({ paquet: JSON.stringify(neuve) }) }));
  const html = ecran(etat);
  assert.match(html, /<h1>Quelle séance \?<\/h1>/);
  assert.match(html, /Pas encore ouverte/);
  assert.equal(pleines(html), 0);
  assert.doesNotMatch(html, /Reprendre|Les autres séances/);
  acces.fermer();
});

test('aucune séance : l’écran dit d’où elles viennent, et sa seule touche en descend une', async () => {
  const { acces, etat } = await lu(app({ seances: () => ({ seances: [] }) }));
  const html = ecran(etat);
  assert.match(html, /<h1>Aucune séance sur cet appareil<\/h1>/);
  assert.equal(pleines(html), 1);
  assert.equal([...html.matchAll(/Descendre une séance/g)].length, 1);
  acces.fermer();
});

test('une séance descendue de nouveau reste celle qu’on joue : le paquet qui a le bail passe devant le plus récent', async () => {
  const recente: SeanceLocale = { ...LOCALE, empreinte: 'd'.repeat(32), descendu_le: '2027-03-07T09:00:00.000Z', bail: null, partie: null };
  const a = app({ seances: () => ({ seances: [recente, LOCALE] }) });
  const { acces, etat } = await lu(a);
  assert.deepEqual(etat.seances.map((s) => [s.titre, s.etat, s.aRemonter]), [['La balise muette', 'prete', 4]], 'une seule carte, et la bonne');
  acces.fermer();
  // Given back and wholly brought up, the package it left behind no longer hides the one that came down after.
  const rendue = { ...PARTIE, partie: { ...PARTIE.partie, statut_bail: 'rendu', a_remonter: 0 } };
  const apres = await lu(app({ seances: () => ({ seances: [recente, LOCALE] }), lire_partie: () => rendue }));
  assert.deepEqual(apres.etat.seances.map((s) => s.etat), ['a_emporter']);
  apres.acces.fermer();
});

test('emporter et rapporter s’ouvrent depuis l’accueil ; une séance seulement descendue y mène au lieu de rester muette', async () => {
  const { acces, etat } = await lu(app({ seances: () => ({ seances: [LOCALE, AUTRE] }), lire_paquet: (m: { empreinte: string }) => ({ paquet: JSON.stringify(m.empreinte === LOCALE.empreinte ? S.paquet : paquetDe('escale-a-brume', 'Escale à Brume', { scene: null, soirees: {} })) }) }));
  assert.doesNotMatch(ecran(etat), /Emporter, rapporter/, 'only where someone opens it');
  const html = ecran(etat, { onEmporter: rien });
  assert.match(html, /Emporter, rapporter<\/button>/);
  assert.match(html, /<button type="button" class="ts-touche ts-accueil-carte">.*Escale à Brume/s);
  assert.equal(pleines(html), 1);
  acces.fermer();
});

test('une page qui n’a pas les règles du paquet ne dit pas « prête »', async () => {
  const acces = accueilDuPont(app().pont, []);
  const { seances } = await jusqua(acces, (e) => e.pret);
  assert.deepEqual([seances[0]!.etat, etatDit(seances[0]!), ouvrable(seances[0]!)], ['incomplete', 'Il manque ses règles de jeu', true]);
  acces.fermer();
});

test('une séance abîmée est nommée, les autres s’ouvrent ; un appareil qui ne répond pas le dit', async () => {
  const { acces, etat } = await lu(app({
    seances: () => ({ seances: [{ ...LOCALE, empreinte: 'c'.repeat(32), seance: 'abimee', titre: 'L’abîmée' }, LOCALE] }),
    lire_paquet: (m: { empreinte: string }) => ({ paquet: m.empreinte.startsWith('c') ? '{"version_format":1}' : JSON.stringify(S.paquet) }),
  }));
  assert.deepEqual(etat.abimees, [{ univers: 7, seance: 'abimee', titre: 'L’abîmée' }]);
  const html = ecran(etat);
  assert.match(html, /role="alert".*« L’abîmée » ne s’ouvre pas/s);
  assert.match(html, /Reprendre<\/button>/);
  acces.fermer();
  const muet = await lu(app({ seances: () => { throw new Error('echec'); } }));
  assert.match(ecran(muet.etat), /role="alert".*n’a pas pu relire ses séances.*Réessayer/s);
  assert.doesNotMatch(ecran(muet.etat), /Aucune séance/);
  muet.acces.fermer();
});

test('sans règle qui dise qui jouent les joueurs, l’accueil s’ouvre et n’en invente aucun ; aucun PV ne s’y lit', async () => {
  const a = accueilDuPont(app().pont, []);
  const etat = await jusqua(a, (e) => e.pret);
  assert.deepEqual((etat.seances[0] as SeanceAccueil).joueurs, []);
  assert.doesNotMatch(ecran(etat), /Personnages des joueurs|\bPV\b/);
  a.fermer();
});

test('la feuille de l’accueil ne nomme aucune couleur, et ne lit que des noms de la palette ou du site', () => {
  const css = readFileSync(new URL('./accueil.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const connus = readFileSync(new URL('../ui/palette.css', import.meta.url), 'utf8') + readFileSync(new URL('../ui/ui.css', import.meta.url), 'utf8') + readFileSync(new URL('../../../../ui/tokens.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|color-mix)\(/i);
  for (const [, nom] of css.matchAll(/var\((--[a-z0-9-]+)/g)) assert.ok(connus.includes(`${nom}:`), nom);
});
