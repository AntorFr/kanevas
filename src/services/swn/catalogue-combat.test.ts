import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';

const { migrate, openDb } = await import('../../db/db.js');
const { swn } = await import('../../outils/swn/index.js');
const { poserModules } = await import('../../outils/registre.js');
const { FICHES_COMBAT_EXEMPLE } = await import('../../outils/swn/seance/exemples/seance-exemple.js');
const cc = await import('./catalogue-combat.js');

// L'outil avec la nature des fiches de combat, comme sa déclaration la posera : les retraits sont tenus par elle, pas par le stockage.
type Db = ReturnType<typeof openDb>;
const catalogue = {
  natures: [cc.natureVaisseauxCombat],
  stockage: {
    ...cc.stockageVaisseauxCombat,
    retraits: (db: Db, u: number) => db.prepare('SELECT nature, cle FROM swn_seance_retraits WHERE univers_id = ?').all(u) as { nature: string; cle: string }[],
    poserRetrait: (db: Db, u: number, nature: string, cle: string, retire: boolean) => {
      if (retire) db.prepare('INSERT INTO swn_seance_retraits (univers_id, nature, cle) VALUES (?, ?, ?)').run(u, nature, cle);
      else db.prepare('DELETE FROM swn_seance_retraits WHERE univers_id = ? AND nature = ? AND cle = ?').run(u, nature, cle);
    },
  },
  verifier: (_nature: string, donnees: Record<string, unknown>) => cc.verifierElementCombat(donnees),
};
// Posé avant le semis : le premier module du nom est celui que le registre garde.
poserModules([{ ...swn, outils: swn.outils.map((o) => (o.cle === 'swn/seance' ? { ...o, catalogue } : o)) }]);

const { table } = await import('../../outils/table/index.js');
poserModules([table]);
const { semerMondeOutilsSwn } = await import('../../outils/swn/monde-carte-spatiale.js');
const { appliquerCatalogue, masquerElement, previsualiserCatalogue, retirerElement } = await import('../catalogues.js');
const { poserActivation, poserVisibilite } = await import('../outils.js');
const { changerCleFiche } = await import('../cles.js');
const { enregistrerConception, lireConception } = await import('./conceptions.js');
const l = await import('./lecture-combat.js');

const OUTIL = 'swn/seance';
const NATURE = 'vaisseaux_combat';

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  semerMondeOutilsSwn(db);
  const compte = (n: string) => ({ compteId: (db.prepare('SELECT id FROM comptes WHERE username = ?').get(n) as { id: number }).id });
  const { id: u, systeme_id: s } = db.prepare('SELECT id, systeme_id FROM univers WHERE nom = ?').get("Éneria d'essai") as { id: number; systeme_id: number };
  const fiche = (t: string) => db.prepare('SELECT id, cle FROM fiches WHERE univers_id = ? AND titre = ?').get(u, t) as { id: number; cle: string };
  const antor = compte('antor');
  for (const cle of ['table/seance', 'swn/personnages', 'swn/vaisseaux', OUTIL]) poserActivation(db, antor.compteId, { niveau: 'univers', id: u }, cle, true);
  const univers = { niveau: 'univers' as const, id: u };
  const systeme = { niveau: 'systeme' as const, id: s };
  let n = 0;
  const fichier = (elements: Record<string, unknown>[]) => ({ catalogue: OUTIL, version: `essai-${++n}`, [NATURE]: elements });
  const poser = (elements: Record<string, unknown>[], cible: typeof univers | typeof systeme = univers) => appliquerCatalogue(db, antor, cible, OUTIL, fichier(elements));
  return { db, u, antor, lea: compte('lea'), univers, systeme, fichier, poser, orak: fiche("Vent d'Orak"), etoile: fiche('Étoile du soir'), aube: fiche('Aube de Sel') };
}
const err = (fn: () => unknown) => {
  try { fn(); } catch (e) { return e as { code: string; detail?: string; champ?: string; message: string }; }
  return assert.fail('aucune erreur levée');
};
const PNJ = { genre: 'pnj', pc: 3, competence: 1 };
const SAISIE = { source: 'saisie', classe: 'chasseur', pv: 9, ca: 15, armure: 1, vitesse: 4, armes: [{ cle: 'canon', nom: 'Canon', degats: '1d8' }] };
const element = (cle: string, donnees: Record<string, unknown>, plus: Record<string, unknown> = {}) => ({ cle, nom: `Vaisseau ${cle}`, ...plus, donnees: { v: 1, equipage: PNJ, coque: SAISIE, ...donnees } });
const surConception = (cle: string) => ({ source: 'conception', conception: cle });

test('les fiches de la séance d’exemple entrent au catalogue, et rejouer le même fichier ne change rien', () => {
  const m = monde();
  const elements = Object.entries(FICHES_COMBAT_EXEMPLE).map(([cle, f]) => ({ cle, ...f }));
  assert.deepEqual(m.poser(elements).natures[NATURE], { ajoutes: 3, modifies: 0, inchanges: 0, refuses: 0 });
  assert.deepEqual(m.poser(elements).natures[NATURE], { ajoutes: 0, modifies: 0, inchanges: 3, refuses: 0 });
  const mante = l.lireCombat(m.db, m.antor, m.u, 'la-mante');
  assert.deepEqual([mante.version, mante.combat!.pv, mante.manques], [1, 25, []]);
});

