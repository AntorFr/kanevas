import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';

const { migrate, openDb } = await import('../../db/db.js');
const { semerMondeOutilsSwn } = await import('../../outils/swn/monde-carte-spatiale.js');
const { pointsDeCommandement, POSTES_VAISSEAU, postesSansCompetence, REGLES_DE_POSTE, valeursEquipier } = await import('../../outils/swn/seance/equipage-joueurs.js');
const { appliquerCatalogue } = await import('../catalogues.js');
const { poserActivation } = await import('../outils.js');
const p = await import('./personnages.js');
const { lireEquipageJoueurs } = await import('./equipage-joueurs.js');

/** Two invented characters: a pilot and gunner in heavy armour, linked to Léa, and a mechanic linked to nobody. */
function monde() {
  const db = openDb(':memory:');
  migrate(db);
  semerMondeOutilsSwn(db);
  const compte = (n: string) => ({ compteId: (db.prepare('SELECT id FROM comptes WHERE username = ?').get(n) as { id: number }).id });
  const u = (db.prepare('SELECT id FROM univers WHERE nom = ?').get("Éneria d'essai") as { id: number }).id;
  const antor = compte('antor');
  const lea = compte('lea');
  const univers = { niveau: 'univers' as const, id: u };
  poserActivation(db, antor.compteId, univers, 'swn/personnages', true);
  const e = (cle: string, nom: string, donnees: Record<string, unknown> = {}) => ({ cle, nom, donnees });
  const r = appliquerCatalogue(db, antor, univers, 'swn/personnages', {
    catalogue: 'swn/personnages', version: 'equipage-1',
    competences: [e('tir', 'Tir', { combat: true }), e('pilotage', 'Pilotage'), e('reparation', 'Réparation'), e('programmation', 'Programmation')],
    origines: [e('docker', 'Docker', { code_competence_gratuite: 'pilotage', codes_competences_rapides: ['pilotage', 'tir', 'reparation'] }),
      e('atelier', 'Atelier', { code_competence_gratuite: 'reparation', codes_competences_rapides: ['reparation', 'programmation', 'pilotage'] })],
    classes: [e('baroudeur', 'Baroudeur', { code: 'guerrier' })],
    talents: [e('robuste', 'Robuste', { type: 'combat', effets_calc: { pv_par_niveau: 1 } }), e('sociable', 'Sociable', { type: 'non_combat' })],
    especes: [e('humain', 'Humaine')],
    equipement: [e('pistolet', 'Pistolet', { categorie: 'arme_distance', degats: '1d6', attribut: 'DEX', competence: 'tir', enc: 1 })],
  });
  assert.equal(r.refusTotal, 0, JSON.stringify(r.refus));
  const poser = (nom: string, attributs: Record<string, number>, historique: string, gains: string[], compteId: number | null) => p.poserPersonnage(db, antor, u, {
    nom, xp: 0, credits: 0, compteId,
    histoire: { classe: 'baroudeur', identite: { nom }, equipement: [{ ligne: 1, id: 'pistolet' }], creation: {
      methode: 'repartition', attributs, espece: 'humain', historique, mode_historique: 'rapide',
      gains_historique: gains.map((code) => ({ table: 'rapide', code })), talents: [{ id: 'sociable' }, { id: 'robuste', source: 'guerrier' }], loisir: 'reparation', de_pv: 4 } },
  });
  return { db, u, antor, lea,
    ilda: poser('Ilda Roc', { FOR: 10, DEX: 14, CON: 12, INT: 11, SAG: 9, CHA: 7 }, 'docker', ['tir', 'reparation'], lea.compteId),
    taro: poser('Taro Vint', { FOR: 9, DEX: 7, CON: 10, INT: 14, SAG: 11, CHA: 12 }, 'atelier', ['programmation', 'pilotage'], null) };
}

test('les chiffres d’un PJ à bord sont ceux de sa fiche', () => {
  const m = monde();
  const r = lireEquipageJoueurs(m.db, m.antor, m.u, [{ personnage: m.ilda.cle, postes: ['passerelle'] }, { personnage: m.taro.cle, postes: ['ingenierie'] }]);
  assert.deepEqual([r.pc, r.introuvables, r.competencesInconnues], [3, [], ['commandement']]);
  for (const [i, id] of [m.ilda.id, m.taro.id].entries()) {
    const { fiche } = p.lirePersonnage(m.db, m.antor, m.u, id);
    const { nom, valeurs } = r.equipiers[i]!;
    const niveau = (cle: string): number | null => fiche.competences.find((c: { cle: string }) => c.cle === cle)?.niveau ?? null;
    const mieux = Math.max(fiche.mods.INT, fiche.mods.DEX);
    assert.equal(nom, fiche.identite.nom);
    assert.deepEqual([valeurs.postes.passerelle.niveau, valeurs.postes.passerelle.test], [niveau('pilotage'), (niveau('pilotage') ?? -1) + mieux]);
    assert.deepEqual([valeurs.postes.ingenierie.niveau, valeurs.postes.ingenierie.test], [niveau('reparation'), (niveau('reparation') ?? -1) + fiche.mods.INT]);
    assert.deepEqual([valeurs.degats, valeurs.initiative], [mieux, mieux]);
    // Le pistolet de sa fiche se tire avec la DEX : même calcul, à l'attribut près.
    assert.equal(valeurs.toucher - mieux, fiche.armes[0].toucher - fiche.mods.DEX);
  }
  assert.equal(r.equipiers[0]!.valeurs.postes.passerelle.attribut, 'DEX');
  assert.equal(r.equipiers[1]!.valeurs.postes.artillerie.niveau, null, 'Taro n’a pas appris le tir');
});

