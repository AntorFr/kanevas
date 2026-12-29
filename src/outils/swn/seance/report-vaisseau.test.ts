// The figures and the weapons of a ship at the report (session model § 4.5), pure: a sheet, what the GM changed at the table, and
// the sheet the choices write. Ships and figures are invented.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { schemaLigneReport, type ChoixReport } from '../../table/seance/contrat.js';
import { appliquerEcart, type Ecart } from '../../table/seance/ecarts.js';
import type { ProfilCombat } from '../regles/profil-combat.js';
import { resoudreFicheCombat, verifierFicheCombat } from './combat-vaisseau.js';
import { appliquerFiche, estDeLaFiche, ficheDeVaisseau, lignesFiche, type FicheAReporter } from './report-vaisseau.js';
import { schemaFicheCombat, type FicheCombat } from './types-combat.js';
import { ecartCoque, schemaEtatVaisseau, vaisseau, type EtatVaisseau } from './vaisseau.js';

const E = 'entite:vaisseau.le-heron';
const laser = { cle: 'laser', nom: 'Laser d’essai', degats: '1d8' };
const SAISIE: FicheCombat = {
  v: 1, coque: { source: 'saisie', classe: 'fregate', pv: 30, ca: 15, armure: 4, vitesse: 3, armes: [laser, laser, { cle: 'harpon', nom: 'Harpon', degats: '2d6', perforant: 5 }], systemes: ['Baie de soin'] },
  equipage: { genre: 'pnj', pc: 4, competence: 1, bonus: { laser: 4, harpon: 2 } },
};
const CONCUE: FicheCombat = { v: 1, coque: { source: 'conception', conception: 'le-heron' }, equipage: { genre: 'joueurs' } };
const PROFIL: ProfilCombat = {
  classe: 2, pv: 30, ca: 15, armure: 4, vitesse: 3, rangMoteur: 2, alertes: [], systemes: [],
  armes: [{ cle: 'laser', nom: 'Laser d’essai', degats: '1d8', perforant: 0, traits: [] }, { cle: 'laser', nom: 'Laser d’essai', degats: '1d8', perforant: 0, traits: [] }],
};
/** The sheet as the service hands it over. */
function lue(donnees: FicheCombat, profil = PROFIL): FicheAReporter {
  const { combat, sans_ajustements } = resoudreFicheCombat(donnees, { cle: 'le-heron', profil });
  return { donnees, combat: combat!, ...(sans_ajustements ? { sansAjustements: sans_ajustements } : {}) };
}
const plier = (e: EtatVaisseau, ecarts: readonly Ecart[]): EtatVaisseau => schemaEtatVaisseau.parse(ecarts.reduce<unknown>((doc, x) => {
  const r = appliquerEcart(doc, x);
  assert.ok('doc' in r, JSON.stringify(r));
  return r.doc;
}, e)) as unknown as EtatVaisseau;
/** The ship in a session, from its sheet. */
const entrer = (f: FicheAReporter, plus: object = {}): EtatVaisseau =>
  vaisseau.vide({ nom: 'Le Héron', combat: f.combat, source: { outil: 'swn/seance', cle: 'le-heron', fiche: null, id: null, version: 1, version_etat: null }, ...plus } as never, undefined);
