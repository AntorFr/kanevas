// kanevas-sons-administration-routes (AD-sons-admin-1, AD-86): tags and purge by the instance door, session and token twins.
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { trouverCompte } = await import('../services/comptes.js');
const { deposerSon, modifierSon, retirerDeBibliotheque, poserSonsDeSection, sonsDeSection } = await import('../services/sons.js');
const { creerFiche } = await import('../services/fiches.js');
type Any = Record<string, any>;

const MP3 = (n: number) => Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, n)]);

async function connecter(app: Awaited<ReturnType<typeof monterInstance>>, compte: string) {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}

async function monde() {
  const app = await monterInstance();
  const admin = await connecter(app, 'admin');
  const antor = await connecter(app, 'antor');
  const adminId = trouverCompte(app.db, 'admin')!.id;
  const univ = (await app.inject({ method: 'POST', url: '/api/univers', headers: admin, payload: { nom: 'Lame' } })).json() as Any;
  const jeton = async (niveau: string) =>
    ({ authorization: `Bearer ${(await app.inject({ method: 'POST', url: '/api/compte/jetons', headers: admin,
      payload: { nom: 'T', dureeJours: 30, acces: { tous: true, niveauTous: niveau } } })).json().valeur}` });
  const a = { compteId: adminId };
  const son = async (n: number, nom: string, etiquettes: Record<string, string[]> = {}) => {
    const s = await deposerSon(app.db, a, univ.id, Readable.from([MP3(n)]), nom, { type: 'fond', visibilite: 'joueurs' });
    return Object.keys(etiquettes).length ? modifierSon(app.db, a, univ.id, s.cle, { version: s.version, etiquettes }) : s;
  };
  const idDe = (cle: string) => app.db.prepare('SELECT id FROM sons WHERE cle = ?').pluck().get(cle) as number;
  const nbTags = () => (app.db.prepare('SELECT COUNT(*) n FROM sons_tags').get() as { n: number }).n;
  return { app, admin, antor, univ, jeton, a, adminId, son, idDe, nbTags };
}

const PREFIXES = ['/api/instance/sons', '/api/v1/instance/sons'];

test('portes : session non administrateur 404, sans session refusé, jeton ecriture 403 niveau_insuffisant, partout', async () => {
  const m = await monde();
  const ecr = await m.jeton('ecriture');
  const chemins: Array<[string, string]> = [['GET', '/tags'], ['GET', '/categories'], ['GET', '/valeurs'], ['GET', '/purge'],
    ['POST', '/purge'], ['POST', '/categories'], ['POST', '/valeurs'], ['GET', '/categories/1/compte'], ['DELETE', '/valeurs/1?compte=0']];
  for (const [methode, c] of chemins) {
    const rs = await m.app.inject({ method: methode as 'GET', url: `/api/instance/sons${c}`, headers: m.antor, payload: methode === 'POST' ? {} : undefined });
    assert.equal(rs.statusCode, 404, `${methode} ${c} session non admin`);
    const sans = await m.app.inject({ method: methode as 'GET', url: `/api/instance/sons${c}`, payload: methode === 'POST' ? {} : undefined });
    assert.ok([401, 403, 404].includes(sans.statusCode), `${methode} ${c} sans session: ${sans.statusCode}`);
    const rj = await m.app.inject({ method: methode as 'GET', url: `/api/v1/instance/sons${c}`, headers: ecr, payload: methode === 'POST' ? {} : undefined });
    assert.equal(rj.statusCode, 403, `${methode} ${c} jeton ecriture`);
    assert.equal(rj.json().code, 'niveau_insuffisant');
  }
  // The admin cookie opens no token door, and a token no session door.
  assert.equal((await m.app.inject({ method: 'GET', url: '/api/v1/instance/sons/tags', headers: m.admin })).statusCode, 401);
  assert.notEqual((await m.app.inject({ method: 'GET', url: '/api/instance/sons/tags', headers: await m.jeton('administrateur') })).statusCode, 200);
  // Nothing was written by the refusals.
  assert.equal(m.app.db.prepare("SELECT COUNT(*) FROM sons_categories WHERE nom = 'X'").pluck().get(), 0);
});

