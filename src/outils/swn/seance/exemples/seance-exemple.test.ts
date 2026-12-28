// The example session against the contracts of the server (plan § 5, slice F3): the package, every entry, the thread, the
// elements, the profiles and combat sheets, the display, the views, the lease and the upload. The states of the rule
// entities are provisional (see the header of `seance-exemple.ts`): only their envelope is checked here.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';

import { schemaCommandeEnvoyee } from '../../../table/seance/contrat.js';
import { GENRES_SOCLE, genresElementSocle } from '../../../table/seance/elements.js';
import { MOTIF_NOM_TIRE, schemaEntree, schemaPartPublique } from '../../../table/seance/entree.js';
import { lireManifeste } from '../../../table/seance/manifeste.js';
import { schemaBail, schemaEtatPaquet, schemaPaquet, schemaRemontee, schemaRemonteeReponse } from '../../../table/seance/paquet.js';
import { schemaLigneJournal } from '../../../table/seance/portes.js';
import { schemaEtatFil, schemaOrdreSon, schemaVueTable, schemasCommandesFil, type EtatFil } from '../../../table/seance/types-fil.js';
import { schemasCommandesSocle } from '../../../table/seance/types-socle.js';
import { genreCourse } from '../elements-course.js';
import { genreEngagement } from '../elements-espace.js';
import { genreRencontre } from '../elements-sol.js';
import { schemaCombatResolu, schemaFicheCombat } from '../types-combat.js';
import { REQUIS_SANS_BASE, schemaProfil } from '../types-profil.js';
import { COMBATS_RESOLUS_EXEMPLE, FICHES_COMBAT_EXEMPLE, FIXES_EXEMPLE, GENRES_FIXES_EXEMPLE, PROFILS_EXEMPLE, PROVISOIRE_EXEMPLE, SEANCE_EXEMPLE as S } from './seance-exemple.js';

const parJson = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const fil = (etats: typeof S.paquet.etats): EtatFil => schemaEtatFil.parse(etats.fil?.etat);
/** The text of the package as it is filed: two spaces, one final line feed. */
const texteDuPaquet = `${JSON.stringify(S.paquet, null, 2)}\n`;

test('le paquet d’exemple passe le zod du paquet et tient en JSON pur', () => {
  assert.deepEqual(schemaPaquet.parse(S.paquet), S.paquet);
  assert.deepEqual(parJson(S), S, 'aucune valeur absente, aucune date, aucun nombre hors du JSON');
});

test('le fichier d’exemples du paquet est celui que compose la séance d’exemple', () => {
  // Written again on demand: EXEMPLES_ECRIRE=1 node --import tsx --test src/outils/swn/seance/exemples/seance-exemple.test.ts
  if (process.env.EXEMPLES_ECRIRE === '1') writeFileSync('src/outils/table/seance/exemples/paquet.json', texteDuPaquet);
  assert.equal(readFileSync('src/outils/table/seance/exemples/paquet.json', 'utf8'), texteDuPaquet, 'paquet.json n’est plus à jour : le réécrire avec EXEMPLES_ECRIRE=1');
});

test('chaque entrée passe le zod de l’entrée ; identifiants et rangs se suivent, en ligne puis sous le bail', () => {
  const enLigne = S.paquet.journal.entrees;
  assert.ok(enLigne.length >= 40, `quelques dizaines d’entrées : ${enLigne.length}`);
  enLigne.forEach((l, i) => {
    const e = schemaEntree.parse(l.entree);
    assert.equal(l.rang, i + 1);
    assert.equal(e.id, `srv.${i + 1}`);
    if (l.public !== null) schemaPartPublique.parse(l.public);
  });
  assert.equal(S.paquet.journal.dernier_rang, enLigne.length);
  const surAppareil = S.suite.gestes.flatMap((g) => g.lignes);
  assert.ok(surAppareil.length >= 4);
  surAppareil.forEach((l, i) => {
    const e = schemaEntree.parse(l.entree);
    assert.equal(l.rang, enLigne.length + i + 1);
    assert.deepEqual([l.n, l.id, e.id, e.acteur.porte], [i + 1, `b3.${i + 1}`, `b3.${i + 1}`, 'app']);
  });
});

