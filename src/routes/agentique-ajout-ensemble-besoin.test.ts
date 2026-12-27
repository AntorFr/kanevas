import assert from 'node:assert/strict';
import { test } from 'node:test';

// Ensemble tests of kanevas-agentique-ajout (B-141, B-142, B-144 session, B-145 added, B-148), written from the
// fiche (## Livre, Critère de sortie amendé : E-39 dit « Nulle part »), docs/parcours.md (P-37, P-38) and
// docs/ecrans.md (E-39) only. Real app in stub mode, real routes, real database; the assistant transport is a recorder.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { monterApi } = await import('./monde-routes-api.js');
const { repondre } = await import('../services/assistant/repondre.js');
import type { DemandeAgent } from '../services/assistant/transport.js';

type App = Awaited<ReturnType<typeof monterApi>>;
type H = { cookie: string };
const L = '/api/instance/agentique/elements';
const BASE_DEBUT = "Tu es l'assistant de Kanevas, un outil de préparation de parties de jeu de rôle.";

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}
const one = (app: App, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await monterApi();
  const h: Record<string, H> = {};
  for (const c of ['admin', 'antor', 'lea', 'mira']) h[c] = await connecter(app, c);
  const compte = (nom: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', nom).id as number;
  // Three universes, Antor GM of each, Léa a player of each.
  const U: number[] = [];
  for (const nom of ['Lame d’Ébène', 'Les Landes grises', 'Brume']) {
    const r = await app.inject({ method: 'POST', url: '/api/univers', headers: h.antor, payload: { nom } });
    assert.equal(r.statusCode, 201);
    U.push(r.json().id);
    const m = await app.inject({ method: 'POST', url: `/api/univers/${r.json().id}/membres`, headers: h.antor, payload: { username: 'lea', role: 'joueur' } });
    assert.ok(m.statusCode < 300, m.body);
  }
  const ajouter = async (nom: string, extra: Record<string, unknown> = {}) => {
    const r = await app.inject({ method: 'POST', url: L, headers: h.admin, payload: { sorte: 'skill', nom, description: `Décrit ${nom}.`, contenu: `Corps de ${nom}.`, ...extra } });
    assert.equal(r.statusCode, 201, r.body);
    return String(r.json().id);
  };
  const importer = (id: string, u: number, visibilite?: string) =>
    app.inject({ method: 'PUT', url: `${L}/${id}/imports/univers/${u}`, headers: h.admin, payload: visibilite ? { visibilite } : {} });
  const vue = async (compteNom: string, univers: number): Promise<DemandeAgent> => {
    let v: DemandeAgent | undefined;
    await repondre(app.db, compte(compteNom), univers, 'Bonjour', [], {
      config: { KANEVAS_STUB: '1' } as any,
      transport: { nom: 'enregistreur', repondre: async (d) => ((v = d), 'ok') },
    });
    assert.ok(v);
    return v;
  };
  const lire = async (compteNom: string, univers: number, nom: string) => {
    const o = (await vue(compteNom, univers)).outils.find((x) => x.nom === 'lire_skill');
    if (!o) return 'pas-d-outil';
    const r: any = await o.executer({ nom });
    return r.ok ? `ok:${JSON.stringify(r.donnees)}` : String(r.erreur);
  };
  const fiche = async (id: string) => ((await app.inject({ method: 'GET', url: L, headers: h.admin })).json().elements as any[]).find((e) => e.id === id);
  return { app, h, U, compte, ajouter, importer, vue, lire, fiche };
}

test('B-142 · un skill ajouté non global : E-39 dit « Nulle part », le prompt d’un MJ ne le liste pas, lire_skill répond « Introuvable. »', async () => {
  // Panne visée : un ajout qui active le skill partout, ou une valeur « Active nulle part ».
  const w = await monde();
  const id = await w.ajouter('Préparation de séance');
  const e = await w.fiche(id);
  assert.equal(e.actifDans, 'Nulle part');
  assert.equal(e.globale, false);
  assert.equal(e.origine, 'ajoute');
  assert.deepEqual(e.imports, []);
  for (const u of w.U) assert.equal((await w.vue('antor', u)).systeme.includes('Préparation de séance'), false);
  assert.ok((await w.vue('antor', w.U[0])).systeme.startsWith(BASE_DEBUT));
  assert.equal(await w.lire('antor', w.U[0], 'Préparation de séance'), 'pas-d-outil');
  await w.app.close();
});

test('P-37 étapes 4-5 · importé « pour tous » dans deux univers : le prompt d’un MJ de chacun le liste, pas celui du troisième ; E-39 liste les deux univers', async () => {
  const w = await monde();
  const id = await w.ajouter('Préparation de séance');
  assert.equal((await w.importer(id, w.U[0], 'tous')).statusCode, 201);
  assert.equal((await w.importer(id, w.U[1], 'tous')).statusCode, 201);
  for (const u of [w.U[0], w.U[1]]) {
    const s = (await w.vue('antor', u)).systeme;
    assert.ok(s.includes('Préparation de séance'), 'MJ voit');
    assert.ok(s.includes('Décrit Préparation de séance.'), 'avec sa description');
    assert.ok((await w.vue('lea', u)).systeme.includes('Préparation de séance'), 'joueuse voit (pour tous)');
    assert.ok((await w.lire('lea', u, 'Préparation de séance')).includes('Corps de Préparation de séance.'), 'lecture du corps');
  }
  assert.equal((await w.vue('antor', w.U[2])).systeme.includes('Préparation de séance'), false);
  assert.equal((await w.vue('lea', w.U[2])).systeme.includes('Préparation de séance'), false);
  assert.equal(await w.lire('antor', w.U[2], 'Préparation de séance'), 'pas-d-outil');
  const e = await w.fiche(id);
  assert.deepEqual(e.imports.map((i: any) => [i.univers.nom, i.visibilite]).sort(), [['Lame d’Ébène', 'tous'], ['Les Landes grises', 'tous']]);
  assert.notEqual(e.actifDans, 'Nulle part');
  await w.app.close();
});

test('P-37 étape 7 · réimporté « MJ uniquement » : retiré du prompt et de lire_skill pour le joueur de cet univers, intact pour le MJ et pour l’autre univers', async () => {
  const w = await monde();
  const id = await w.ajouter('Préparation de séance');
  await w.importer(id, w.U[0], 'tous');
  await w.importer(id, w.U[1], 'tous');
  assert.ok((await w.lire('lea', w.U[0], 'Préparation de séance')).includes('Corps de Préparation de séance.'), 'lecture du corps');
  assert.equal((await w.importer(id, w.U[0], 'mj')).statusCode, 200);
  const joueur = await w.vue('lea', w.U[0]);
  assert.equal(joueur.systeme.includes('Préparation de séance'), false, 'prompt joueur');
  assert.equal(await w.lire('lea', w.U[0], 'Préparation de séance'), 'pas-d-outil', 'joueur sans lire_skill (rien d’actif pour lui)');
  assert.ok((await w.vue('antor', w.U[0])).systeme.includes('Préparation de séance'), 'MJ garde');
  assert.ok((await w.lire('antor', w.U[0], 'Préparation de séance')).includes('Corps de Préparation de séance.'), 'lecture du corps');
  assert.ok((await w.vue('lea', w.U[1])).systeme.includes('Préparation de séance'), 'autre univers inchangé');
  const e = await w.fiche(id);
  assert.equal(e.imports.find((i: any) => i.univers.id === w.U[0]).visibilite, 'mj');
  await w.app.close();
});

test('P-37 étape 7 · joueur : « Introuvable. » sur un skill MJ uniquement, même quand un autre skill pour tous lui donne lire_skill', async () => {
  const w = await monde();
  const secret = await w.ajouter('Secret du MJ');
  const ouvert = await w.ajouter('Ouvert');
  await w.importer(secret, w.U[0], 'mj');
  await w.importer(ouvert, w.U[0], 'tous');
  assert.equal(await w.lire('lea', w.U[0], 'Secret du MJ'), 'Introuvable.');
  assert.ok((await w.lire('lea', w.U[0], 'Ouvert')).includes('Corps de Ouvert.'), 'lecture du corps');
  assert.equal((await w.vue('lea', w.U[0])).systeme.includes('Secret du MJ'), false);
  assert.ok((await w.lire('antor', w.U[0], 'Secret du MJ')).includes('Corps de Secret du MJ.'), 'lecture du corps');
  await w.app.close();
});

test('B-142 · élément global : actif dans le prompt d’un MJ de tout univers, après base ; import refusé element_global ; global refusé imports_existants avec imports', async () => {
  const w = await monde();
  const g = await w.ajouter('Ton de la table', { sorte: 'instruction', contenu: 'ZZ-CONSIGNE-GLOBALE', description: '', global: true });
  for (const u of w.U) {
    const s = (await w.vue('antor', u)).systeme;
    assert.ok(s.includes('ZZ-CONSIGNE-GLOBALE'), `univers ${u}`);
    assert.ok(s.indexOf(BASE_DEBUT) === 0 && s.indexOf('ZZ-CONSIGNE-GLOBALE') > s.indexOf(BASE_DEBUT) + BASE_DEBUT.length, 'après base');
  }
  assert.ok((await w.vue('lea', w.U[2])).systeme.includes('ZZ-CONSIGNE-GLOBALE'), 'les joueurs aussi');
  assert.equal((await w.fiche(g)).actifDans, 'Partout');
  const r = await w.importer(g, w.U[0], 'tous');
  assert.equal(r.statusCode, 409);
  assert.equal(r.json().code, 'element_global');

  const s = await w.ajouter('Local');
  await w.importer(s, w.U[0], 'tous');
  const p = await w.app.inject({ method: 'PATCH', url: `${L}/${s}`, headers: w.h.admin, payload: { version: 1, global: true } });
  assert.equal(p.statusCode, 409);
  assert.equal(p.json().code, 'imports_existants');
  assert.equal((await w.fiche(s)).globale, false);
  await w.app.close();
});

test('B-144 · modifier avec une version périmée répond element_modifie et ne change rien ; avec la bonne version le prochain tour du MJ lit le nouveau corps', async () => {
  const w = await monde();
  const id = await w.ajouter('Préparation de séance');
  await w.importer(id, w.U[0], 'tous');
  const ok = await w.app.inject({ method: 'PATCH', url: `${L}/${id}`, headers: w.h.admin, payload: { version: 1, contenu: 'Nouveau corps.' } });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.ok((await w.lire('antor', w.U[0], 'Préparation de séance')).includes('Nouveau corps.'), 'lecture du corps');
  const vieux = await w.app.inject({ method: 'PATCH', url: `${L}/${id}`, headers: w.h.admin, payload: { version: 1, contenu: 'Écrasé.' } });
  assert.equal(vieux.statusCode, 409);
  assert.equal(vieux.json().code, 'element_modifie');
  assert.ok((await w.lire('antor', w.U[0], 'Préparation de séance')).includes('Nouveau corps.'), 'lecture du corps');
  await w.app.close();
});

test('B-148 · retirer l’élément retire ses imports (prompts compris) et ne change ni fiche ni section ; supprimer un univers retire ses imports', async () => {
  const w = await monde();
  const id = await w.ajouter('Préparation de séance');
  const autre = await w.ajouter('Autre skill');
  await w.importer(id, w.U[0], 'tous');
  await w.importer(id, w.U[1], 'mj');
  await w.importer(autre, w.U[0], 'tous');
  await w.importer(autre, w.U[1], 'tous');
  const f = await w.app.inject({ method: 'POST', url: `/api/univers/${w.U[0]}/fiches`, headers: w.h.antor, payload: { type: 'lieu', titre: 'Port' } });
  assert.ok(f.statusCode < 300, f.body);
  const instant = () => JSON.stringify([w.app.db.prepare('SELECT * FROM fiches ORDER BY id').all(), w.app.db.prepare('SELECT * FROM sections ORDER BY id').all()]);
  const avant = instant();
  const d = await w.app.inject({ method: 'DELETE', url: `${L}/${id}`, headers: w.h.admin });
  assert.equal(d.statusCode, 204, d.body);
  assert.equal(one(w.app, 'SELECT count(*) n FROM elements_agentiques_imports WHERE element_id = ?', Number(id)).n, 0);
  assert.equal((await w.fiche(id)), undefined);
  assert.equal((await w.vue('antor', w.U[0])).systeme.includes('Préparation de séance'), false);
  assert.ok((await w.vue('antor', w.U[0])).systeme.includes('Autre skill'), 'l’autre élément reste');
  assert.equal(instant(), avant, 'aucune fiche ni section touchée');
  // Deleting the universe U[1] removes its import of the other element, nothing else.
  const du = await w.app.inject({ method: 'DELETE', url: `/api/univers/${w.U[1]}`, headers: w.h.antor, payload: { nom: 'Les Landes grises' } });
  assert.ok(du.statusCode < 300, du.body);
  const e = await w.fiche(autre);
  assert.deepEqual(e.imports.map((i: any) => i.univers.nom), ['Lame d’Ébène']);
  assert.equal(one(w.app, 'SELECT count(*) n FROM elements_agentiques_imports WHERE univers_id = ?', w.U[1]).n, 0);
  assert.ok(one(w.app, 'SELECT id FROM elements_agentiques WHERE id = ?', Number(autre)), 'l’élément survit');
  await w.app.close();
});

test('B-141/B-144 · refus : nom pris (sans casse), corps vide, import sans audience, id livré — chacun avec son code, rien d’écrit', async () => {
  const w = await monde();
  await w.ajouter('Préparation de séance');
  const compte = () => one(w.app, 'SELECT (SELECT count(*) FROM elements_agentiques) a, (SELECT count(*) FROM elements_agentiques_imports) i').a as number;
  const avant = compte();
  const pris = await w.app.inject({ method: 'POST', url: L, headers: w.h.admin, payload: { sorte: 'skill', nom: 'préparation de séance', description: 'd', contenu: 'c' } });
  assert.equal(pris.statusCode, 409, 'nom pris, casse ASCII');
  assert.equal(pris.json().code, 'nom_pris');
  const vide = await w.app.inject({ method: 'POST', url: L, headers: w.h.admin, payload: { sorte: 'skill', nom: 'Vide', description: 'd', contenu: '' } });
  assert.equal(vide.statusCode, 400);
  assert.equal(vide.json().code, 'contenu_invalide');
  const id = String((await (await w.app.inject({ method: 'GET', url: L, headers: w.h.admin })).json().elements as any[]).find((e) => e.nom === 'Préparation de séance').id);
  const sans = await w.importer(id, w.U[0]);
  assert.equal(sans.statusCode, 400);
  assert.equal(sans.json().code, 'visibilite_invalide');
  const livre = await w.app.inject({ method: 'PATCH', url: `${L}/livre:base`, headers: w.h.admin, payload: { version: 1, contenu: 'x' } });
  assert.equal(livre.statusCode, 403);
  assert.equal(livre.json().code, 'element_livre');
  const livreImp = await w.importer('livre:base', w.U[0], 'tous');
  assert.equal(livreImp.json().code, 'element_livre');
  assert.equal(compte(), avant);
  assert.equal((await w.vue('antor', w.U[0])).systeme.includes('Vide'), false);
  await w.app.close();
});

test('B-141 · un nom peut servir dans deux sortes (unique par sorte) ; un agent garde sa liste d’outils', async () => {
  const w = await monde();
  await w.ajouter('Chef de faction');
  const r = await w.app.inject({ method: 'POST', url: L, headers: w.h.admin, payload: { sorte: 'agent', nom: 'Chef de faction', description: 'Joue une faction.', contenu: 'Tu joues.', outils: ['lire_fiche'] } });
  assert.equal(r.statusCode, 201, r.body);
  const e = await w.fiche(String(r.json().id));
  assert.equal(e.sorte, 'agent');
  assert.deepEqual(e.outils, ['lire_fiche']);
  await w.app.close();
});

test('B-144 · un MJ et une joueuse qui appellent une route d’écriture reçoivent « Page introuvable. » et rien n’est écrit', async () => {
  const w = await monde();
  const id = await w.ajouter('Préparation de séance');
  for (const c of ['antor', 'lea', 'mira']) {
    for (const [method, url, payload] of [
      ['POST', L, { sorte: 'skill', nom: 'Pirate', description: 'd', contenu: 'c' }],
      ['PUT', `${L}/${id}/imports/univers/${w.U[0]}`, { visibilite: 'tous' }],
      ['DELETE', `${L}/${id}`, undefined],
    ] as const) {
      const r = await w.app.inject({ method, url, headers: w.h[c], payload: payload as any });
      assert.equal(r.statusCode, 404, `${c} ${method}`);
      assert.match(r.body, /Page introuvable\./);
    }
  }
  assert.equal(one(w.app, 'SELECT count(*) n FROM elements_agentiques').n, 1);
  assert.equal(one(w.app, 'SELECT count(*) n FROM elements_agentiques_imports').n, 0);
  await w.app.close();
});

test('B-141 · le nom est unique par sorte sans casse : « PRÉPARATION DE SÉANCE » est pris quand « Préparation de séance » existe (majuscule accentuée)', async () => {
  // Panne visée : une comparaison qui ne replie que la casse ASCII laisse passer É pour é.
  const w = await monde();
  await w.ajouter('Préparation de séance');
  const r = await w.app.inject({ method: 'POST', url: L, headers: w.h.admin, payload: { sorte: 'skill', nom: 'PRÉPARATION DE SÉANCE', description: 'd', contenu: 'c' } });
  assert.equal(r.statusCode, 409, r.body);
  assert.equal(r.json().code, 'nom_pris');
  assert.equal(one(w.app, 'SELECT count(*) n FROM elements_agentiques').n, 1);
  await w.app.close();
});