for (const prefixe of PREFIXES) {
  test(`${prefixe} : tags — liste, ajout, renommage, nom pris 409, inconnu 404, compte puis retrait`, async () => {
    const m = await monde();
    const h = prefixe.startsWith('/api/v1') ? await m.jeton('administrateur') : m.admin;
    const req = (methode: string, url: string, payload?: unknown) => m.app.inject({ method: methode as 'GET', url: `${prefixe}${url}`, headers: h, payload: payload as Any });
    const liste = await req('GET', '/categories');
    assert.equal(liste.statusCode, 200, liste.body);
    const genre = (liste.json().categories as Any[]).find((c) => c.nom === 'Genre')!;
    const nouvelle = await req('POST', '/categories', { nom: 'Époque' });
    assert.equal(nouvelle.statusCode, 201, nouvelle.body);
    assert.equal((await req('POST', '/categories', { nom: 'époque' })).json().code ?? 'nom_existant', 'nom_existant');
    assert.equal((await req('POST', '/categories', { nom: 'époque' })).statusCode, 409);
    assert.equal((await req('POST', '/categories', {})).statusCode, 400);
    const ep = await req('POST', '/valeurs', { categorieId: genre.id, nom: 'Epique' });
    assert.equal(ep.statusCode, 201, ep.body);
    assert.equal((await req('POST', '/valeurs', { categorieId: genre.id, nom: 'EPIQUE' })).statusCode, 409);
    assert.equal((await req('POST', '/valeurs', { nom: 'Sans' })).statusCode, 400);
    assert.equal((await req('POST', '/valeurs', { categorieId: '1', nom: 'Sans' })).statusCode, 400);
    assert.equal((await req('POST', '/valeurs', { categorieId: 999999, nom: 'Sans' })).statusCode, 404);
    assert.equal((await req('PATCH', `/valeurs/${ep.json().id}`, { nom: 'Épique' })).json().nom, 'Épique');
    assert.equal((await req('PATCH', '/valeurs/999999', { nom: 'Z' })).statusCode, 404);
    assert.equal((await req('PATCH', '/categories/999999', { nom: 'Z' })).statusCode, 404);
    assert.equal((await req('GET', '/valeurs/999999/compte')).statusCode, 404);
    assert.equal((await req('GET', '/categories/999999/compte')).statusCode, 404);
    assert.equal((await req('DELETE', '/valeurs/999999?compte=0')).statusCode, 404);
    assert.equal((await req('GET', '/valeurs/abc/compte')).statusCode, 404);

    assert.equal((await req('POST', '/valeurs', { categorieId: genre.id, nom: 'Calme' })).statusCode, 201);
    const s1 = await m.son(1, 'Taverne', { Genre: ['Épique'] });
    const s2 = await m.son(2, 'Forge', { Genre: ['Épique', 'Calme'] });
    await m.son(3, 'Sans');
    const vid = ep.json().id;
    assert.deepEqual((await req('GET', `/valeurs/${vid}/compte`)).json(), { sons: 2 });
    const avant = m.nbTags();
    assert.equal((await req('DELETE', `/valeurs/${vid}`)).statusCode, 400, 'sans ?compte');
    assert.equal((await req('DELETE', `/valeurs/${vid}?compte=abc`)).statusCode, 400);
    assert.equal((await req('DELETE', `/valeurs/${vid}?compte=-1`)).statusCode, 400);
    const perime = await req('DELETE', `/valeurs/${vid}?compte=3`);
    assert.equal(perime.statusCode, 409, perime.body);
    assert.equal(perime.json().code, 'compte_change');
    assert.equal(perime.json().compte, 2);
    assert.equal(m.nbTags(), avant, 'rien retiré');
    const ok = await req('DELETE', `/valeurs/${vid}?compte=2`);
    assert.equal(ok.statusCode, 204, ok.body);
    assert.equal(m.nbTags(), avant - 2, 'seuls ses rattachements');
    assert.equal(m.app.db.prepare('SELECT COUNT(*) FROM sons').pluck().get(), 3);
    assert.equal((await req('GET', `/valeurs/${vid}/compte`)).statusCode, 404);
    assert.ok(s1.cle && s2.cle);

    // Category: its count, a stale count refused, then removal.
    const cat = await req('GET', `/categories/${genre.id}/compte`);
    assert.equal(cat.statusCode, 200);
    assert.equal(cat.json().sons, 1);
    const cp = await req('DELETE', `/categories/${genre.id}?compte=9`);
    assert.equal(cp.statusCode, 409); assert.equal(cp.json().compte, 1);
    assert.equal((await req('DELETE', `/categories/${genre.id}?compte=1`)).statusCode, 204);
    assert.equal((await req('GET', '/categories')).json().categories.some((c: Any) => c.id === genre.id), false);
  });

  test(`${prefixe} : purge — trois orphelins, deux nommés effacés, refus 400 sans effet`, async () => {
    const m = await monde();
    const h = prefixe.startsWith('/api/v1') ? await m.jeton('administrateur') : m.admin;
    const req = (methode: string, url: string, payload?: unknown) => m.app.inject({ method: methode as 'GET', url: `${prefixe}${url}`, headers: h, payload: payload as Any });
    const s = [await m.son(11, 'Un'), await m.son(12, 'Deux'), await m.son(13, 'Trois')];
    s.forEach((x) => retirerDeBibliotheque(m.app.db, m.a, m.univ.id, x.cle));
    const ids = s.map((x) => `son:${m.idDe(x.cle)}`);
    const page = await req('GET', '/purge');
    assert.equal(page.statusCode, 200, page.body);
    for (const i of ids) assert.ok((page.json().lignes as Any[]).some((l) => l.id === i), i);
    const nb = () => m.app.db.prepare('SELECT COUNT(*) FROM sons').pluck().get();
    const avant = nb();
    for (const corps of [{}, { ids: [] }, { ids: ['son:abc'] }, { ids: ['zz'] }, { ids: [ids[0]], tout: true }, { tout: true }, { ids: ids, tout: true },
      { ids: Array.from({ length: 101 }, (_, i) => `son:${i + 1}`) }, { ids: 'son:1' }, [ids[0]]]) {
      const r = await req('POST', '/purge', corps);
      assert.equal(r.statusCode, 400, JSON.stringify(corps).slice(0, 60) + r.body);
      assert.match(r.json().code, /^(purge_invalide|ids_vide|id_inconnu|ids_trop_nombreux)$/, r.body.slice(0, 120));
    }
    assert.equal(nb(), avant, 'rien effacé');
    assert.equal((await req('GET', '/purge?apres=nimportequoi')).statusCode, 400);
    // A well-formed id with no sound nor file of that number is invalid, even beside valid orphans: nothing is erased.
    const inconnu = await req('POST', '/purge', { ids: [ids[0], ids[1], 'son:999999'] });
    assert.equal(inconnu.statusCode, 400, inconnu.body);
    assert.equal(inconnu.json().code, 'id_inconnu');
    assert.equal(nb(), avant, 'rien effacé');
    // A sound put back in a library between the list and the send is « absent » and stays.
    m.app.db.prepare("INSERT INTO sons_bibliotheques (son_id, univers_id, visibilite, ajoute_le) VALUES (?, ?, 'joueurs', '2026-01-01')").run(m.idDe(s[2].cle), m.univ.id);
    const r = await req('POST', '/purge', { ids: [ids[0], ids[1], ids[2]] });
    assert.equal(r.statusCode, 200, r.body);
    assert.deepEqual(r.json(), { effaces: [ids[0], ids[1]], absents: [ids[2]], echecs: [] });
    const reste = (await req('GET', '/purge')).json().lignes as Any[];
    assert.ok(!reste.some((l) => l.id === ids[2]), 'back in a library: no longer listed, still in the table');
    assert.ok(!reste.some((l) => l.id === ids[0]));
    assert.equal(nb(), avant - 2);
    // A replay of an erased id: no row any more, so unknown, so invalid (no tombstone).
    const rejeu = await req('POST', '/purge', { ids: [ids[0]] });
    assert.equal(rejeu.statusCode, 400);
    assert.equal(rejeu.json().code, 'id_inconnu');
  });
}

