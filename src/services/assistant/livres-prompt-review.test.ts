// Review tests of the composed system text and `lire_skill` (B-145, AD-agentique-3/4/9).
// Seeded world: « Éneria d'essai » (swn/galaxie on, Antor GM, Léa player), « Univers ancien » (tool not offered).
//
// TEST PLAN
//   composition : tool-less universe = former text byte for byte; tool on = base first, no « Instructions » heading,
//                 « Skills disponibles » with name — description and never the body; player = GM; unknown universe = base
//   lire_skill  : body for the exact name; unknown / wrong case / padded / empty-ish → Introuvable., no event;
//                 absent without a skill (tool off, ancient system), absent on the MCP door
//   repondre    : the transport receives one string = composition; no skill → base only; the tool in the catalogue it gets
//   bouchon     : « trajet » in Éneria returns the body; a player too; without the skill → falls through, no crash
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';

const IMAGES = { nom: 'bouchon', generateur: (await import('../images/bouchon.js')).generateurBouchon } as never;

async function monde() {
  const { openDb, migrate } = await import('../../db/db.js');
  const { semerMonde } = await import('../../routes/monde-semis.js');
  const { SEMIS_CARTE_SPATIALE } = await import('../../outils/swn/monde-carte-spatiale.js');
  const { assurerCompte } = await import('../comptes.js');
  const outils = await import('../outils.js');
  const el = await import('./elements.js');
  const { catalogueDe } = await import('./catalogue.js');
  const { repondre } = await import('./repondre.js');
  const { INSTRUCTION_SYSTEME } = await import('./instruction.js');
  const db = openDb(':memory:');
  migrate(db);
  semerMonde(db, SEMIS_CARTE_SPATIALE);
  const un = (nom: string) => (db.prepare('SELECT id FROM univers WHERE nom = ?').get(nom) as { id: number }).id;
  const antor = assurerCompte(db, 'antor').id;
  const lea = assurerCompte(db, 'lea').id;
  const mira = assurerCompte(db, 'mira').id;
  const noms = (c: number, u: number, porte: 'assistant' | 'mcp') =>
    catalogueDe(db, c, u, { porte, images: IMAGES }).outils.map((o) => o.nom);
  const lire = async (c: number, u: number, nom: unknown) =>
    (await catalogueDe(db, c, u, { porte: 'assistant', images: IMAGES }).outils.find((o) => o.nom === 'lire_skill')!
      .executer(nom === undefined ? {} : { nom })) as any;
  return { db, un, antor, lea, mira, outils, el, noms, lire, repondre, INSTRUCTION_SYSTEME };
}

test('composition : sans l’outil, exactement l’ancien texte ; avec, base en tête puis Skills disponibles sans corps', async () => {
  const { db, un, el, INSTRUCTION_SYSTEME } = await monde();
  assert.equal(el.compositionAssistant(db, un('Univers ancien'), { mj: true }), INSTRUCTION_SYSTEME);
  const t = el.compositionAssistant(db, un("Éneria d'essai"), { mj: true });
  assert.ok(t.startsWith(`${INSTRUCTION_SYSTEME}\n\n`));
  assert.equal(t.includes('Instructions'), false);
  const reste = t.slice(INSTRUCTION_SYSTEME.length + 2);
  assert.ok(reste.startsWith('Skills disponibles\n'));
  const skill = el.elementsActifs(db, un("Éneria d'essai"), { mj: true }).find((e) => e.sorte === 'skill')!;
  assert.ok(reste.includes(`${skill.nom} — ${skill.description}`));
  assert.equal(t.includes('## Paramètres'), false);
  assert.equal(t.includes(skill.contenu), false);
  assert.equal(el.compositionAssistant(db, un("Éneria d'essai"), { mj: false }), t);
  assert.equal(el.compositionAssistant(db, 987654, { mj: true }), INSTRUCTION_SYSTEME);
});

test('lire_skill : le corps pour le nom exact ; inconnu, casse, espaces → Introuvable. sans événement', async () => {
  const { db, un, antor, lea, el, lire } = await monde();
  const u = un("Éneria d'essai");
  const corps = el.elementsActifs(db, u, { mj: true }).find((e) => e.sorte === 'skill')!.contenu;
  for (const c of [antor, lea]) {
    const r = await lire(c, u, 'Trajet dans la galaxie');
    assert.equal(r.ok, true);
    assert.equal(r.donnees.contenu, corps);
  }
  for (const nom of ['Inconnue', 'trajet dans la galaxie', ' Trajet dans la galaxie', 'trajet-galaxie', 'base', 'Trajet dans la galaxie\n']) {
    const r = await lire(antor, u, nom);
    assert.deepEqual([r.ok, r.erreur, r.evenement], [false, 'Introuvable.', undefined], nom);
  }
});

