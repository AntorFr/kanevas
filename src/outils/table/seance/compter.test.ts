// What counts in a journal (session model § 3.3, § 3.4), on journals written by hand: undo, redo, replace, reset.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  compter, dernierGeste, ecartCompte, entreeCompte, pourquoi, projections, refusAnnulable, refusRetablir, suite, type Ligne, type LigneLue,
} from './compter.js';
import { schemaEntree, type Entree } from './entree.js';

/** A row: `n` is its rank and the number of its id; one delta on the space `x` unless said otherwise. */
const l = (n: number, plus: Partial<Entree> = {}, pliee = true): LigneLue => ({
  rang: n, public: null, pliee,
  entree: schemaEntree.parse({
    v: 1, id: `srv.${n}`, le: `2030-01-09T20:00:${String(n).padStart(2, '0')}Z`, sorte: 'essai/duel:coup', forme: 1, regles: 1, acteur: { compte: 1, role: 'mj', porte: 'ecran' },
    donnees: {}, ecarts: [{ espace: 'x', chemin: '/v', g: 'nombre', delta: 1 }], annulable: 'toujours', ...plus,
  }),
});
const annuler = (n: number, cible: number) => l(n, { sorte: 'table/socle:annuler', cible: `srv.${cible}`, ecarts: [], annulable: 'jamais', donnees: { cible: `srv.${cible}` } });
const retablir = (n: number, cible: number) => ({ ...annuler(n, cible), entree: { ...annuler(n, cible).entree, sorte: 'table/socle:retablir' } });
const remettre = (n: number, repere: string, espaces = ['x'], episode?: string) =>
  l(n, { sorte: 'table/socle:remettre', donnees: { espaces, repere }, ecarts: [], annulable: 'dernier', ...(episode ? { ou: { episode } } : {}) });
/** The numbers of the entries that count. */
const comptent = (j: Ligne[]) => { const c = compter(j); return (j as LigneLue[]).filter((x) => entreeCompte(c, x)).map((x) => x.rang); };
const ecartsComptent = (j: Ligne[]) => { const c = compter(j); return (j as LigneLue[]).filter((x) => x.entree.ecarts.some((e) => ecartCompte(c, x, e))).map((x) => x.rang); };

test('annuler emporte la cible et ses filles, en cascade ; rétablir les rend', () => {
  const j = [l(1), l(2, { cause: 'srv.1' }), l(3, { cause: 'srv.2' }), l(4), annuler(5, 1)];
  assert.deepEqual(comptent(j), [4, 5]);
  assert.deepEqual(projections(j).annulations, [1, 2, 3].map((n) => ({ cible: `srv.${n}`, par: 'srv.5', motif: 'annulee' })));
  assert.deepEqual(comptent([...j, retablir(6, 5)]), [1, 2, 3, 4, 6]);
  assert.deepEqual(comptent([...j, retablir(6, 5), annuler(7, 1)]), [4, 6, 7], 'on peut annuler de nouveau');
});

test('une fille déjà annulée seule le reste quand on rétablit sa mère', () => {
  const j = [l(1), l(2, { cause: 'srv.1' }), annuler(3, 2), annuler(4, 1)];
  assert.deepEqual(comptent([...j, retablir(5, 4)]), [1, 3, 5]);
});

test('changer : un seul règlement compte ; annuler le changement rend le premier, annuler le premier emporte les deux', () => {
  const j = [l(1), l(2, { cause: 'srv.1' }), l(3, { cause: 'srv.1', remplace: 'srv.2' })];
  assert.deepEqual(comptent(j), [1, 3]);
  assert.deepEqual(projections(j).annulations, [{ cible: 'srv.2', par: 'srv.3', motif: 'remplacee' }]);
  assert.deepEqual(comptent([...j, annuler(4, 3)]), [1, 2, 4]);
  assert.deepEqual(comptent([...j, annuler(4, 2)]), [1, 4]);
  assert.deepEqual(comptent([...j, annuler(4, 1)]), [4]);
});

test('changer deux fois ne fait pas revenir le premier règlement', () => {
  const j = [l(1), l(2, { remplace: 'srv.1' }), l(3, { remplace: 'srv.2' })];
  assert.deepEqual(comptent(j), [3]);
  assert.deepEqual(comptent([...j, annuler(4, 3)]), [2, 4]);
});

test('une entrée remplacée emporte ses autres filles, pas celle qui la remplace ni les filles de celle-ci', () => {
  const j = [l(1), l(2, { cause: 'srv.1' }), l(3, { cause: 'srv.1', remplace: 'srv.1' }), l(4, { cause: 'srv.3' })];
  assert.deepEqual(comptent(j), [3, 4]);
  assert.deepEqual(comptent([...j, annuler(5, 3)]), [1, 2, 5]);
});