test('le journal lu passe le zod de sa ligne, et dit ce qui ne compte plus : une annulée, une remplacée, une annulation reprise', () => {
  for (const l of [...S.lignes, ...S.suite.lignes]) schemaLigneJournal.parse(l);
  const pourquoi = (sorte: string) => S.lignes.filter((l) => !('illisible' in l) && l.entree.sorte === sorte && !l.compte).map((l) => ('illisible' in l ? null : l.pourquoi));
  assert.deepEqual(pourquoi('table/fil:compteur'), ['annulee'], 'un compteur annulé');
  assert.deepEqual(pourquoi('swn/sol:regler'), ['remplacee'], 'un règlement refait après la réaction du joueur');
  assert.deepEqual(pourquoi('swn/sol:reaction'), ['remplacee'], 'la réaction, fille du premier règlement, part avec lui');
  assert.ok(S.lignes.every((l) => 'illisible' in l || l.entree.sorte !== 'swn/sol:reaction' || l.entree.remplace === undefined), 'une réaction ne prend la place de rien');
  assert.deepEqual(pourquoi('table/socle:annuler'), ['annulee'], 'une annulation reprise par un rétablissement');
  assert.deepEqual(pourquoi('table/fil:noter'), [], 'la note annulée puis rétablie compte');
  assert.ok(S.lignes.every((l) => 'illisible' in l || l.phrase.length > 0), 'chaque ligne a sa phrase');
});

test('chaque document d’état passe son enveloppe ; le fil passe son zod, à la fin du paquet et après ce que joue l’appareil', () => {
  for (const etats of [S.paquet.etats, S.suite.etats]) {
    for (const doc of Object.values(etats)) schemaEtatPaquet.parse(doc);
    fil(etats);
  }
  const avant = fil(S.paquet.etats);
  const apres = fil(S.suite.etats);
  assert.equal(avant.compteurs.mefiance?.valeur, 2, 'un de plus, annulé ; deux de l’alarme ; corrigé à 2');
  assert.equal(apres.compteurs.mefiance?.valeur, 1);
  assert.equal(avant.ecran.vue.genre, 'artefact');
  assert.equal(apres.ecran.vue.genre, 'image');
  assert.deepEqual(avant.scenes_lancees, ['quai', 'relais', 'sillage']);
  assert.equal(Object.keys(avant.notes).length, 2);
  assert.equal(S.suite.etats.fil!.version, S.paquet.etats.fil!.version + 3, 'trois gestes de l’appareil touchent le fil');
  // What a replaced settlement took is given back; what counted stays.
  const pv = (etats: typeof S.paquet.etats, cle: string) => (etats[`entite:${cle}`]?.etat as { jeu: { pv_actuels: number } }).jeu.pv_actuels;
  assert.deepEqual([pv(S.paquet.etats, 'pj.ilse-varn'), pv(S.paquet.etats, 'pj.mina-ostrow'), pv(S.suite.etats, 'pj.mina-ostrow')], [14, 11, 8]);
});