test('lire_skill : absent du catalogue sans skill active et de la porte MCP ; outil coupé après coup → plus d’outil', async () => {
  const { un, antor, outils, db, noms, mira } = await monde();
  const u = un("Éneria d'essai");
  assert.ok(noms(antor, u, 'assistant').includes('lire_skill'));
  assert.equal(noms(antor, u, 'mcp').includes('lire_skill'), false);
  assert.equal(noms(mira, un('Univers ancien'), 'assistant').includes('lire_skill'), false);
  assert.equal(noms(mira, un('Les Landes grises'), 'assistant').includes('lire_skill'), false);
  // « Rappel du système » (ajoutée, importée dans le système d'essai) garde lire_skill dans Éneria même l'outil coupé.
  outils.poserActivation(db, antor, { niveau: 'univers', id: u }, 'swn/galaxie', false);
  assert.equal(noms(antor, u, 'assistant').includes('lire_skill'), true);
});

test('lire_skill : l’outil capturé avant la coupure répond Introuvable., pas le corps', async () => {
  const { db, un, antor, outils } = await monde();
  const { catalogueDe } = await import('./catalogue.js');
  const u = un("Éneria d'essai");
  const o = catalogueDe(db, antor, u, { porte: 'assistant', images: IMAGES }).outils.find((x) => x.nom === 'lire_skill')!;
  outils.poserActivation(db, antor, { niveau: 'univers', id: u }, 'swn/galaxie', false);
  const r = (await o.executer({ nom: 'Trajet dans la galaxie' })) as any;
  assert.deepEqual([r.ok, r.erreur], [false, 'Introuvable.']);
});

test('lire_skill : argument invalide (nom vide ou absent, clé en trop) refusé', async () => {
  const { un, antor, lire, db } = await monde();
  const { catalogueDe } = await import('./catalogue.js');
  const o = catalogueDe(db, antor, un("Éneria d'essai"), { porte: 'assistant', images: IMAGES }).outils.find((x) => x.nom === 'lire_skill')!;
  for (const a of [{ nom: '' }, {}, { nom: 'x', autre: 1 }]) assert.equal(o.schema.safeParse(a).success, false, JSON.stringify(a));
  void lire;
});

test('repondre : le transport reçoit une chaîne, la composition ; sans skill, l’ancien texte', async () => {
  const { db, un, antor, mira, el, repondre, INSTRUCTION_SYSTEME } = await monde();
  const vus: any[] = [];
  const transport = { nom: 't', repondre: async (d: any) => { vus.push(d); return 'ok'; } };
  await repondre(db, antor, un("Éneria d'essai"), 'Bonjour', [], { transport, config: { KANEVAS_STUB: '1' } } as any);
  await repondre(db, mira, un('Univers ancien'), 'Bonjour', [], { transport, config: { KANEVAS_STUB: '1' } } as any);
  assert.equal(vus.length, 2);
  assert.equal(typeof vus[0].systeme, 'string');
  assert.equal(vus[0].systeme, el.compositionAssistant(db, un("Éneria d'essai"), { mj: true }));
  assert.ok(vus[0].outils.some((o: any) => o.nom === 'lire_skill'));
  assert.equal(vus[1].systeme, INSTRUCTION_SYSTEME);
  assert.equal(vus[1].outils.some((o: any) => o.nom === 'lire_skill'), false);
});

test('repondre : un joueur reçoit le même texte que le MJ (aucune skill réservée aux MJ)', async () => {
  const { db, un, antor, lea, repondre } = await monde();
  const vus: string[] = [];
  const transport = { nom: 't', repondre: async (d: any) => { vus.push(d.systeme); return 'ok'; } };
  await repondre(db, antor, un("Éneria d'essai"), 'a', [], { transport, config: { KANEVAS_STUB: '1' } } as any);
  await repondre(db, lea, un("Éneria d'essai"), 'a', [], { transport, config: { KANEVAS_STUB: '1' } } as any);
  assert.equal(vus[0], vus[1]);
});

test('bouchon : « trajet » dans Éneria d’essai rend le corps de la skill, pour le MJ et le joueur ; sans skill, hors script', async () => {
  const { db, un, antor, lea, mira, el, repondre } = await monde();
  const u = un("Éneria d'essai");
  const corps = el.elementsActifs(db, u, { mj: true }).find((e) => e.sorte === 'skill')!.contenu;
  for (const c of [antor, lea]) {
    const r = await repondre(db, c, u, 'Quel trajet entre deux systèmes ?', [], { config: { KANEVAS_STUB: '1' } });
    assert.equal(r.reponse, corps);
    assert.deepEqual(r.evenements, []);
  }
  const r = await repondre(db, mira, un('Univers ancien'), 'Quel itinéraire ?', [], { config: { KANEVAS_STUB: '1' } });
  assert.equal(r.reponse.includes('## Paramètres'), false);
});