test('un personnage que le lecteur ne voit pas répond comme un inconnu, et compte à bord', () => {
  const m = monde();
  const vu = (acteur: { compteId: number }, cle: string) => lireEquipageJoueurs(m.db, acteur, m.u, [{ personnage: cle, postes: ['artillerie'] }]);
  const etrangere = { compteId: 999_999 };
  for (const [acteur, cle] of [[m.antor, 'nul-ne-sait'], [etrangere, m.ilda.cle], [etrangere, 'nul-ne-sait']] as const) {
    assert.deepEqual(vu(acteur, cle), { pc: 4, equipiers: [], introuvables: [cle], competencesInconnues: [] });
  }
  assert.equal(vu(m.lea, m.ilda.cle).equipiers.length, 1, 'le sien, un joueur le lit');
});

test('points de commandement : 5 moins ceux qui tiennent un poste, capitaine stellaire à son poste compris', () => {
  const a = (...postes: string[]) => ({ postes });
  assert.equal(pointsDeCommandement([]), 5);
  assert.equal(pointsDeCommandement([a(), a()]), 4, 'quelqu’un à bord compte au moins pour un');
  assert.equal(pointsDeCommandement([a('passerelle', 'comms'), a('artillerie'), a()]), 3);
  assert.equal(pointsDeCommandement([a('passerelle'), a('artillerie'), { postes: ['capitaine'], capitaine_stellaire: true }]), 4);
  assert.equal(pointsDeCommandement([{ postes: ['comms'], capitaine_stellaire: true }]), 4, 'hors de son poste, rien');
  assert.equal(pointsDeCommandement(Array.from({ length: 7 }, () => a('artillerie'))), 0);
});

test('un PNJ à bord prend un poste sans fiche de personnage', () => {
  const m = monde();
  const r = lireEquipageJoueurs(m.db, m.antor, m.u, [{ personnage: m.ilda.cle, postes: ['passerelle'] }, { personnage: null, postes: ['artillerie'] }]);
  assert.deepEqual([r.pc, r.equipiers.length, r.introuvables], [3, 1, []]);
});

test('le malus d’armure pèse sur le test, pas sur le tir ; à égalité l’intelligence l’emporte', () => {
  const fiche = { mods: { INT: 1, DEX: 1, CHA: 0 }, bonus_attaque: 2, malus_tests: { INT: -2 }, competences: [{ cle: 'tir', niveau: 1 }, { cle: 'pilotage', niveau: 0 }] };
  const v = valeursEquipier(fiche);
  assert.deepEqual(v.postes.passerelle, { competence: 'pilotage', niveau: 0, attribut: 'INT', test: -1 });
  assert.deepEqual([v.toucher, v.degats, v.initiative], [4, 1, 1]);
  assert.equal(valeursEquipier({ ...fiche, competences: [] }).toucher, 1, 'non appris : −2 à l’attaque, comme sur la fiche');
});

test('un système qui nomme autrement ses compétences donne sa table', () => {
  const regles = { ...REGLES_DE_POSTE, passerelle: { competences: ['navigation'] as [string], attributs: ['SAG'] as const } };
  const v = valeursEquipier({ mods: { SAG: 2 }, competences: [{ cle: 'navigation', niveau: 1 }] }, regles);
  assert.deepEqual(v.postes.passerelle, { competence: 'navigation', niveau: 1, attribut: 'SAG', test: 3 });
});

test('les deux familles de clés donnent les mêmes chiffres, et une compétence absente du catalogue se dit', () => {
  const niveaux = [2, 1, 3, 0, 1];
  const fiche = (n: 0 | 1) => ({ mods: { INT: 1, DEX: 2, CHA: 1 }, bonus_attaque: 1, competences: POSTES_VAISSEAU.map((p, i) => ({ cle: REGLES_DE_POSTE[p].competences[n]!, niveau: niveaux[i]! })) });
  const [francaise, anglaise] = [valeursEquipier(fiche(0)), valeursEquipier(fiche(1))];
  assert.deepEqual(POSTES_VAISSEAU.map((p) => anglaise.postes[p].competence), ['pilot', 'shoot', 'fix', 'program', 'lead']);
  for (const p of POSTES_VAISSEAU) assert.deepEqual({ ...anglaise.postes[p], competence: '' }, { ...francaise.postes[p], competence: '' });
  assert.deepEqual([anglaise.postes.passerelle.test, anglaise.toucher], [4, 4]);
  assert.deepEqual(postesSansCompetence(new Set(['pilot', 'shoot', 'fix', 'program', 'lead'])), []);
  assert.deepEqual(postesSansCompetence(new Set(['pilot', 'tir', 'fix', 'program'])), [{ poste: 'capitaine', competence: 'commandement' }]);
});