test('le jet cité lancé à la table attend dans le fil sous son nom tiré, et le total dicté l’en retire', () => {
  const entrees = S.paquet.journal.entrees.map((l) => schemaEntree.parse(l.entree));
  const attendu = entrees.find((e) => e.sorte === 'table/fil:jet_cite' && (e.donnees as { lance: string; total?: number }).lance === 'table'
    && (e.donnees as { total?: number }).total === undefined)!;
  const nom = attendu.cles![0]!;
  assert.match(nom, MOTIF_NOM_TIRE);
  const { jet, sujet, lance } = attendu.donnees as { jet: unknown; sujet: string; lance: string };
  assert.deepEqual(attendu.ecarts, [{ espace: 'fil', chemin: `/jets_attente/${nom}`, g: 'valeur', apres: { jet, sujet, lance } }]);
  const complete = entrees.find((e) => e.sorte === 'table/fil:jet_completer')!;
  assert.equal((complete.donnees as { jet: string }).jet, nom);
  assert.equal(complete.cause, attendu.id, 'fille du jet');
  assert.deepEqual(complete.ecarts, [{ espace: 'fil', chemin: `/jets_attente/${nom}`, g: 'valeur' }], 'retiré : plus rien n’attend');
  const lanceParApp = entrees.find((e) => e.sorte === 'table/fil:jet_cite' && (e.donnees as { lance: string }).lance === 'app')!;
  assert.deepEqual(lanceParApp.ecarts, [], 'un jet que l’app lance n’attend rien');
  assert.deepEqual(fil(S.paquet.etats).jets_attente, {});
});

test('chaque geste de l’appareil porte ses lignes et les seuls documents qu’il a touchés', () => {
  assert.deepEqual(S.suite.gestes.map((g) => Object.keys(g.etats)), [['fil'], ['fil'], ['entite:pj.mina-ostrow'], ['fil']]);
  for (const g of S.suite.gestes) for (const doc of Object.values(g.etats)) schemaEtatPaquet.parse(doc);
});

test('les douze genres du socle ont chacun un élément, et chaque élément du socle passe le schéma de son genre', () => {
  const socle = new Map(genresElementSocle.map((g) => [g.genre as string, g]));
  const autres = new Map<string, { schema: { parse(donnees: unknown): unknown } }>([[genreRencontre.genre, genreRencontre], [genreEngagement.genre, genreEngagement], [genreCourse.genre, genreCourse]]);
  const vus = new Set<string>();
  for (const e of S.paquet.elements) {
    const genre = socle.get(e.genre);
    if (!genre) continue;
    vus.add(e.genre);
    const lu = genre.schema.safeParse(e.donnees);
    assert.ok(lu.success, `${e.cle} (${e.genre}) : ${lu.success ? '' : JSON.stringify(lu.error.issues)}`);
  }
  assert.deepEqual([...vus].sort(), [...GENRES_SOCLE].sort());
  const cles = S.paquet.elements.map((e) => e.cle);
  assert.equal(new Set(cles).size, cles.length, 'aucune clé d’élément en double');
  // The genres of the game system: each one checks its element; none is provisional any more.
  const duSysteme = S.paquet.elements.filter((e) => !socle.has(e.genre));
  for (const e of duSysteme) autres.get(e.genre)?.schema.parse(e.donnees);
  for (const e of duSysteme) if (e.genre === genreCourse.genre) assert.equal(genreCourse.verifier(e.donnees), null, e.cle);
  assert.deepEqual([...autres.keys()].sort(), [...GENRES_FIXES_EXEMPLE].sort());
  assert.deepEqual(duSysteme.map((e) => e.genre).sort(), [...PROVISOIRE_EXEMPLE.genres, ...GENRES_FIXES_EXEMPLE].sort());
});

test('chaque scène a sa mise en place, une seule ; ses sons et ses fichiers sont dans la liste des médias', () => {
  const medias = new Set(S.paquet.medias.map((m) => m.sha256));
  assert.equal(S.paquet.scenes.length, 3);
  for (const scene of S.paquet.scenes) {
    const mises = S.paquet.elements.filter((e) => e.genre === 'action' && e.section === scene.section && e.donnees.mise_en_place === true);
    assert.equal(mises.length, 1, scene.cle);
    for (const x of [...scene.sons, ...scene.fichiers]) assert.ok(medias.has(x.media), `${scene.cle} : ${x.cle}`);
  }
  for (const a of S.paquet.artefacts) assert.ok(medias.has(a.media), a.cle);
});