test('purger un son placé rend un son manquant sous son nom dans la section', async () => {
  const m = await monde();
  const h = await m.jeton('administrateur');
  const fiche = creerFiche(m.app.db, m.adminId, m.univ.id, { type: 'lieu', titre: 'Taverne', sections: [{ titre: 'Ouverte', joueursLisent: true }] });
  const section = m.app.db.prepare('SELECT id FROM sections WHERE fiche_id = ?').pluck().get(fiche.id) as number;
  const s = await m.son(21, 'Murmures');
  poserSonsDeSection(m.app.db, m.a, m.univ.id, fiche.id, section, [{ son: s.cle }]);
  retirerDeBibliotheque(m.app.db, m.a, m.univ.id, s.cle, [section]);
  const r = await m.app.inject({ method: 'POST', url: '/api/v1/instance/sons/purge', headers: h, payload: { ids: [`son:${m.idDe(s.cle)}`] } });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().effaces.length, 1);
  const ligne = m.app.db.prepare('SELECT son_id, manquant_nom FROM sections_sons WHERE section_id = ?').get(section) as Any;
  assert.equal(ligne.son_id, null);
  assert.equal(ligne.manquant_nom, 'Murmures');
  assert.ok(sonsDeSection);
});

test('jeton d’un compte déchu : 403 sur les routes d’instance (tags et purge), ecriture gardé ailleurs', async () => {
  const m = await monde();
  const h = await m.jeton('administrateur');
  assert.equal((await m.app.inject({ method: 'GET', url: '/api/v1/instance/sons/categories', headers: h })).statusCode, 200);
  m.app.db.prepare('UPDATE comptes SET admin_vu_le = NULL WHERE id = ?').run(m.adminId);
  for (const [methode, url] of [['GET', '/categories'], ['GET', '/purge'], ['POST', '/purge'], ['POST', '/categories']]) {
    const r = await m.app.inject({ method: methode as 'GET', url: `/api/v1/instance/sons${url}`, headers: h, payload: methode === 'POST' ? { nom: 'X', ids: ['son:1'] } : undefined });
    assert.equal(r.statusCode, 403, `${methode} ${url}`);
    assert.equal(r.json().code, 'niveau_insuffisant');
  }
  assert.equal(m.app.db.prepare("SELECT COUNT(*) FROM sons_categories WHERE nom = 'X'").pluck().get(), 0);
  assert.equal((await m.app.inject({ method: 'GET', url: `/api/v1/univers/${m.univ.id}/fiches`, headers: h })).statusCode, 200);
});
