// Black-box test of the delivered library and its rule of activity (B-141, B-143, B-145, AD-agentique-1/2).
// World: the stub's starting data (« Éneria d'essai » follows a system where swn/galaxie is on, « Univers ancien »
// has a system where the tool is not offered).
//
// TEST PLAN
//   nominal   : tool on → base + « Trajet dans la galaxie »
//   bords     : tool forced off at universe level → base only; forced back on over a system off → both; not-applicable system → base only; unknown universe → base only
//   audience  : {mj:false} same as {mj:true}
//   ouEstActif: « Partout » / « Là où l'outil Galaxie est activé »
//   octets    : INSTRUCTION_SYSTEME is the exact former text
//   lecture   : re-read at each call (no stored state); the registry names no tool
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';

async function monde() {
  const { openDb, migrate } = await import('../../db/db.js');
  const { semerMonde } = await import('../../routes/monde-semis.js');
  const { SEMIS_CARTE_SPATIALE } = await import('../../outils/swn/monde-carte-spatiale.js');
  const { assurerCompte } = await import('../comptes.js');
  const outils = await import('../outils.js');
  const el = await import('./elements.js');
  const db = openDb(':memory:');
  migrate(db);
  semerMonde(db, SEMIS_CARTE_SPATIALE);
  const un = (nom: string) => (db.prepare('SELECT id FROM univers WHERE nom = ?').get(nom) as { id: number }).id;
  return { db, un, antor: assurerCompte(db, 'antor').id, outils, el };
}
// « Rappel du système » (ajoutée, importée dans le système d'essai, AD-sourcesys-4) est active à Éneria : ces tests suivent la skill de l'outil.
const cles = (l: { cle: string }[]) => l.map((e) => e.cle).filter((c) => !c.startsWith('ajoute:'));

test('outil activé → base et Trajet dans la galaxie', async () => {
  const { db, un, el } = await monde();
  const l = el.elementsActifs(db, un("Éneria d'essai"), { mj: true });
  assert.deepEqual(cles(l), ['base', 'trajet-galaxie']);
  assert.deepEqual(l.map((e) => e.sorte), ['instruction', 'skill', 'skill']);
  assert.equal(l[2].nom, 'Rappel du système');
  assert.equal(l[1].nom, 'Trajet dans la galaxie');
  assert.ok(l[1].contenu.includes('swn_galaxie_trajet'));
});

test('outil désactivé pour l’univers → base seule ; réactivé → les deux', async () => {
  const { db, un, antor, outils, el } = await monde();
  const u = un("Éneria d'essai");
  outils.poserActivation(db, antor, { niveau: 'univers', id: u }, 'swn/galaxie', false);
  assert.deepEqual(cles(el.elementsActifs(db, u, { mj: true })), ['base']);
  outils.poserActivation(db, antor, { niveau: 'univers', id: u }, 'swn/galaxie', true);
  assert.deepEqual(cles(el.elementsActifs(db, u, { mj: true })), ['base', 'trajet-galaxie']);
});

test('outil désactivé au niveau du système → base seule ; forcé dans un univers → les deux', async () => {
  const { db, un, antor, outils, el } = await monde();
  const u = un("Éneria d'essai");
  const sys = (db.prepare('SELECT systeme_id AS s FROM univers WHERE id = ?').get(u) as { s: number }).s;
  outils.poserActivation(db, antor, { niveau: 'systeme', id: sys }, 'swn/galaxie', false);
  assert.deepEqual(cles(el.elementsActifs(db, u, { mj: true })), ['base']);
  outils.poserActivation(db, antor, { niveau: 'univers', id: u }, 'swn/galaxie', true);
  assert.deepEqual(cles(el.elementsActifs(db, u, { mj: true })), ['base', 'trajet-galaxie']);
});

test('système non applicable ou univers inconnu → base seule, sans lever', async () => {
  const { db, un, el } = await monde();
  assert.deepEqual(cles(el.elementsActifs(db, un('Univers ancien'), { mj: true })), ['base']);
  assert.deepEqual(cles(el.elementsActifs(db, 999999, { mj: true })), ['base']);
});

test('audience joueur : les mêmes éléments que le MJ', async () => {
  const { db, un, el } = await monde();
  for (const nom of ["Éneria d'essai", 'Univers ancien']) {
    assert.deepEqual(el.elementsActifs(db, un(nom), { mj: false }), el.elementsActifs(db, un(nom), { mj: true }));
  }
});

test('ouEstActif : Partout / Là où l’outil Galaxie est activé', async () => {
  const { db, un, el } = await monde();
  const [base, skill] = el.elementsActifs(db, un("Éneria d'essai"), { mj: true });
  assert.equal(el.ouEstActif(db, base), 'Partout');
  assert.equal(el.ouEstActif(db, skill), "Là où l'outil Galaxie est activé");
});

test('INSTRUCTION_SYSTEME : octet pour octet l’ancien texte', async () => {
  const { INSTRUCTION_SYSTEME } = await import('./instruction.js');
  // The text as it stood before the library took it over (commit 2b6e5db9^), frozen by its digest: the merge-base moves.
  const { createHash } = await import('node:crypto');
  assert.equal(
    createHash('sha256').update(INSTRUCTION_SYSTEME).digest('hex'),
    '5e468c9f7978f224313b7370da13fcd5ab95d4f63d601e39a319db7b0dee88bc',
  );
  assert.equal(INSTRUCTION_SYSTEME.endsWith('\n'), false);
});

test('le registre ne nomme aucun outil de la skill ; aucun secret dans les textes livrés', async () => {
  const src = readFileSync(new URL('../../outils/registre.ts', import.meta.url), 'utf8');
  assert.equal(/galaxie|trajet|elementsAgentiques/.test(src), false);
  const { db, un, el } = await monde();
  for (const e of el.elementsActifs(db, un("Éneria d'essai"), { mj: false })) {
    assert.ok(e.contenu.length > 0 && e.description.length > 0 && e.nom.length > 0);
    assert.equal(/eneria|kvs_|token/i.test(e.contenu), false, e.cle);
  }
});