test('les gestes tels qu’envoyés passent le zod de l’envoi ; ceux du socle passent le schéma de leur sorte ; un ordre est un son', () => {
  const schemas: Record<string, { safeParse(d: unknown): { success: boolean } }> = {
    ...Object.fromEntries(Object.entries(schemasCommandesFil).map(([c, s]) => [`table/fil:${c}`, s])),
    ...Object.fromEntries(Object.entries(schemasCommandesSocle).map(([c, s]) => [`table/socle:${c}`, s])),
  };
  const lots = [...S.commandes, ...S.suite.commandes];
  const meres = [...S.lignes, ...S.suite.lignes].filter((l) => !('illisible' in l) && l.entree.cause === undefined).length;
  assert.equal(lots.length, meres + 11, 'un lot par geste ; onze gestes suivent d’un autre geste : deux du socle, cinq du combat au sol, quatre du combat spatial');
  assert.ok(lots.every((lot) => lot.length === 1));
  for (const lot of lots) for (const c of lot) schemaCommandeEnvoyee.parse(c);
  const duSocle = new Set<string>();
  for (const l of [...S.paquet.journal.entrees, ...S.suite.gestes.flatMap((g) => g.lignes)]) {
    const e = schemaEntree.parse(l.entree);
    for (const o of e.ordres ?? []) schemaOrdreSon.parse(o);
    const schema = schemas[e.sorte];
    if (!schema) continue;
    duSocle.add(e.sorte);
    assert.ok(schema.safeParse(e.donnees).success, `${e.id} ${e.sorte}`);
  }
  for (const sorte of ['table/socle:ouvrir', 'table/socle:soiree_ouvrir', 'table/socle:episode_creer', 'table/socle:participant_ajouter', 'table/socle:episode_clore',
    'table/socle:participant_sortir', 'table/socle:annuler', 'table/socle:retablir', 'table/socle:corriger', 'table/fil:lancer', 'table/fil:agir', 'table/fil:montrer',
    'table/fil:remettre_ecran', 'table/fil:calque', 'table/fil:son', 'table/fil:sons_couper', 'table/fil:jalon', 'table/fil:compteur', 'table/fil:marque',
    'table/fil:trouvaille', 'table/fil:artefact', 'table/fil:noter', 'table/fil:jet_libre', 'table/fil:jet_cite', 'table/fil:jet_completer']) {
    assert.ok(duSocle.has(sorte), `la sorte ${sorte} est jouée`);
  }
});

test('les profils, les fiches de combat et leurs formes résolues passent leur zod', () => {
  for (const [cle, p] of Object.entries(PROFILS_EXEMPLE)) {
    const profil = schemaProfil.parse(p.donnees);
    for (const champ of REQUIS_SANS_BASE) assert.notEqual(profil[champ], undefined, `${cle}.${champ}`);
  }
  for (const f of Object.values(FICHES_COMBAT_EXEMPLE)) schemaFicheCombat.parse(f.donnees);
  for (const r of Object.values(COMBATS_RESOLUS_EXEMPLE)) schemaCombatResolu.parse(r);
  assert.deepEqual(Object.keys(COMBATS_RESOLUS_EXEMPLE), Object.keys(FICHES_COMBAT_EXEMPLE));
});

test('le manifeste de l’affichage se lit sans faute ; son état en séance ne porte que ses champs, et un champ y est branché', () => {
  const [artefact] = S.paquet.artefacts;
  assert.ok(artefact);
  const lu = lireManifeste(artefact.manifeste);
  assert.ok('manifeste' in lu, JSON.stringify(lu));
  const champs = Object.keys(lu.manifeste.etat?.properties ?? {});
  const enSeance = fil(S.paquet.etats).artefacts[artefact.cle];
  assert.ok(enSeance);
  assert.deepEqual(Object.keys(enSeance.etat).filter((c) => !champs.includes(c)), []);
  assert.deepEqual(enSeance.branches, { classement: { episode: 'course-des-epaves', donnee: 'classement' } });
  assert.ok(lu.manifeste.branchables?.includes('classement'));
  assert.ok(artefact.contenu.some((f) => f.chemin === lu.manifeste.entree));
});