/** A command of the table, played by the module itself. */
function jouer(e: EtatVaisseau, nom: string, donnees: object): EtatVaisseau {
  const lecture = { lire: () => e, etat: () => e } as never;
  const r = vaisseau.decider(lecture, { sorte: `swn/vaisseau:${nom}`, forme: 1, espace: E, donnees } as never, { cle: () => 'arme-neuve' } as never);
  assert.ok('entrees' in r, JSON.stringify(r));
  return plier(e, r.entrees.flatMap((x) => x.ecarts));
}
const dites = (e: EtatVaisseau, f: FicheAReporter) => lignesFiche(e, f).map((l) => {
  assert.ok(schemaLigneReport.safeParse(l).success);
  assert.equal(l.attend, true, 'aucune ligne n’est choisie d’avance');
  return [l.chemin, l.seance, l.fiche, l.proposition];
});
const choix = (choix: 'seance' | 'fiche' | 'difference', ...chemins: string[]) => chemins.map((chemin) => ({ v: 1, sorte: 'champ', chemin, choix }) as Extract<ChoixReport, { sorte: 'champ' }>);
/** The choices written: the ship and its sheet afterwards. */
function reporter(e: EtatVaisseau, f: FicheAReporter, c: ReturnType<typeof choix>): { e: EtatVaisseau; f: FicheAReporter } {
  const r = appliquerFiche(e, E, f, c);
  assert.ok('ecarts' in r, JSON.stringify(r));
  if (r.donnees === null) return { e: plier(e, r.ecarts), f };
  assert.ok(schemaFicheCombat.safeParse(r.donnees).success);
  assert.equal(verifierFicheCombat(r.donnees, 'univers'), null);
  return { e: plier(e, r.ecarts), f: lue(r.donnees) };
}

test('rien n’a changé à la table : rien n’est proposé, même quand la fiche a été corrigée entre-temps', () => {
  const f = lue(SAISIE);
  assert.deepEqual(dites(entrer(f), f), []);
  assert.deepEqual(dites(entrer(f), lue({ ...SAISIE, coque: { ...SAISIE.coque, ca: 18 } as never })), []);
  assert.deepEqual(['/chiffres/ca', '/armes/laser', '/bonus/laser', '/coque/pv', '/systemes/laser'].map(estDeLaFiche), [true, true, true, false, false]);
});

test('une coque saisie : seules les lignes choisies s’écrivent, les autres restent proposées', () => {
  const f = lue(SAISIE);
  let e = jouer(entrer(f), 'regler', { ca: 17, armure: 6, vitesse: 5, pv_max: 36, pc_max: 6, competence: 2, bonus: { harpon: 5 } });
  assert.deepEqual(dites(e, f), [
    ['/chiffres/ca', 17, 15, 'ecrire'], ['/chiffres/armure', 6, 4, 'ecrire'], ['/chiffres/vitesse', 5, 3, 'ecrire'], ['/chiffres/pv_max', 36, 30, 'ecrire'],
    ['/chiffres/pc', 6, 4, 'ecrire'], ['/chiffres/competence', 2, 1, 'ecrire'], ['/bonus/harpon', 5, 2, 'ecrire'],
  ]);
  const r = reporter(e, f, [...choix('seance', '/chiffres/ca', '/chiffres/pv_max', '/bonus/harpon'), ...choix('fiche', '/chiffres/armure')]);
  assert.deepEqual(r.f.donnees, {
    ...SAISIE, coque: { ...SAISIE.coque, ca: 17, pv: 36 }, equipage: { ...SAISIE.equipage, bonus: { laser: 4, harpon: 5 } },
  });
  assert.deepEqual(dites(r.e, r.f).map((l) => l[0]), ['/chiffres/vitesse', '/chiffres/pc', '/chiffres/competence'], 'ni ce qui est écrit, ni ce que la fiche garde');
  e = jouer(r.e, 'regler', { ca: 19 });
  assert.deepEqual(dites(e, r.f)[0], ['/chiffres/ca', 19, 17, 'ecrire'], 'un nouveau changement repart de là');
});

test('la fiche a changé entre-temps : un conflit, et « les deux » n’a pas de sens pour un chiffre', () => {
  const e = jouer(entrer(lue(SAISIE)), 'regler', { ca: 17 });
  const f = lue({ ...SAISIE, coque: { ...SAISIE.coque, ca: 16 } as never });
  const [l] = lignesFiche(e, f);
  assert.deepEqual([l!.proposition, l!.repere, l!.seance, l!.fiche, l!.difference], ['conflit', { seance: 15, fiche: 15 }, 17, 16, undefined]);
  assert.deepEqual(appliquerFiche(e, E, f, choix('difference', '/chiffres/ca')), { invalide: '/chiffres/ca' });
  assert.deepEqual(appliquerFiche(e, E, f, choix('seance', '/chiffres/armure')), { invalide: '/chiffres/armure' }, 'une ligne qui n’est pas proposée');
  assert.deepEqual(appliquerFiche(e, E, f, choix('seance', '/chiffres/ca', '/chiffres/ca')), { invalide: '/chiffres/ca' });
  const garde = reporter(e, f, choix('fiche', '/chiffres/ca'));
  assert.deepEqual([garde.f.donnees === f.donnees, dites(garde.e, garde.f)], [true, []]);
});