test('changer la conception change la fiche résolue à la lecture suivante', () => {
  const m = monde();
  m.poser([element('orak', { coque: surConception(m.orak.cle) })]);
  const lire = () => l.lireCombat(m.db, m.antor, m.u, 'orak');
  const avant = lire();
  const vue = lireConception(m.db, m.antor, m.u, m.orak.id);
  assert.deepEqual([avant.combat!.origine, avant.combat!.conception, avant.combat!.classe], ['conception', m.orak.cle, 'fregate']);
  assert.deepEqual([avant.combat!.pv, avant.combat!.ca, avant.combat!.rang_moteur], [vue.resultat.pv, vue.resultat.ca, 2]);
  assert.deepEqual(avant.combat!.armes.map((a) => a.id), ['laser', 'lance-d-essai']);
  assert.deepEqual(avant.combat!.systemes, [{ id: 'soute', nom: 'Soute' }]);
  enregistrerConception(m.db, m.antor, m.u, m.orak.id, { coque: 'fregate', version: vue.version, choix: [
    { nature: 'moteurs', cle: 'moteur-1', quantite: 1 }, { nature: 'armes', cle: 'laser', quantite: 2 }, { nature: 'defenses', cle: 'blindage', quantite: 1 }] });
  const apres = lire();
  assert.deepEqual([apres.combat!.pv, apres.combat!.ca, apres.combat!.rang_moteur], [35, 15, 1]);
  assert.deepEqual(apres.combat!.armes.map((a) => a.id), ['laser', 'laser-2']);
  assert.equal(apres.version, avant.version, 'la fiche de combat n’a pas été réécrite');
});

test('un chiffre de coque en plus d’une conception, un chiffre d’équipage chez des joueurs : refusés avec leur champ', () => {
  const m = monde();
  const r = m.poser([element('a', { coque: { ...surConception(m.orak.cle), pv: 40 } }), element('b', { equipage: { genre: 'joueurs', pc: 2 } })]);
  assert.deepEqual(r.refus.map((x) => [x.cle, x.champ, x.raison]), [['a', 'donnees.coque.pv', 'champ inconnu'], ['b', 'donnees.equipage.pc', 'champ inconnu']]);
  assert.deepEqual(l.listerFichesCombat(m.db, m.antor, m.u), []);
});

test('passer d’une coque saisie à une conception, et retour, garde la clé', () => {
  const m = monde();
  for (const coque of [SAISIE, surConception(m.orak.cle), SAISIE]) m.poser([element('orak', { coque })]);
  const f = l.lireCombat(m.db, m.antor, m.u, 'orak');
  assert.deepEqual([f.cle, f.version, f.combat!.origine, f.combat!.conception], ['orak', 3, 'saisie', null]);
});

test('une fiche sans conception : pas de chiffre inventé, et on le dit', () => {
  const m = monde();
  m.poser([element('aube', { coque: surConception(m.aube.cle) }), element('rien', { coque: surConception('nulle-part') })]);
  for (const [cle, ref] of [['aube', m.aube.cle], ['rien', 'nulle-part']] as const) {
    const f = l.lireCombat(m.db, m.antor, m.u, cle);
    assert.deepEqual([f.combat, f.manques], [null, [{ quoi: 'conception_introuvable', cle: ref }]]);
  }
});

test('une fiche de lore a une fiche de combat au plus, même nommée par son ancienne clé', () => {
  const m = monde();
  m.poser([element('un', { fiche: m.orak.cle })]);
  const e = err(() => m.poser([element('deux', { fiche: m.orak.cle })]));
  assert.deepEqual([e.code, e.detail, e.champ, e.message], ['invalide', 'fiche_deja_liee', 'fiche', 'Cette fiche a déjà une fiche de combat : Vaisseau un.']);
  changerCleFiche(m.db, m.antor, m.u, m.orak.id, 'vaisseau:vent-renomme');
  assert.equal(err(() => m.poser([element('deux', { fiche: 'vaisseau:vent-renomme' })])).detail, 'fiche_deja_liee');
  assert.deepEqual(l.listerFichesCombat(m.db, m.antor, m.u).map((f) => f.cle), ['un']);
  assert.equal(l.combatDeFiche(m.db, m.antor, m.u, 'vaisseau:vent-renomme')!.cle, 'un');
  assert.equal(l.combatDeFiche(m.db, m.antor, m.u, m.etoile.cle), null);
});