test('les vues passent le zod de la vue des joueurs, ne citent que des jetons connus et ne portent aucune clé de participant', () => {
  const cles = Object.keys(fil(S.suite.etats).participants);
  assert.deepEqual(Object.keys(S.vues).sort(), ['attente', 'combat', 'course', 'fin', 'quai', 'suite']);
  for (const [nom, vue] of Object.entries(S.vues)) {
    schemaVueTable.parse(vue);
    const texte = JSON.stringify(vue);
    for (const cle of cles) assert.ok(!texte.includes(cle), `${nom} porte la clé ${cle}`);
    const jetons = [
      ...('media' in vue.vue ? [vue.vue.media] : []),
      ...Object.values(vue.calques).flatMap((c) => ('media' in c && c.media ? [c.media] : [])),
      ...Object.values(vue.annuaire).flatMap((a) => (a.media ? [a.media] : [])),
    ];
    for (const jeton of jetons) assert.match(S.jetons[jeton] ?? '', /^[0-9a-f]{64}$/, `${nom} : jeton ${jeton}`);
    for (const ref of Object.keys(vue.annuaire)) assert.match(ref, MOTIF_NOM_TIRE);
  }
  // The display is alone, and never shows the field kept for the GM.
  assert.deepEqual(S.vues.fin.calques, {});
  assert.ok(!JSON.stringify(S.vues.fin).includes('note_mj'));
});

test('le bail, la remontée et sa réponse passent leur zod ; la remontée rend les textes des entrées jouées', () => {
  const bail = schemaBail.parse(S.bail);
  assert.deepEqual([bail.statut, bail.depuis_rang, bail.dernier_n], ['actif', S.paquet.journal.dernier_rang, 0]);
  const remontee = schemaRemontee.parse(S.suite.remontee);
  assert.deepEqual([remontee.bail, remontee.empreinte_paquet, remontee.fin], [bail.bail, S.paquet.empreinte, true]);
  assert.deepEqual(remontee.entrees.map((e) => JSON.parse(e.entree)), S.suite.gestes.flatMap((g) => g.lignes.map((l) => l.entree)));
  assert.deepEqual(Object.keys(remontee.etats ?? {}).sort(), Object.keys(S.suite.etats).sort());
  schemaRemonteeReponse.parse(S.suite.remontee_reponse);
});

test('la séance est assez riche pour tous les écrans : deux scénarios, quatre personnages, une escouade, deux vaisseaux, trois épisodes', () => {
  const f = fil(S.suite.etats);
  const genre = (g: string) => Object.entries(f.participants).filter(([, p]) => p.genre === g).map(([cle]) => cle);
  assert.equal(S.paquet.scenarios.length, 2);
  assert.equal(genre('swn/pj').length, 4);
  assert.deepEqual(genre('swn/pnj').sort(), ['embuscade-au-relais.gardes', 'pnj.rhea-maddox']);
  assert.deepEqual(genre('swn/vaisseau').sort(), ['vaisseau.la-mante', 'vaisseau.le-colibri']);
  assert.deepEqual(Object.values(f.episodes).map((e) => [e.module, e.statut]), [['swn/sol', 'fini'], ['swn/espace', 'fini'], ['swn/course', 'en_cours']]);
  assert.deepEqual(S.paquet.participants.map((p) => p.cle).sort(), Object.keys(f.participants).sort());
  assert.equal(S.paquet.reserve.length, 2);
  assert.equal(S.paquet.manques.length, 1);
  // Every state document belongs to a module the package names; those of the game system are the provisional ones and the fixed ones.
  const modules = new Set(S.paquet.modules.map((m) => m.cle));
  const proprietaires = new Set(Object.values(S.paquet.etats).map((d) => d.module));
  for (const m of proprietaires) assert.ok(modules.has(m), m);
  assert.deepEqual([...proprietaires].filter((m) => m !== 'table/fil').sort(), [...PROVISOIRE_EXEMPLE.modules, ...FIXES_EXEMPLE].sort());
});