test('une remise ne touche que ses espaces, du repère à elle ; ce qui était annulé pendant l\'étape le reste', () => {
  const deux = { ecarts: [{ espace: 'x', chemin: '/v', g: 'nombre' as const, delta: 1 }, { espace: 'y', chemin: '/v', g: 'nombre' as const, delta: 1 }] };
  const j: Ligne[] = [l(1), l(2, { ou: { repere: 'etape-2' } }), l(3, deux), l(4, deux), annuler(5, 4), remettre(6, 'etape-2'), l(7)];
  assert.deepEqual(projections(j).remises, [{ par: 'srv.6', espace: 'x', du_rang: 2, au_rang: 6 }]);
  assert.deepEqual(ecartsComptent(j), [1, 3, 7], 'la troisième compte encore ailleurs');
  const c = compter(j);
  const [e2, e3, e4] = [j[1], j[2], j[3]] as LigneLue[];
  assert.deepEqual([pourquoi(c, e2!), pourquoi(c, e3!), pourquoi(c, e4!)], ['remise', null, 'annulee']);
  assert.deepEqual(ecartsComptent([...j, annuler(8, 6)]), [1, 2, 3, 7], 'annuler la remise rend ce qu\'elle avait ôté');
});

test('deux entrées portent le même repère : la dernière qui compte, et dans le même épisode', () => {
  const debut = (n: number, episode: string) => l(n, { ou: { repere: 'debut', episode } });
  const j = [debut(1, 'a'), debut(2, 'b'), debut(3, 'a'), annuler(4, 3)];
  assert.equal(projections([...j, remettre(5, 'debut', ['x'], 'a')]).remises[0]!.du_rang, 1);
  assert.equal(projections([...j, remettre(5, 'debut', ['x'], 'b')]).remises[0]!.du_rang, 2);
});

test('la plage d\'une remise se juge sur le journal d\'alors : annuler plus tard l\'entrée du repère ne la déplace pas', () => {
  const j = [l(1, { ou: { repere: 'r' } }), l(2, { ou: { repere: 'r' } }), remettre(3, 'r')];
  assert.equal(projections([...j, annuler(4, 2)]).remises[0]!.du_rang, 2);
});

test('« dernier » se compte en gestes : ni les annulations, ni ce qui ne compte plus, ni les filles', () => {
  const tour = (n: number) => l(n, { annulable: 'dernier' });
  const j: Ligne[] = [l(1), tour(2), l(3, { cause: 'srv.2' }), tour(4), l(5, { cause: 'srv.4' })];
  assert.equal(refusAnnulable(j, 'srv.4'), null);
  assert.equal(refusAnnulable(j, 'srv.2')!.code, 'pas_le_dernier');
  assert.equal(refusAnnulable([...j, annuler(6, 4)], 'srv.2'), null, 'les deux tours se défont l\'un après l\'autre');
});

test('« dernier » regarde son épisode, ou toute la séance hors épisode', () => {
  const dans = (n: number, episode?: string) => l(n, { annulable: 'dernier', ...(episode ? { ou: { episode } } : {}) });
  const j = [dans(1, 'a'), dans(2), dans(3, 'b')];
  assert.equal(refusAnnulable(j, 'srv.1'), null);
  assert.equal(refusAnnulable(j, 'srv.2')!.code, 'pas_le_dernier');
});

test('« repere » tient jusqu\'au repère suivant du même épisode ; « jamais » ne s\'annule jamais, même par sa mère', () => {
  const j = [l(1, { annulable: 'repere', ou: { episode: 'a' } }), l(2, { ou: { episode: 'b', repere: 'x' } }), l(3, { ou: { episode: 'a' } })];
  assert.equal(refusAnnulable(j, 'srv.1'), null);
  assert.equal(refusAnnulable([...j, l(4, { ou: { episode: 'a', repere: 'etape-2' } })], 'srv.1')!.code, 'repere_passe');
  assert.equal(refusAnnulable([l(1), l(2, { cause: 'srv.1', annulable: 'jamais' })], 'srv.1')!.code, 'non_annulable');
  assert.equal(refusAnnulable(j, 'srv.9')!.code, 'entree_inconnue');
});

test('rétablir : refusé quand une autre entrée qui compte a écrit le même champ depuis, ou un champ qui le tient', () => {
  const sur = (n: number, chemin: string, plus: Partial<Entree> = {}) => l(n, { ecarts: [{ espace: 'x', chemin, g: 'valeur', apres: n }], ...plus });
  const j = [sur(1, '/a/b'), annuler(2, 1)];
  assert.equal(refusRetablir(j, 'srv.2'), null);
  for (const chemin of ['/a/b', '/a', '/a/b/c']) assert.equal(refusRetablir([...j, sur(3, chemin)], 'srv.2')?.code, 'ecrit_depuis', chemin);
  assert.equal(refusRetablir([...j, sur(3, '/a/c')], 'srv.2'), null, 'un autre champ ne gêne pas');
  assert.equal(refusRetablir([...j, l(3, { ecarts: [{ espace: 'y', chemin: '/a/b', g: 'valeur', apres: 3 }] })], 'srv.2'), null, 'ni un autre espace');
  assert.equal(refusRetablir([...j, sur(3, '/a/b'), annuler(4, 3)], 'srv.2'), null, 'ni une entrée qui ne compte plus');
  assert.equal(refusRetablir([sur(1, '/a/b'), sur(2, '/a/b'), annuler(3, 1)], 'srv.3'), null, 'ni ce qui était écrit avant l\'annulation');
  assert.equal(refusRetablir([sur(1, '/a/b'), l(2, { cause: 'srv.1' }), annuler(3, 1), l(4)], 'srv.3')?.code, 'ecrit_depuis', 'une fille rendue compte aussi');
});