test('les armes d’une coque saisie : en changer une, en poser une, en retirer une de deux pareilles', () => {
  const f = lue(SAISIE);
  let e = jouer(entrer(f), 'arme_poser', { id: 'harpon', nom: 'Harpon', degats: '3d6', perforant: 5 });
  e = jouer(e, 'arme', { id: 'laser', garde: false });
  e = jouer(e, 'arme_poser', { nom: 'Lance de fortune', degats: '2d6', traits: ['peu_maniable'], bonus: 3 });
  const neuve = Object.keys(e.armes_posees).find((id) => id !== 'harpon')!;
  assert.deepEqual(dites(e, f), [
    ['/armes/laser', 'absente', 'Laser d’essai, 1d8', 'ecrire'], ['/armes/harpon', 'Harpon, 3d6, perforant 5', 'Harpon, 2d6, perforant 5', 'ecrire'],
    [`/armes/${neuve}`, 'Lance de fortune, 2d6, peu maniable', 'absente', 'ecrire'],
  ]);
  const r = reporter(e, f, choix('seance', '/armes/laser', '/armes/harpon', `/armes/${neuve}`));
  assert.ok(r.f.donnees.coque.source === 'saisie' && r.f.donnees.equipage.genre === 'pnj');
  assert.deepEqual(r.f.donnees.coque.armes, [
    { cle: 'laser-2', nom: 'Laser d’essai', degats: '1d8' }, { cle: 'harpon', nom: 'Harpon', degats: '3d6', perforant: 5 },
    { cle: neuve, nom: 'Lance de fortune', degats: '2d6', traits: ['peu_maniable'] },
  ], 'celle qui reste garde le nom que la séance et son état durable lui donnent');
  assert.deepEqual(r.f.donnees.equipage.bonus, { 'laser-2': 4, harpon: 2, [neuve]: 3 });
  assert.deepEqual(r.f.combat.armes.map((a) => a.id), ['laser-2', 'harpon', neuve]);
  assert.deepEqual(dites(r.e, r.f), []);
});

test('un vaisseau issu d’une conception : la fiche reçoit un ajustement, la conception reste nommée telle quelle', () => {
  const f = lue(CONCUE);
  let e = jouer(entrer(f), 'regler', { ca: 17, vitesse: 4 });
  e = jouer(e, 'arme', { id: 'laser-2', garde: false });
  e = jouer(e, 'arme_poser', { nom: 'Lance de fortune', degats: '2d6' });
  const neuve = Object.keys(e.armes_posees)[0]!;
  const r = reporter(e, f, choix('seance', '/chiffres/ca', '/armes/laser-2', `/armes/${neuve}`));
  assert.deepEqual(r.f.donnees.coque, { source: 'conception', conception: 'le-heron', ajustements: { ca: 17, armes: { 'laser-2': null }, armes_en_plus: [{ cle: neuve, nom: 'Lance de fortune', degats: '2d6' }] } });
  assert.deepEqual([r.f.combat.ca, r.f.combat.vitesse, r.f.combat.armes.map((a) => a.id), r.f.sansAjustements!.ca], [17, 3, ['laser', neuve], 15]);
  assert.deepEqual(dites(r.e, r.f).map((l) => l[0]), ['/chiffres/vitesse']);

  // Another session, from the adjusted sheet: back to what the design says, nothing is left of the adjustment.
  let e2 = jouer(entrer(r.f), 'regler', { ca: 15 });
  e2 = jouer(e2, 'arme', { id: neuve, garde: false });
  const r2 = reporter(e2, r.f, choix('seance', '/chiffres/ca', `/armes/${neuve}`));
  assert.deepEqual(r2.f.donnees.coque, { source: 'conception', conception: 'le-heron', ajustements: { armes: { 'laser-2': null } } });
});