test('au niveau du système la coque est saisie ; l’univers remplace, retire et masque', () => {
  const m = monde();
  const e = err(() => m.poser([element('patrouilleur', { coque: surConception(m.orak.cle) })], m.systeme));
  assert.deepEqual([e.detail, e.champ], ['fiche_combat_invalide', 'coque.source']);
  m.poser([element('patrouilleur', {}), element('cotre', {})], m.systeme);
  m.poser([element('cotre', { coque: { ...SAISIE, pv: 30 } })]);
  const vues = () => l.listerFichesCombat(m.db, m.antor, m.u).map((f) => [f.cle, f.origine, f.masque]);
  assert.deepEqual(vues(), [['cotre', 'remplace', false], ['patrouilleur', 'systeme', false]]);
  assert.equal(l.lireCombat(m.db, m.antor, m.u, 'cotre').combat!.pv, 30);
  retirerElement(m.db, m.antor, m.u, OUTIL, NATURE, 'patrouilleur', { retire: true });
  masquerElement(m.db, m.antor, m.u, OUTIL, NATURE, 'cotre', { masque: true, version: 1 });
  assert.deepEqual(vues(), [['cotre', 'remplace', true]]);
  assert.equal(err(() => masquerElement(m.db, m.antor, m.u, OUTIL, NATURE, 'cotre', { masque: false, version: 1 })).detail, 'donnee_modifiee');
});

test('les règles hors schéma sont refusées élément par élément, l’aperçu compris', () => {
  const m = monde();
  const fichier = m.fichier([element('a', { fiche: '12' }), element('b', { equipage: { ...PNJ, bonus: { absente: 4 } } }), element('c', {})]);
  const r = previsualiserCatalogue(m.db, m.antor, m.univers, OUTIL, fichier);
  assert.deepEqual(r.refus.map((x) => [x.cle, x.champ]), [['a', 'donnees.fiche'], ['b', 'donnees.equipage.bonus.absente']]);
  assert.equal(r.natures[NATURE]!.ajoutes, 1);
  assert.deepEqual(l.listerFichesCombat(m.db, m.antor, m.u), [], 'un aperçu n’écrit rien');
});

test('les fiches d’une faction se lisent par son rattachement, et le résumé se fait tout seul', () => {
  const m = monde();
  m.poser([element('a', { appartient: [m.aube.cle] }), element('b', {})]);
  assert.deepEqual(l.listerFichesCombat(m.db, m.antor, m.u, { appartient: m.aube.cle }).map((f) => f.cle), ['a']);
  assert.deepEqual(l.listerFichesCombat(m.db, m.antor, m.u, { appartient: 'inconnue' }), []);
  assert.equal(cc.natureVaisseauxCombat.resume(element('a', {})), 'Chasseur, 9 PV ; équipage de PNJ');
});

test('lire plusieurs fiches pour un paquet dit celles qui manquent', () => {
  const m = monde();
  m.poser([element('a', {}), element('b', {})]);
  const r = l.lireCombats(m.db, m.antor, m.u, ['b', 'z']);
  assert.deepEqual([r.combats.map((c) => c.cle), r.introuvables], [['b'], ['z']]);
  assert.equal(l.lireCombats(m.db, m.antor, m.u).combats.length, 2);
});

test('un joueur ne lit rien ; outil ouvert, seulement les vaisseaux de joueurs dont il lit la fiche', () => {
  const m = monde();
  const joueurs = { equipage: { genre: 'joueurs' } };
  m.poser([element('ennemi', { fiche: m.aube.cle }), element('notre', { ...joueurs, fiche: m.etoile.cle, appartient: ['faction-secrete'] }),
    element('sans-fiche', joueurs)]);
  assert.equal(err(() => l.listerFichesCombat(m.db, m.lea, m.u)).code, 'introuvable');
  poserVisibilite(m.db, m.antor, m.univers, OUTIL, { joueur: true });
  const vues = l.listerFichesCombat(m.db, m.lea, m.u);
  assert.deepEqual(vues.map((f) => f.cle), ['notre']);
  assert.equal(vues[0]!.donnees.appartient, undefined, 'un lien qu’il ne lit pas ne lui est pas nommé');
  assert.equal(err(() => l.lireCombat(m.db, m.lea, m.u, 'ennemi')).code, 'introuvable');
  assert.equal(err(() => l.lireCombat(m.db, m.lea, m.u, 'n-existe-pas')).code, 'introuvable');
  assert.deepEqual(l.listerFichesCombat(m.db, { ...m.antor, modeJoueur: true }, m.u).map((f) => f.cle), ['notre']);
});

test('compter et effacer un niveau laissent l’autre', () => {
  const m = monde();
  m.poser([element('a', {})]);
  m.poser([element('s', {})], m.systeme);
  const s = cc.stockageVaisseauxCombat;
  assert.deepEqual(s.compter(m.db, { universId: m.u }), [{ nature: NATURE, nombre: 1 }]);
  s.effacer(m.db, { universId: m.u });
  assert.deepEqual([s.compter(m.db, { universId: m.u })[0]!.nombre, s.compter(m.db, { systemeId: m.systeme.id })[0]!.nombre], [0, 1]);
});

test('un seul fichier nomme la table des fiches de combat', () => {
  const src = fileURLToPath(new URL('../../', import.meta.url));
  const nommeurs = (readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .filter((f) => readFileSync(join(src, f), 'utf8').includes('swn_catalogue_vaisseaux_combat'));
  assert.deepEqual(nommeurs, [join('services', 'swn', 'catalogue-combat.ts')]);
});
