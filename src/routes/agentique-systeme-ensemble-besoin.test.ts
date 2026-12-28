import assert from 'node:assert/strict';
import { test } from 'node:test';

// Ensemble tests of kanevas-agentique-systeme (B-142 source « système », B-148 système, P-37 étapes 6 et 8, AD-agentique-7),
// written from the fiche (## Livre, Critère de sortie), docs/parcours.md and docs/ecrans.md (E-39, chip du système) only.
// Real app in stub mode, real routes, real database; the assistant transport is a recorder.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { monterApi } = await import('./monde-routes-api.js');
const { repondre } = await import('../services/assistant/repondre.js');
import type { DemandeAgent } from '../services/assistant/transport.js';

type App = Awaited<ReturnType<typeof monterApi>>;
type H = { cookie: string };
const L = '/api/instance/agentique/elements';

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}
const one = (app: App, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await monterApi();
  const h: Record<string, H> = {};
  for (const c of ['admin', 'antor', 'lea']) h[c] = await connecter(app, c);
  const compte = (nom: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', nom).id as number;
  // Two game systems, three universes: U0 and U1 on S0 (Stars), U2 on S1 (Autre), U3 unattached. Antor GM of each, Léa a player of each.
  const U: number[] = [];
  for (const nom of ['Lame d’Ébène', 'Brume', 'Les Landes grises', 'Sans système']) {
    const r = await app.inject({ method: 'POST', url: '/api/univers', headers: h.antor, payload: { nom } });
    assert.equal(r.statusCode, 201);
    U.push(r.json().id);
    const m = await app.inject({ method: 'POST', url: `/api/univers/${r.json().id}/membres`, headers: h.antor, payload: { username: 'lea', role: 'joueur' } });
    assert.ok(m.statusCode < 300, m.body);
  }
  // A game system is created by a GM, on the universe it is attached to.
  const S: number[] = [];
  for (const [nom, u] of [['Stars Without Number', U[0]], ['Autre système', U[2]]] as const) {
    const r = await app.inject({ method: 'POST', url: `/api/univers/${u}/systeme-nouveau`, headers: h.antor, payload: { nom } });
    assert.equal(r.statusCode, 201, r.body);
    S.push(r.json().id);
  }
  const rattacher = async (u: number, s: number | null) => {
    const r = await app.inject({ method: 'PUT', url: `/api/univers/${u}/systeme`, headers: h.antor, payload: { systemeId: s } });
    assert.equal(r.statusCode, 204, r.body);
  };
  await rattacher(U[1], S[0]);
  const ajouter = async (nom: string) => {
    const r = await app.inject({ method: 'POST', url: L, headers: h.admin, payload: { sorte: 'skill', nom, description: `Décrit ${nom}.`, contenu: `Corps de ${nom}.` } });
    assert.equal(r.statusCode, 201, r.body);
    return String(r.json().id);
  };
  const impSys = (id: string, s: number | string, visibilite?: string, as = 'admin') =>
    app.inject({ method: 'PUT', url: `${L}/${id}/imports/systemes/${s}`, headers: h[as], payload: visibilite ? { visibilite } : {} });
  const impUni = (id: string, u: number, visibilite: string) =>
    app.inject({ method: 'PUT', url: `${L}/${id}/imports/univers/${u}`, headers: h.admin, payload: { visibilite } });
  const vue = async (compteNom: string, univers: number): Promise<DemandeAgent> => {
    let v: DemandeAgent | undefined;
    await repondre(app.db, compte(compteNom), univers, 'Bonjour', [], {
      config: { KANEVAS_STUB: '1' } as any,
      transport: { nom: 'enregistreur', repondre: async (d) => ((v = d), 'ok') },
    });
    assert.ok(v);
    return v;
  };
  const voit = async (c: string, u: number, nom: string) => (await vue(c, u)).systeme.includes(nom);
  const fiche = async (id: string) => ((await app.inject({ method: 'GET', url: L, headers: h.admin })).json().elements as any[]).find((e) => e.id === id);
  return { app, h, S, U, rattacher, ajouter, impSys, impUni, vue, voit, fiche };
}
const N = 'Préparation de séance';

test('B-142 · importé « pour tous » dans un système : le prompt du MJ et du joueur de chaque univers rattaché le liste, pas celui d’un autre système ni d’un univers sans système', async () => {
  // Panne visée : une source système qui n’active rien, ou qui déborde sur les univers d’un autre système.
  const w = await monde();
  const id = await w.ajouter(N);
  const r = await w.impSys(id, w.S[0], 'tous');
  assert.equal(r.statusCode, 201, r.body);
  for (const u of [w.U[0], w.U[1]]) {
    assert.equal(await w.voit('antor', u, N), true, `MJ ${u}`);
    assert.equal(await w.voit('lea', u, N), true, `joueuse ${u}`);
  }
  for (const u of [w.U[2], w.U[3]]) {
    assert.equal(await w.voit('antor', u, N), false, `MJ ${u}`);
    assert.equal(await w.voit('lea', u, N), false, `joueuse ${u}`);
  }
  await w.app.close();
});

test('B-142 · importé « MJ uniquement » dans un système : le MJ des univers rattachés le voit, le joueur non', async () => {
  const w = await monde();
  const id = await w.ajouter(N);
  assert.equal((await w.impSys(id, w.S[0], 'mj')).statusCode, 201);
  assert.equal(await w.voit('antor', w.U[0], N), true);
  assert.equal(await w.voit('lea', w.U[0], N), false);
  assert.equal(await w.voit('lea', w.U[1], N), false);
  assert.equal(await w.voit('antor', w.U[2], N), false);
  await w.app.close();
});

test('B-142 · un second PUT change l’audience (200, le premier 201) ; sans visibilité : invalide ; hors « tous »/« mj » : invalide', async () => {
  const w = await monde();
  const id = await w.ajouter(N);
  assert.equal((await w.impSys(id, w.S[0], 'tous')).statusCode, 201);
  assert.equal((await w.impSys(id, w.S[0], 'mj')).statusCode, 200);
  assert.equal(await w.voit('lea', w.U[0], N), false, 'devenu MJ uniquement');
  const sans = await w.impSys(id, w.S[0]);
  assert.equal(sans.statusCode, 400, sans.body);
  assert.match(sans.body, /invalide/);
  const autre = await w.impSys(id, w.S[0], 'joueurs');
  assert.equal(autre.statusCode, 400, autre.body);
  assert.equal(await w.voit('antor', w.U[0], N), true, 'l’import précédent est intact');
  await w.app.close();
});

test('B-142 · le plus large l’emporte : système « tous » + univers « mj » → le joueur voit ; système « mj » + univers « tous » → le joueur voit aussi', async () => {
  const w = await monde();
  const a = await w.ajouter('Large A');
  await w.impSys(a, w.S[0], 'tous');
  assert.equal((await w.impUni(a, w.U[0], 'mj')).statusCode, 201);
  assert.equal(await w.voit('lea', w.U[0], 'Large A'), true, 'système tous + univers mj');
  const b = await w.ajouter('Large B');
  await w.impSys(b, w.S[0], 'mj');
  await w.impUni(b, w.U[0], 'tous');
  assert.equal(await w.voit('lea', w.U[0], 'Large B'), true, 'système mj + univers tous');
  assert.equal(await w.voit('lea', w.U[1], 'Large B'), false, 'l’autre univers du système n’a que « mj »');
  assert.equal(await w.voit('antor', w.U[1], 'Large B'), true);
  await w.app.close();
});

test('P-37 étape 6 · rattacher un univers au système l’active aussitôt ; le détacher ou changer son système le retire aussitôt', async () => {
  const w = await monde();
  const id = await w.ajouter(N);
  await w.impSys(id, w.S[0], 'tous');
  assert.equal(await w.voit('antor', w.U[3], N), false, 'univers sans système');
  await w.rattacher(w.U[3], w.S[0]);
  assert.equal(await w.voit('lea', w.U[3], N), true, 'rattaché');
  await w.rattacher(w.U[3], w.S[1]);
  assert.equal(await w.voit('antor', w.U[3], N), false, 'système changé');
  await w.rattacher(w.U[0], null);
  assert.equal(await w.voit('antor', w.U[0], N), false, 'détaché');
  assert.equal(await w.voit('lea', w.U[0], N), false, 'détaché (joueuse)');
  assert.equal(await w.voit('lea', w.U[1], N), true, 'l’autre univers du système garde');
  await w.app.close();
});

test('P-37 étape 6 · un import d’univers reste actif quand l’univers quitte le système ; l’import système n’en retire rien', async () => {
  const w = await monde();
  const id = await w.ajouter(N);
  assert.equal((await w.impSys(id, w.S[0], 'tous')).statusCode, 201);
  await w.impUni(id, w.U[0], 'tous');
  await w.rattacher(w.U[0], null);
  assert.equal(await w.voit('lea', w.U[0], N), true);
  await w.app.close();
});

test('B-142 · DELETE de l’import système : l’élément n’est plus actif dans les univers rattachés, l’élément reste ; un second DELETE est refusé', async () => {
  const w = await monde();
  const id = await w.ajouter(N);
  await w.impSys(id, w.S[0], 'tous');
  const d = await w.app.inject({ method: 'DELETE', url: `${L}/${id}/imports/systemes/${w.S[0]}`, headers: w.h.admin });
  assert.ok(d.statusCode === 200 || d.statusCode === 204, d.body);
  assert.equal(await w.voit('antor', w.U[0], N), false);
  assert.ok(await w.fiche(id), 'l’élément reste');
  const d2 = await w.app.inject({ method: 'DELETE', url: `${L}/${id}/imports/systemes/${w.S[0]}`, headers: w.h.admin });
  assert.ok(d2.statusCode >= 400, `second retrait : ${d2.statusCode}`);
  await w.app.close();
});

test('échec · système inconnu, élément inconnu : introuvable ; système non numérique : refusé ; rien n’est écrit', async () => {
  const w = await monde();
  const id = await w.ajouter(N);
  assert.equal((await w.impSys(id, w.S[0], 'tous')).statusCode, 201, 'témoin : le système connu s’importe');
  const r = await w.impSys(id, 987654, 'tous');
  assert.equal(r.statusCode, 404, r.body);
  assert.match(r.body, /introuvable/);
  const r2 = await w.impSys('inconnu-999', w.S[0], 'tous');
  assert.equal(r2.statusCode, 404, r2.body);
  const r3 = await w.impSys(id, 'abc', 'tous');
  assert.ok(r3.statusCode >= 400 && r3.statusCode < 500, `non numérique : ${r3.statusCode}`);
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM elements_agentiques_imports WHERE element_id = ?', id)?.n ?? 0, 1, 'seul l’import témoin existe');
  await w.app.close();
});

test('exclusion · un MJ, un joueur ou une session sans compte admin ne peut ni importer ni retirer un import de système : « Page introuvable. », rien d’écrit', async () => {
  const w = await monde();
  const id = await w.ajouter(N);
  for (const c of ['antor', 'lea']) {
    const r = await w.impSys(id, w.S[0], 'tous', c);
    assert.equal(r.statusCode, 404, `${c} : ${r.body}`);
    assert.equal(await w.voit(c, w.U[0], N), false);
  }
  await w.impSys(id, w.S[0], 'tous');
  const d = await w.app.inject({ method: 'DELETE', url: `${L}/${id}/imports/systemes/${w.S[0]}`, headers: w.h.antor });
  assert.equal(d.statusCode, 404, d.body);
  assert.equal(await w.voit('lea', w.U[0], N), true, 'l’import du MJ refusé n’a rien retiré');
  const sans = await w.app.inject({ method: 'PUT', url: `${L}/${id}/imports/systemes/${w.S[0]}`, payload: { visibilite: 'tous' } });
  assert.ok(sans.statusCode === 401 || sans.statusCode === 404 || sans.statusCode === 403, `sans session : ${sans.statusCode}`);
  await w.app.close();
});

test('exclusion · un élément global ne s’importe pas dans un système : element_global', async () => {
  const w = await monde();
  const r = await w.app.inject({ method: 'POST', url: L, headers: w.h.admin, payload: { sorte: 'instruction', nom: 'Ton', contenu: 'Corps', global: true } });
  assert.equal(r.statusCode, 201, r.body);
  const i = await w.impSys(String(r.json().id), w.S[0], 'tous');
  assert.ok(i.statusCode >= 400, i.body);
  assert.match(i.body, /element_global/);
  await w.app.close();
});

test('B-142 · un élément livré ne s’importe pas dans un système', async () => {
  const w = await monde();
  assert.equal((await w.impSys(await w.ajouter(N), w.S[0], 'tous')).statusCode, 201, 'témoin : un élément ajouté s’importe');
  const r = await w.impSys('livre:base', w.S[0], 'tous');
  assert.ok(r.statusCode >= 400, r.body);
  await w.app.close();
});

test('B-148 · supprimer la ligne du système : l’import part par cascade, E-39 n’affiche plus de chip, l’élément reste, le prompt ne le liste plus, ni fiche ni autre import touchés', async () => {
  const w = await monde();
  const id = await w.ajouter(N);
  const autre = await w.ajouter('Autre');
  await w.impSys(id, w.S[1], 'tous');
  await w.impSys(id, w.S[0], 'tous');
  await w.impSys(autre, w.S[0], 'tous');
  let e = await w.fiche(id);
  assert.deepEqual(e.importsSysteme.map((i: any) => [i.systeme.nom, i.systeme.nbUnivers, i.visibilite]).sort(), [['Autre système', 1, 'tous'], ['Stars Without Number', 2, 'tous']]);
  const avant = one(w.app, 'SELECT COUNT(*) n FROM fiches').n;
  // No gesture deletes a system: detach its universes, then delete the row (foreign keys on).
  await w.rattacher(w.U[0], null);
  await w.rattacher(w.U[1], null);
  w.app.db.pragma('foreign_keys = ON');
  // What the system owns besides its imports (its GMs, its space, its keys…) is cleared first, so that only the import cascade is under test.
  for (const t of w.app.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]) {
    if (t.name === 'elements_agentiques_imports') continue;
    for (const fk of w.app.db.prepare(`PRAGMA foreign_key_list("${t.name}")`).all() as any[]) {
      if (fk.table !== 'systemes_jeu' || fk.on_delete === 'CASCADE') continue;
      w.app.db.prepare(t.name === 'univers' ? `UPDATE univers SET "${fk.from}" = NULL WHERE "${fk.from}" = ?` : `DELETE FROM "${t.name}" WHERE "${fk.from}" = ?`).run(w.S[0]);
    }
  }
  w.app.db.prepare('DELETE FROM systemes_jeu WHERE id = ?').run(w.S[0]);
  e = await w.fiche(id);
  assert.ok(e, 'l’élément reste');
  assert.deepEqual(e.importsSysteme.map((i: any) => i.systeme.nom), ['Autre système'], 'plus de chip pour le système supprimé');
  assert.deepEqual((await w.fiche(autre)).importsSysteme, [], 'l’autre élément n’a plus de chip');
  assert.equal(await w.voit('antor', w.U[2], N), true, 'l’import de l’autre système est intact');
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM fiches').n, avant, 'aucune fiche touchée');
  const reimport = await w.impSys(id, w.S[0], 'tous');
  assert.equal(reimport.statusCode, 404, 'le système n’existe plus : introuvable');
  await w.app.close();
});