test('rétablir deux annulations, dans un ordre ou dans l\'autre, n\'est pas un conflit ; faire revivre deux entrées qui n\'ont jamais compté ensemble en est un', () => {
  const deux: Ligne[] = [l(1), l(2), annuler(3, 1), annuler(4, 2)];
  assert.equal(refusRetablir([...deux, retablir(5, 4)], 'srv.3'), null);
  assert.equal(refusRetablir([...deux, retablir(5, 3)], 'srv.4'), null);
  const rejouee: Ligne[] = [l(1), annuler(2, 1), l(3), annuler(4, 3), retablir(5, 2)];
  assert.deepEqual(comptent(rejouee), [1, 4, 5]);
  assert.equal(refusRetablir(rejouee, 'srv.4')?.code, 'ecrit_depuis', 'la plus vieille compte de nouveau : la seconde ne revient pas à côté');
  const remise: Ligne[] = [l(1, { ou: { repere: 'r' } }), l(2), annuler(3, 2), l(4), remettre(5, 'r')];
  assert.equal(refusRetablir(remise, 'srv.3')?.code, 'ecrit_depuis', 'une remise les cache, mais l\'annuler rendrait les deux');
});

test('rétablir : ce qui n\'est pas une annulation qui tient se refuse', () => {
  const j = [l(1), annuler(2, 1)];
  assert.equal(refusRetablir(j, 'srv.1')?.code, 'cible_invalide');
  assert.equal(refusRetablir(j, 'srv.9')?.code, 'entree_inconnue');
  assert.equal(refusRetablir([...j, retablir(3, 2)], 'srv.2')?.code, 'deja_retablie');
  assert.equal(refusRetablir([l(1), l(2, { cause: 'srv.1' }), annuler(3, 2), annuler(4, 1)], 'srv.3')?.code, 'sans_effet', 'sa mère est annulée aussi');
});

test('le bouton « Annuler » vise le dernier geste qui compte, de ce compte en ligne, sa mère si elle est du même toucher', () => {
  const autre = { acteur: { compte: 2, role: 'mj' as const, porte: 'ecran' as const } };
  const memeHeure = { le: '2030-01-09T20:00:03Z' };
  const j: Ligne[] = [l(1), l(2, { cause: 'srv.1' }), l(3, memeHeure), l(4, { ...memeHeure, cause: 'srv.3' }), l(5, autre), annuler(6, 5)];
  assert.equal(dernierGeste(j)!.entree.id, 'srv.3');
  assert.equal(dernierGeste(j.slice(0, 2))!.entree.id, 'srv.2', 'une mère d\'un autre toucher n\'est pas visée');
  assert.equal(dernierGeste(j.slice(0, 5))!.entree.id, 'srv.5');
  assert.equal(dernierGeste(j.slice(0, 5), 1)!.entree.id, 'srv.3');
  assert.equal(dernierGeste([]), null);
});

test('une entrée illisible ou non pliée garde son rang et n\'a aucun effet', () => {
  const j: Ligne[] = [l(1), { rang: 2, illisible: true }, { ...annuler(3, 1), pliee: false }, l(4, {}, false)];
  assert.deepEqual(projections(j), { annulations: [], remises: [] });
  assert.equal(entreeCompte(compter(j), j[0] as LigneLue), true);
  assert.equal(entreeCompte(compter(j), j[3] as LigneLue), false);
});

test('ajouter une ligne donne le même compte que tout relire, et un nœud de liens ne bloque rien', () => {
  const lignes = [l(1), l(2, { cause: 'srv.1' }), annuler(3, 1), l(4, { cause: 'srv.1' }), l(5, { ou: { repere: 'r' } }), l(6), remettre(7, 'r'), l(8, { remplace: 'srv.6' }), retablir(9, 3), l(10)];
  let j: readonly Ligne[] = [];
  for (const x of lignes) {
    j = suite(j, x);
    const [a, b] = [compter(j), compter([...j])];
    assert.deepEqual([[...a.sans], a.remises, [...a.entrees.keys()]], [[...b.sans], b.remises, [...b.entrees.keys()]], `après ${x.rang}`);
  }
  const noeud = [l(1, { cause: 'srv.2', remplace: 'srv.1' }), l(2, { cause: 'srv.1', remplace: 'srv.1' }), l(3, { cause: 'srv.1', remplace: 'srv.1' }), { ...annuler(4, 1), entree: { ...annuler(4, 1).entree, cause: 'srv.1' } }];
  assert.doesNotThrow(() => compter(noeud));
});
