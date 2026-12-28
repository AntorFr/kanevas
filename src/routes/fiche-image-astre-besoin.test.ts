import assert from 'node:assert/strict';
import { test } from 'node:test';

// Besoin kanevas-fiche-image-astre, porte HTTP (le système lancé en mode bouchon, routes, base et droits réels) :
// une fiche liée à un astre montre son image vivante ; changer l'aspect de l'astre change l'image sans autre geste ;
// un joueur qui ne lit pas le système ne voit jamais l'image ; illustrer n'ajoute plus rien à la médiathèque.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { monterInstance } = await import('./monde-routes-instance.js');
const { SEMIS_CARTE_SPATIALE, avecCarteSpatiale } = await import('../outils/swn/monde-carte-spatiale.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');

type App = Awaited<ReturnType<typeof monterInstance>>;
const one = (app: App, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await monterInstance(avecCarteSpatiale());
  assert.equal(semerMondeApi(app.db, SEMIS_CARTE_SPATIALE), true);
  const h: Record<string, Record<string, string>> = {};
  for (const c of ['antor', 'lea']) {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
      headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${c}` });
    h[c] = { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  }
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const g = one(app, 'SELECT id FROM swn_galaxies WHERE univers_id = ?', E).id as number;
  const fiche = (titre: string) => {
    const id = app.db.prepare("INSERT INTO fiches (cle, creee_via, univers_id, type, titre, charge, cree_le, modifie_le) VALUES ('k' || hex(randomblob(6)), 'ecran', ?, 'lieu', ?, '{}', 1, 1)").run(E, titre).lastInsertRowid as number;
    app.db.prepare("INSERT INTO sections (cle, fiche_id, titre, ordre, contenu, modifie_le, joueurs_lisent) VALUES ('texte', ?, 'Texte', 1, '', '2026-01-01', 1)").run(id);
    return id;
  };
  const f = fiche('Port de Zorgol');
  const nue = fiche('Port nu');
  const sid = app.db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,'s','S',62,63,0.75,'#8b9bf0','',0,1)").run(g, E).lastInsertRowid as number;
  app.db.prepare("INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille, nom, fiche_id) VALUES (?,'lie','planete','rocheux',2,4,0.1,'Zorgolune',?)").run(sid, f);
  const base = `/api/univers/${E}/outils/swn/galaxie/galaxies/${g}/interieur/62/63/astres/lie`;
  const req = (who: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, extra: Record<string, string> = {}, payload?: unknown) =>
    app.inject({ method, url, headers: { ...h[who], ...extra, ...(payload !== undefined ? { 'content-type': 'application/json' } : {}) }, payload: payload as never });
  const lire = async (who: string, id: number, mode = '') => (await req(who, 'GET', `/api/univers/${E}/fiches/${id}${mode}`));
  const liste = async (who: string) => (await req(who, 'GET', `/api/univers/${E}/fiches`));
  const vAstre = () => one(app, "SELECT version FROM swn_astres WHERE cle = 'lie'").version as number;
  const vSysteme = () => one(app, 'SELECT version FROM swn_systemes WHERE id = ?', sid).version as number;
  const illustrer = () => req('antor', 'POST', `${base}/illustrer-fiche`, {}, {});
  return { app, E, f, nue, sid, base, vAstre, vSysteme, req, lire, liste, illustrer };
}

// Panne : « Illustrer la fiche » recopie l'image dans la médiathèque ; ou la fiche ne montre pas l'astre lié.
test('B1 nominal : illustrer une fiche liée ne crée aucun fichier, et la fiche (vue par Léa) montre l’image vivante de Zorgolune', async () => {
  const w = await monde();
  const avant = one(w.app, 'SELECT count(*) n FROM fichiers').n;
  const r = await w.illustrer();
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(one(w.app, 'SELECT count(*) n FROM fichiers').n, avant, 'aucune image ajoutée à la médiathèque');
  for (const who of ['antor', 'lea']) {
    const fiche = (await w.lire(who, w.f)).json();
    assert.equal(fiche.illustration?.vivante, true, who);
    assert.equal(fiche.illustration.nom, 'Zorgolune', who);
    assert.equal(fiche.illustration.adresse, `${w.base}/illustration`, who);
    const img = await w.req(who, 'GET', `${fiche.illustration.adresse}?cote=256`);
    assert.equal(img.statusCode, 200, who);
    assert.equal(img.headers['content-type'], 'image/webp', who);
    assert.ok(img.rawPayload.length > 100, 'une vraie image');
  }
  // la vignette de la grille la porte aussi
  const ligne = (await w.liste('lea')).json().fiches.find((x: any) => x.id === w.f);
  assert.equal(ligne.illustration?.vivante, true);
  // une fiche sans astre reste sans illustration
  assert.equal((await w.lire('lea', w.nue)).json().illustration ?? null, null);
}, { timeout: 120_000 });

// Panne : l'image est figée (copie) ou l'ETag ne dépend pas de l'aspect.
test('B2 bords : changer l’aspect de l’astre change l’ETag de la fiche sans autre geste ; inchangé, 304', async () => {
  const w = await monde();
  await w.illustrer();
  const adresse = (await w.lire('antor', w.f)).json().illustration.adresse as string;
  const a = await w.req('antor', 'GET', `${adresse}?cote=128`);
  assert.equal(a.statusCode, 200);
  const etag = a.headers.etag as string;
  assert.ok(etag && etag.length > 3);
  const meme = await w.req('antor', 'GET', `${adresse}?cote=128`, { 'if-none-match': etag });
  assert.equal(meme.statusCode, 304, 'astre inchangé : 304');
  // le MJ change l'aspect (la porte de l'écran d'édition)
  const m = await w.req('antor', 'PATCH' as never, w.base, {}, { version: w.vAstre(), versionSysteme: w.vSysteme(), aspect: { palette: ['#aa0000', '#00aa00', '#0000aa'] } });
  assert.equal(m.statusCode, 200, m.body);
  const apres = await w.req('antor', 'GET', `${adresse}?cote=128`, { 'if-none-match': etag });
  assert.equal(apres.statusCode, 200, 'ancien ETag : l’image est neuve');
  assert.notEqual(apres.headers.etag, etag);
}, { timeout: 120_000 });

// Panne : le filtre de droits sur le système de l'astre est retiré.
test('B3 exclusion : Léa qui lit la fiche mais pas le système de l’astre ne voit ni image, ni cadre, ni nom d’astre, ni route', async () => {
  const w = await monde();
  await w.illustrer();
  const adresse = (await w.lire('lea', w.f)).json().illustration.adresse as string;
  w.app.db.prepare('UPDATE swn_systemes SET secret = 1 WHERE id = ?').run(w.sid);
  const fiche = await w.lire('lea', w.f);
  assert.equal(fiche.statusCode, 200);
  assert.equal(fiche.json().illustration ?? null, null, 'comme une fiche sans illustration');
  assert.ok(!fiche.body.includes('Zorgolune') && !fiche.body.includes('réservée') && !fiche.body.includes('lié'), fiche.body);
  const ligne = (await w.liste('lea')).json().fiches.find((x: any) => x.id === w.f);
  assert.equal(ligne.illustration ?? null, null);
  assert.ok(!JSON.stringify(ligne).includes('Zorgolune'));
  assert.equal((await w.req('lea', 'GET', `${adresse}?cote=256`)).statusCode, 404);
  // le MJ, lui, la voit toujours ; en mode joueur, comme Léa
  assert.equal((await w.lire('antor', w.f)).json().illustration.vivante, true);
  assert.equal((await w.lire('antor', w.f, '?mode=joueur')).json().illustration ?? null, null);
  // le système redevient lisible : l'image revient sans autre geste
  w.app.db.prepare('UPDATE swn_systemes SET secret = 0 WHERE id = ?').run(w.sid);
  assert.equal((await w.lire('lea', w.f)).json().illustration.vivante, true);
}, { timeout: 120_000 });

// Panne : l'astre délié laisse une image fantôme, ou le joueur lit le message réservé au MJ.
test('B4 repli : astre délié, le MJ lit le message d’astre non lié, Léa rien ; relié, l’image revient', async () => {
  const w = await monde();
  await w.illustrer();
  const del = await w.req('antor', 'DELETE', `${w.base}/fiche?version=${w.vAstre()}&versionSysteme=${w.vSysteme()}`);
  assert.ok(del.statusCode < 300, `${del.statusCode} ${del.body}`);
  const mj = (await w.lire('antor', w.f)).json().illustration;
  assert.deepEqual(mj, { orpheline: true, message: "L'astre de cette illustration n'est plus lié à la fiche." });
  const lea = await w.lire('lea', w.f);
  assert.equal(lea.json().illustration ?? null, null);
  assert.ok(!lea.body.includes('plus lié'));
  assert.equal((await w.lire('antor', w.f, '?mode=joueur')).json().illustration ?? null, null, 'MJ en mode joueur : rien');
  const lie = await w.req('antor', 'PUT', `${w.base}/fiche`, {}, { ficheId: w.f, version: w.vAstre(), versionSysteme: w.vSysteme() });
  assert.ok(lie.statusCode < 300, `${lie.statusCode} ${lie.body}`);
  assert.equal((await w.lire('lea', w.f)).json().illustration.vivante, true);
}, { timeout: 120_000 });