test('B-148 · retirer l’élément emporte ses imports de système ; le système et ses univers restent', async () => {
  const w = await monde();
  const id = await w.ajouter(N);
  assert.equal((await w.impSys(id, w.S[0], 'tous')).statusCode, 201);
  const d = await w.app.inject({ method: 'DELETE', url: `${L}/${id}`, headers: w.h.admin });
  assert.ok(d.statusCode < 300, d.body);
  assert.equal(await w.voit('antor', w.U[0], N), false);
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM elements_agentiques_imports').n, 0, 'plus aucun import');
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM systemes_jeu WHERE id = ?', w.S[0]).n, 1);
  assert.equal(one(w.app, 'SELECT systeme_id s FROM univers WHERE id = ?', w.U[0]).s, w.S[0]);
  await w.app.close();
});

test('B-142 · le décompte « n univers » du chip suit le rattachement', async () => {
  const w = await monde();
  const id = await w.ajouter(N);
  await w.impSys(id, w.S[0], 'mj');
  assert.equal((await w.fiche(id)).importsSysteme[0].systeme.nbUnivers, 2);
  await w.rattacher(w.U[3], w.S[0]);
  assert.equal((await w.fiche(id)).importsSysteme[0].systeme.nbUnivers, 3);
  await w.rattacher(w.U[0], null);
  assert.equal((await w.fiche(id)).importsSysteme[0].systeme.nbUnivers, 2);
  assert.equal((await w.fiche(id)).importsSysteme[0].visibilite, 'mj');
  await w.app.close();
});
