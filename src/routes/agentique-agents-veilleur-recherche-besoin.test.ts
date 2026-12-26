import assert from 'node:assert/strict';
import { test } from 'node:test';

// Revérification de kanevas-agentique-agents (constat : README « Veilleur » : « chercher Anse » répond « Trouvé : » et les
// titres des fiches trouvées). Écrit depuis le README (recette du bouchon) et P-38 (l'agent ne dépasse jamais les droits du membre).
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { monterApi } = await import('./monde-routes-api.js');
const { semerMondeApi } = await import('./monde-routes-api.js');
const { ajouterSection, changerAudience } = await import('../services/sections.js');

async function monde() {
  const app = await monterApi();
  assert.equal(semerMondeApi(app.db), true);
  const cookie = async (compte: string) => {
    const r = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${r.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await cookie('antor');
  const lea = await cookie('lea');
  const U = (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get('Essai Kanka') as { id: number }).id;
  const antorId = (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get('antor') as { id: number }).id;
  const dire = async (h: { cookie: string }, message: string) => {
    const r = await app.inject({ method: 'POST', url: `/api/univers/${U}/assistant/messages`, headers: h, payload: { message } });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { reponse: string; evenements: unknown[] };
  };
  const ficheMjSeul = async (titre: string) => {
    const f = await app.inject({ method: 'POST', url: `/api/univers/${U}/fiches`, headers: antor, payload: { type: 'lieu', titre } });
    assert.equal(f.statusCode, 201, f.body);
    const id = f.json().id as number;
    const s = ajouterSection(app.db, antorId, U, id, { titre: 'Vérité', contenu: 'x' });
    changerAudience(app.db, antorId, U, id, s.id, { joueursLisent: false });
  };
  return { app, antor, lea, dire, ficheMjSeul };
}

test('P-38 · « Veilleur » cherche « Anse » : « Trouvé : » et le titre « Anse-aux-Sels », pour le MJ comme pour le joueur', async () => {
  // Panne : le bouchon ne joue aucune recherche, ou la réponse ne porte pas les titres trouvés.
  const w = await monde();
  for (const h of [w.antor, w.lea]) {
    const r = await w.dire(h, "demande à l'agent « Veilleur » : chercher Anse");
    assert.ok(r.reponse.startsWith('Trouvé : '), r.reponse);
    assert.ok(r.reponse.includes('Anse-aux-Sels'), r.reponse);
    assert.deepEqual(r.evenements, []);
  }
  await w.app.close();
});

test('P-38 exclusion · « Veilleur » ne rend à un joueur aucune fiche qu’il ne peut pas lire ; le MJ la trouve', async () => {
  // Panne : l'agent cherche avec d'autres droits que ceux du membre.
  const w = await monde();
  await w.ficheMjSeul('Citadelle-Zorgan');
  const mj = await w.dire(w.antor, "demande à l'agent « Veilleur » : chercher Zorgan");
  assert.ok(mj.reponse.includes('Citadelle-Zorgan'), mj.reponse);
  const joueur = await w.dire(w.lea, "demande à l'agent « Veilleur » : chercher Zorgan");
  assert.equal(joueur.reponse.includes('Citadelle-Zorgan'), false, joueur.reponse);
  assert.equal(joueur.reponse.includes('Zorgan'.toLowerCase()), false, joueur.reponse);
  await w.app.close();
});
