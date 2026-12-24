import assert from 'node:assert/strict';
import { test } from 'node:test';

// Critère de sortie de kanevas-personnages-gerer-routes (AD-personnages-gerer-1, 3, 6 ; C-5), sur la graine du bouchon.
// Attendus écrits à la main : XP de Marta 1 ; « Marta Venn » (fiche) est une fiche `personnage` lue des joueurs.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { buildApp } = await import('../../app.js');
const { semerBouchon } = await import('../../bouchon/depart.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');
const { poserActivation } = await import('../../services/outils.js');

const one = (app: any, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  const cid = (u: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', u).id as number;
  const h = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const B = `/api/univers/${E}/outils/swn/personnages`;
  const marta = one(app, "SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const fiche = one(app, "SELECT id FROM fiches WHERE univers_id = ? AND type = 'personnage' AND titre = 'Marta Venn'", E).id as number;
  const req = (u: string, method: string, url: string, payload?: unknown) =>
    app.inject({ method: method as any, url: B + url, headers: h(u), ...(payload === undefined ? {} : { payload: payload as any }) });
  const lireFiche = (u: string) => app.inject({ method: 'GET', url: `/api/univers/${E}/fiches/${fiche}`, headers: h(u) });
  const version = async () => (await req('mira', 'GET', `/${marta}`)).json().version as number;
  return { app, cid, h, E, B, marta, fiche, req, lireFiche, version };
}

test('xp : Mira donne 3 (XP 1 → 4), Léa liée reçoit 403 refuse sans rien changer', async () => {
  const w = await monde();
  const v = await w.version();
  const refus = await w.req('lea', 'POST', `/${w.marta}/xp`, { ajout: 3, version: v });
  assert.equal(refus.statusCode, 403);
  assert.equal(refus.json().code, 'refuse');
  assert.equal(one(w.app, 'SELECT xp FROM swn_personnages WHERE id = ?', w.marta).xp, 1);
  const ok = await w.req('mira', 'POST', `/${w.marta}/xp`, { ajout: 3, version: v });
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.json().xp, 4);
  assert.equal(one(w.app, 'SELECT xp FROM swn_personnages WHERE id = ?', w.marta).xp, 4);
  // Version périmée : 409 ; ajout nul : 400.
  assert.equal((await w.req('mira', 'POST', `/${w.marta}/xp`, { ajout: 1, version: v })).statusCode, 409);
  assert.equal((await w.req('mira', 'POST', `/${w.marta}/xp`, { ajout: 0, version: await w.version() })).statusCode, 400);
  assert.equal((await w.req('mira', 'POST', `/${w.marta}/xp`, { version: await w.version() })).statusCode, 400);
  assert.equal((await w.req('mira', 'POST', `/${w.marta}/xp`)).statusCode, 400);
  assert.equal(one(w.app, 'SELECT xp FROM swn_personnages WHERE id = ?', w.marta).xp, 4);
});

test('joueur : Mira réaffecte Marta à Roxane, Léa reçoit ensuite le 404 d\'une route inconnue', async () => {
  const w = await monde();
  const inconnue = await w.app.inject({ method: 'GET', url: `${w.B}/nexiste/rien`, headers: w.h('lea') });
  assert.equal((await w.req('lea', 'PUT', `/${w.marta}/joueur`, { compteId: w.cid('roxane') })).statusCode, 403);
  assert.equal((await w.req('lea', 'GET', `/${w.marta}`)).statusCode, 200);
  const r = await w.req('mira', 'PUT', `/${w.marta}/joueur`, { compteId: w.cid('roxane') });
  assert.equal(r.statusCode, 200);
  const apres = await w.req('lea', 'GET', `/${w.marta}`);
  assert.equal(apres.statusCode, 404);
  assert.equal(apres.body, inconnue.body);
  assert.equal((await w.req('roxane', 'GET', `/${w.marta}`)).statusCode, 200);
  // Un non-membre : refusé invalide, rien ne bouge.
  const teo = await w.req('mira', 'PUT', `/${w.marta}/joueur`, { compteId: w.cid('teo') });
  assert.equal(teo.statusCode, 400);
  assert.equal(one(w.app, 'SELECT compte_id c FROM swn_personnages WHERE id = ?', w.marta).c, w.cid('roxane'));
  // « Personne ».
  assert.equal((await w.req('mira', 'PUT', `/${w.marta}/joueur`, { compteId: null })).statusCode, 200);
  assert.equal(one(w.app, 'SELECT compte_id c FROM swn_personnages WHERE id = ?', w.marta).c, null);
});

test('libre : se pose et se lève sans rien changer d\'autre', async () => {
  const w = await monde();
  const avant = one(w.app, 'SELECT xp, credits, compte_id, fiche_id, histoire FROM swn_personnages WHERE id = ?', w.marta);
  assert.equal((await w.req('lea', 'PUT', `/${w.marta}/libre`, { libre: true, version: await w.version() })).statusCode, 403);
  const pose = await w.req('mira', 'PUT', `/${w.marta}/libre`, { libre: true, version: await w.version() });
  assert.equal(pose.statusCode, 200);
  assert.equal(pose.json().libre, true);
  const leve = await w.req('mira', 'PUT', `/${w.marta}/libre`, { libre: false, version: await w.version() });
  assert.equal(leve.json().libre, false);
  assert.deepEqual(one(w.app, 'SELECT xp, credits, compte_id, fiche_id, histoire FROM swn_personnages WHERE id = ?', w.marta), avant);
  assert.equal((await w.req('mira', 'PUT', `/${w.marta}/libre`, { libre: 'oui', version: await w.version() })).statusCode, 400);
});

test('fiche : le bloc « Personnage » pour Léa et Mira, rien pour un autre lecteur (octet pour octet), délié à la suppression', async () => {
  const w = await monde();
  const avantRoxane = await w.lireFiche('roxane');
  assert.equal(avantRoxane.statusCode, 200);
  assert.deepEqual(avantRoxane.json().blocs, []);
  const avantLea = await w.lireFiche('lea');
  assert.deepEqual(avantLea.json().blocs, []);
  assert.equal((await w.req('lea', 'PUT', `/${w.marta}/fiche`, { ficheId: w.fiche })).statusCode, 403);
  const lie = await w.req('mira', 'PUT', `/${w.marta}/fiche`, { ficheId: w.fiche });
  assert.equal(lie.statusCode, 200);
  const attendu = [{ cle: 'personnage', titre: 'Personnage', lignes: [{ texte: 'Ouvrir le personnage', adresse: `/univers/${w.E}/outils/swn/personnages/${w.marta}` }] }];
  for (const u of ['lea', 'mira', 'antor']) assert.deepEqual((await w.lireFiche(u)).json().blocs, attendu, u);
  const apresRoxane = await w.lireFiche('roxane');
  assert.equal(apresRoxane.body, avantRoxane.body);
  // Fiche inconnue, ou autre type : 400, le lien reste.
  const mauvais = await w.req('mira', 'PUT', `/${w.marta}/fiche`, { ficheId: 999999 });
  assert.equal(mauvais.statusCode, 400);
  assert.equal(one(w.app, 'SELECT fiche_id f FROM swn_personnages WHERE id = ?', w.marta).f, w.fiche);
  // Outil désactivé : pas de bloc.
  poserActivation(w.app.db, w.cid('mira'), { niveau: 'univers', id: w.E }, 'swn/personnages', false);
  assert.deepEqual((await w.lireFiche('mira')).json().blocs, []);
  poserActivation(w.app.db, w.cid('mira'), { niveau: 'univers', id: w.E }, 'swn/personnages', null);
  assert.equal((await w.lireFiche('mira')).json().blocs.length, 1);
  // Retirer le lien.
  assert.equal((await w.req('mira', 'PUT', `/${w.marta}/fiche`, { ficheId: null })).statusCode, 200);
  assert.deepEqual((await w.lireFiche('lea')).json().blocs, []);
  // Relier, puis supprimer la fiche : Marta reste, ficheDeLaBase null.
  await w.req('mira', 'PUT', `/${w.marta}/fiche`, { ficheId: w.fiche });
  const sup = await w.app.inject({ method: 'DELETE', url: `/api/univers/${w.E}/fiches/${w.fiche}`, headers: w.h('mira') });
  assert.ok(sup.statusCode < 300, sup.body);
  const m = await w.req('mira', 'GET', `/${w.marta}`);
  assert.equal(m.statusCode, 200);
  assert.equal(m.json().ficheDeLaBase, null);
});

test('fiche : une fiche déjà reliée à un autre personnage → 409 fiche_deja_liee', async () => {
  const w = await monde();
  const orlan = one(w.app, "SELECT id FROM swn_personnages WHERE cle = 'orlan-pike'").id as number;
  await w.req('mira', 'PUT', `/${w.marta}/fiche`, { ficheId: w.fiche });
  const r = await w.req('mira', 'PUT', `/${orlan}/fiche`, { ficheId: w.fiche });
  assert.equal(r.statusCode, 409);
  assert.equal(r.json().code, 'fiche_deja_liee');
});

test('identite : Léa liée renomme, un autre membre reçoit le 404 ; DELETE 204 puis 404', async () => {
  const w = await monde();
  const r = await w.req('lea', 'PATCH', `/${w.marta}/identite`, { nom: 'Marta V.', version: await w.version() });
  assert.equal(r.statusCode, 200);
  assert.equal(r.json().nom, 'Marta V.');
  assert.equal((await w.req('lea', 'PATCH', `/${w.marta}/identite`, { nom: '  ', version: await w.version() })).statusCode, 400);
  assert.equal((await w.req('roxane', 'PATCH', `/${w.marta}/identite`, { nom: 'X', version: 1 })).statusCode, 404);
  assert.equal((await w.req('roxane', 'DELETE', `/${w.marta}`)).statusCode, 404);
  const d = await w.req('lea', 'DELETE', `/${w.marta}`);
  assert.equal(d.statusCode, 204);
  assert.equal((await w.req('mira', 'GET', `/${w.marta}`)).statusCode, 404);
  assert.equal((await w.lireFiche('mira')).statusCode, 200);
});

test('portée : les gestes sont 404 pour un non-membre, une route inconnue pour un outil désactivé', async () => {
  const w = await monde();
  const ref = await w.app.inject({ method: 'GET', url: `${w.B}/nexiste/rien`, headers: w.h('teo') });
  for (const [m, u, p] of [['POST', `/${w.marta}/xp`, { ajout: 1, version: 1 }], ['PUT', `/${w.marta}/joueur`, { compteId: null }],
    ['PUT', `/${w.marta}/libre`, { libre: true, version: 1 }], ['DELETE', `/${w.marta}`, undefined]] as const) {
    const r = await w.req('teo', m, u, p);
    assert.equal(r.statusCode, 404, `${m} ${u}`);
    assert.equal(r.body, ref.body);
  }
  poserActivation(w.app.db, w.cid('mira'), { niveau: 'univers', id: w.E }, 'swn/personnages', false);
  const off = await w.req('mira', 'POST', `/${w.marta}/xp`, { ajout: 1, version: await w.version().catch(() => 1) });
  assert.equal(off.statusCode, 404);
  assert.equal(one(w.app, 'SELECT xp FROM swn_personnages WHERE id = ?', w.marta).xp, 1);
});