test('la conception corrigée garde l’ajustement pour ce qui a été ajusté, et suit pour le reste', () => {
  const f: FicheCombat = { ...CONCUE, coque: { source: 'conception', conception: 'le-heron', ajustements: { ca: 17, armes: { 'laser-2': null } } } };
  const corrigee = resoudreFicheCombat(f, { cle: 'le-heron', profil: { ...PROFIL, ca: 16, armure: 9, armes: PROFIL.armes.slice(0, 1) } });
  assert.deepEqual([corrigee.combat!.ca, corrigee.combat!.armure, corrigee.combat!.armes.length, corrigee.manques], [17, 9, 1, [{ quoi: 'ajustement_sans_arme', cle: 'laser-2' }]]);
  assert.equal(resoudreFicheCombat(CONCUE, { cle: 'le-heron', profil: PROFIL }).sans_ajustements, undefined);
  assert.equal(schemaFicheCombat.safeParse({ ...f, coque: { ...f.coque, ajustements: { classe: 'croiseur' } } }).success, false, 'la classe reste à la conception');
  const deux = { cle: 'x', nom: 'X', degats: '1d6' };
  assert.equal(verifierFicheCombat({ ...f, coque: { source: 'conception', conception: 'le-heron', ajustements: { armes_en_plus: [deux, deux] } } })?.champ, 'coque.ajustements.armes_en_plus.1.cle');
});

test('ce qu’une rencontre ajuste n’est jamais proposé à la fiche', () => {
  const f = lue(SAISIE);
  const e = entrer(f, { ajustements: { pc: 9, competence: 3, bonus: { harpon: 7 } } });
  assert.deepEqual(dites(e, f), []);
});

test('un vaisseau improvisé n’a pas de ligne ; sa fiche dit ses chiffres et ses armes du moment, pas ses blessures', () => {
  const f = lue(SAISIE);
  let e = entrer(f, { source: null });
  e = jouer(e, 'regler', { ca: 17, competence: 2 });
  e = jouer(e, 'arme', { id: 'laser', garde: false });
  e = plier(e, [ecartCoque(E, -9)]);
  assert.deepEqual(lignesFiche(e, f), []);
  const neuve = ficheDeVaisseau(e);
  assert.ok(schemaFicheCombat.safeParse(neuve).success);
  assert.equal(verifierFicheCombat(neuve, 'univers'), null);
  assert.ok(neuve.coque.source === 'saisie' && neuve.equipage.genre === 'pnj');
  assert.deepEqual([neuve.coque.pv, neuve.coque.ca, neuve.coque.armes.map((a) => a.cle), neuve.coque.systemes, neuve.equipage.competence, neuve.equipage.bonus],
    [30, 17, ['laser-2', 'harpon'], ['Baie de soin'], 2, { 'laser-2': 4, harpon: 2 }]);
});

test('une arme sans dégâts de la conception ne manque plus de rien une fois retirée ou chiffrée sur la fiche', () => {
  const lue = { cle: 'le-heron', profil: { ...PROFIL, armes: [{ cle: 'tube', nom: 'Tube', degats: '', perforant: 0, traits: [] }], alertes: [{ code: 'arme_sans_degats' as const, cle: 'tube' }] } };
  const manques = (armes?: object) => resoudreFicheCombat({ ...CONCUE, coque: { ...CONCUE.coque, ...(armes ? { ajustements: { armes } } : {}) } } as FicheCombat, lue).manques.map((m) => m.quoi);
  assert.deepEqual([manques(), manques({ tube: null }), manques({ tube: { nom: 'Tube', degats: '2d6' } })], [['arme_sans_degats'], [], []]);
});
