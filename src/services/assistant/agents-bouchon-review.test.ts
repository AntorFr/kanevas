// Review tests of the stub agents of « Essai Kanka » (AD-agents-5, AD-78), through `repondre`, no network, no token.
//
// TEST PLAN
//   mj chef       : « demande à l'agent « Chef de faction » : crée une fiche … » → réponse de l'agent, événement, fiche existe
//   mj veilleur   : Veilleur n'a pas creer_fiche → outil non disponible, aucune fiche
//   joueur        : système liste Veilleur et pas Chef ; demande à Chef → « Introuvable. », aucune fiche ; Veilleur répond
//   panne         : « panne » → « L'agent n'a pas répondu. », sans faux jeton, sans fiche
//   limites       : agent inconnu, casse du nom, sans guillemets, demande sans corps ; message sans règle d'agent inchangé
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';

async function monde() {
  const { openDb, migrate } = await import('../../db/db.js');
  const { semerBouchon } = await import('../../bouchon/depart.js');
  const { assurerCompte } = await import('../comptes.js');
  const { repondre } = await import('./repondre.js');
  const { compositionAssistant } = await import('./elements.js');
  const db = openDb(':memory:');
  migrate(db);
  semerBouchon(db);
  const u = (db.prepare("SELECT id FROM univers WHERE nom = 'Essai Kanka'").get() as { id: number }).id;
  const antor = assurerCompte(db, 'antor').id;
  const lea = assurerCompte(db, 'lea').id;
  const nb = () => (db.prepare('SELECT count(*) n FROM fiches').get() as { n: number }).n;
  const dire = (c: number, m: string) => repondre(db, c, u, m, [], { config: { KANEVAS_STUB: '1' } as any });
  return { db, u, antor, lea, nb, dire, compositionAssistant };
}

test('MJ : « Chef de faction » crée la fiche — réponse de l’agent, événement, fiche existe', async () => {
  const w = await monde();
  const avant = w.nb();
  const r = await w.dire(w.antor, 'demande à l’agent « Chef de faction » : crée une fiche « Les Corbeaux »');
  assert.equal(w.nb(), avant + 1);
  assert.ok(w.db.prepare("SELECT 1 FROM fiches WHERE titre = 'Les Corbeaux'").get());
  assert.ok(r.reponse.includes('Les Corbeaux'), r.reponse);
  assert.ok(r.evenements.length >= 1);
  assert.ok(JSON.stringify(r.evenements).includes('Les Corbeaux'));
  await w.db.close?.();
});

test('MJ : « Veilleur » ne peut pas créer — outil non disponible, aucune fiche', async () => {
  const w = await monde();
  const avant = w.nb();
  const r = await w.dire(w.antor, 'demande à l’agent « Veilleur » : crée une fiche « Fantôme »');
  assert.equal(w.nb(), avant);
  assert.equal(w.db.prepare("SELECT 1 FROM fiches WHERE titre = 'Fantôme'").get(), undefined);
  assert.match(r.reponse, /ne fait pas partie de ceux dont vous disposez/);
  assert.equal(r.evenements.length, 0);
});

test('joueur : voit Veilleur, pas Chef de faction ; Chef → « Introuvable. » sans fiche ; Veilleur répond', async () => {
  const w = await monde();
  const sj = w.compositionAssistant(w.db, w.u, { mj: false });
  assert.ok(sj.includes('Veilleur'));
  assert.equal(sj.includes('Chef de faction'), false);
  const sm = w.compositionAssistant(w.db, w.u, { mj: true });
  assert.ok(sm.includes('Veilleur') && sm.includes('Chef de faction'));
  const avant = w.nb();
  const r = await w.dire(w.lea, 'demande à l’agent « Chef de faction » : crée une fiche « Intrus »');
  assert.equal(r.reponse, 'Introuvable.');
  assert.equal(r.evenements.length, 0);
  assert.equal(w.nb(), avant);
  const v = await w.dire(w.lea, 'demande à l’agent « Veilleur » : crée une fiche « Intrus »');
  assert.equal(w.nb(), avant);
  assert.match(v.reponse, /ne fait pas partie de ceux dont vous disposez/);
  assert.notEqual(v.reponse, 'Introuvable.');
});

test('panne : « L’agent n’a pas répondu. » sans le faux jeton ni fiche, pour le MJ comme pour le joueur', async () => {
  const w = await monde();
  const avant = w.nb();
  for (const [c, nom] of [[w.antor, 'Chef de faction'], [w.antor, 'Veilleur'], [w.lea, 'Veilleur']] as const) {
    const r = await w.dire(c, `demande à l’agent « ${nom} » : panne`);
    assert.equal(r.reponse, "L'agent n'a pas répondu.");
    assert.equal(JSON.stringify(r).includes('sk-ant'), false);
    assert.equal(JSON.stringify(r).includes('FAUX'), false);
    assert.equal(r.evenements.length, 0);
  }
  assert.equal(w.nb(), avant);
});

test('limites : agent inconnu, apostrophe droite, sans demande ; « panne » seul hors agent', async () => {
  const w = await monde();
  const avant = w.nb();
  assert.equal((await w.dire(w.antor, "demande à l'agent « Inconnu » : crée une fiche « X »")).reponse, 'Introuvable.');
  const r = await w.dire(w.antor, "demande à l'agent « Chef de faction » : crée une fiche « Droit »");
  assert.equal(w.nb(), avant + 1);
  assert.ok(r.reponse.includes('Droit'));
  const casse = await w.dire(w.antor, 'demande à l’agent « chef de faction » : crée une fiche « Casse »');
  assert.ok(casse.reponse.length > 0);
  const vide = await w.dire(w.antor, 'demande à l’agent « Chef de faction » : ');
  assert.ok(vide.reponse.length > 0);
  // A bare « panne » to the assistant itself must not leak a token either.
  let leve: unknown;
  try {
    const p = await w.dire(w.antor, 'panne');
    assert.equal(JSON.stringify(p).includes('FAUX'), false);
  } catch (e) {
    leve = e;
    assert.equal(String((e as Error).message).includes('FAUX'), false);
  }
  void leve;
});
