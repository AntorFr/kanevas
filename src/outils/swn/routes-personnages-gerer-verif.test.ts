import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

// Vérification indépendante de kanevas-personnages-gerer, écrite depuis la fiche (## Livre, critère de sortie) et la doc
// (B-183, B-184, B-193, R-4, R-5, R-13) — pas depuis le code. Cas que les autres tests d'ensemble ne portent pas :
// le MJ en mode Joueur (R-4 : les gestes du MJ lui sont absents), le nouveau joueur qui relit le passé, la double suppression.
// Porte : les routes /api/univers/:id/outils/swn/personnages sur la graine du bouchon (Éneria d'essai : Mira et Antor MJ,
// Léa et Roxane joueuses ; Marta Venn XP 1 liée à Léa ; Orlan Pike sans joueur ; la fiche « Marta Venn » de la base).
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'gerer-verif-'));
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

const one = (app: any, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const cid = (u: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', u).id as number;
  const h = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const B = `/api/univers/${E}/outils/swn/personnages`;
  const marta = one(app, "SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const fiche = one(app, "SELECT id FROM fiches WHERE univers_id = ? AND type = 'personnage' AND titre = 'Marta Venn'", E).id as number;
  const perso = (u: string, m: string, url: string, p?: unknown) =>
    app.inject({ method: m as any, url: B + url, headers: h(u), ...(p === undefined ? {} : { payload: p as any }) });
  const vue = async (u: string) => (await perso(u, 'GET', `/${marta}`)).json();
  const sql = (q: string, ...a: unknown[]) => one(app, q, ...a);
  return { app, cid, E, B, marta, fiche, perso, vue, sql };
}
const gestes = (j: any) => (j.lignes ?? j).map((l: any) => l.geste);

test('R-4 le MJ en mode Joueur n\'a aucun geste du MJ : xp, joueur, fiche, libre, identité, suppression lui répondent 404 et rien ne change', async () => {
  const gestesMj = (w: any, v: number): Array<[string, string, unknown]> => [
    ['POST', '/xp', { ajout: 3, version: v }],
    ['PUT', '/joueur', { compteId: w.cid('roxane') }],
    ['PUT', '/fiche', { ficheId: w.fiche }],
    ['PUT', '/libre', { libre: true, version: v }],
    ['PATCH', '/identite', { nom: 'Pirate', version: v }],
    ['DELETE', '', undefined],
  ];
  for (let i = 0; i < 6; i++) {
    // témoin : en mode MJ le même geste aboutit
    const t = await monde();
    const [m0, u0, c0] = gestesMj(t, (await t.vue('mira')).version)[i]!;
    const ok = await t.perso('mira', m0, `/${t.marta}${u0}`, c0);
    assert.ok(ok.statusCode === 200 || ok.statusCode === 204, `témoin ${m0} ${u0} → ${ok.statusCode} ${ok.body}`);
    // en mode Joueur : 404, rien n'est écrit
    const w = await monde();
    const avant = await w.vue('mira');
    const [m, url, corps] = gestesMj(w, avant.version)[i]!;
    const r = await w.perso('mira', m, `/${w.marta}${url}?mode=joueur`, corps);
    assert.equal(r.statusCode, 404, `${m} ${url} en mode Joueur → ${r.statusCode} ${r.body}`);
    const apres = await w.vue('mira');
    assert.equal(apres.xp, 1);
    assert.equal(apres.nom, 'Marta Venn');
    assert.equal(apres.libre, false);
    assert.equal(w.sql('SELECT compte_id c FROM swn_personnages WHERE id = ?', w.marta).c, w.cid('lea'));
    assert.equal(w.sql('SELECT fiche_id f FROM swn_personnages WHERE id = ?', w.marta).f, null);
  }
});

test('R-4 le MJ en mode Joueur ne voit pas la liste des personnages d\'autrui, et en mode MJ la liste revient', async () => {
  const w = await monde();
  const joueur = (await w.perso('mira', 'GET', '?mode=joueur')).json();
  assert.deepEqual(joueur, { personnages: [], brouillon: false });
  const mj = (await w.perso('mira', 'GET', '')).json();
  assert.deepEqual(mj.personnages.map((p: any) => p.nom), ['Marta Venn', 'Orlan Pike']);
});

test('R-13 le nouveau joueur relit les lignes d\'avant lui, l\'ancien n\'en lit plus aucune', async () => {
  const w = await monde();
  assert.equal((await w.perso('mira', 'POST', `/${w.marta}/xp`, { ajout: 2, version: (await w.vue('mira')).version })).statusCode, 200);
  assert.equal((await w.perso('mira', 'PUT', `/${w.marta}/joueur`, { compteId: w.cid('roxane') })).statusCode, 200);
  const roxane = await w.perso('roxane', 'GET', `/${w.marta}/journal`);
  assert.equal(roxane.statusCode, 200, roxane.body);
  assert.ok(gestes(roxane.json()).includes('xp'), 'Roxane lit la ligne « xp » d\'avant son arrivée');
  assert.ok(gestes(roxane.json()).includes('joueur'));
  assert.equal((await w.perso('lea', 'GET', `/${w.marta}/journal`)).statusCode, 404);
  assert.equal((await w.perso('lea', 'GET', `/${w.marta}`)).statusCode, 404);
});

test('B-193 supprimer deux fois : la seconde reçoit 404, une seule ligne « supprimer » reste, le MJ qui n\'a pas supprimé la relit', async () => {
  const w = await monde();
  assert.equal((await w.perso('lea', 'DELETE', `/${w.marta}`)).statusCode, 204);
  assert.equal((await w.perso('lea', 'DELETE', `/${w.marta}`)).statusCode, 404);
  assert.equal((await w.perso('mira', 'DELETE', `/${w.marta}`)).statusCode, 404);
  const lignes = (await w.app.inject({ method: 'GET', url: `/api/univers/${w.E}/historique`,
    headers: { cookie: `${SESSION_COOKIE}=${w.app.signCookie(encoderSession({ id: w.cid('antor'), groups: [] }))}` } })).json().lignes;
  assert.equal(lignes.filter((l: any) => l.geste === 'supprimer').length, 1);
  assert.deepEqual((await w.perso('mira', 'GET', '')).json().personnages.map((p: any) => p.nom), ['Orlan Pike']);
});

test('B-183 xp : une version périmée est refusée 409 et l\'expérience reste intacte', async () => {
  const w = await monde();
  const v = (await w.vue('mira')).version;
  assert.equal((await w.perso('mira', 'POST', `/${w.marta}/xp`, { ajout: 1, version: v })).statusCode, 200);
  const r = await w.perso('mira', 'POST', `/${w.marta}/xp`, { ajout: 5, version: v });
  assert.equal(r.statusCode, 409, r.body);
  assert.equal((await w.vue('mira')).xp, 2);
});
