// Review of kanevas-sons-api-univers, written from the exit criterion: the sound routes of a universe on the token door, by `inject`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'import-sons-revue-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterApi } = await import('./monde-routes-api.js');
const { SEMIS_CARTE_SPATIALE, avecCarteSpatiale } = await import('../outils/swn/monde-carte-spatiale.js');
const { enregistrerImportSons } = await import('./import-sons-api.js');
const { registerSonsRoutes } = await import('./sons.js');
const { registerInstanceSonsRoutes, registerInstanceSonsJeton } = await import('./instance-sons.js');
const { semerMondeApi } = await import('./monde-routes-api.js');
const { creerFiche } = await import('../services/fiches.js');
const { creerJeton } = await import('../services/jetons.js');
const { poserReglage } = await import('../services/reglages.js');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const OUTIL = 'swn/galaxie';
type H = Record<string, string>;
const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};

async function monter() {
  const app = await monterApi(avecCarteSpatiale({ ouvertes: [registerInstanceSonsJeton], api: [enregistrerImportSons], gardees: [registerInstanceSonsRoutes, registerSonsRoutes] }));
  semerMondeApi(app.db, SEMIS_CARTE_SPATIALE);
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor');
  const universId = (nom: string) => (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get(nom) as { id: number }).id;
  const compte = (n: string) => (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get(n) as { id: number }).id;
  const lame = universId("Lame d'Ébène");
  const essai = universId('Essai Kanka');
  const fiche = creerFiche(app.db, compte('antor'), lame, { type: 'lieu', titre: 'Scénario revue', sections: [{ titre: 'Scène', joueursLisent: false }] });
  const section = (app.db.prepare('SELECT id FROM sections WHERE fiche_id = ?').get(fiche.id) as { id: number }).id;
  const jeton = (niveau: 'lecture' | 'ecriture', univers = lame, qui = 'antor', contenu = true) =>
    creerJeton(app.db, compte(qui), { nom: 'T', dureeJours: 30, contenu, ...(contenu ? {} : { outils: [OUTIL] }), acces: { tous: false, univers: [{ universId: univers, niveau }] } } as never, app.horloge()).valeur;
  const bearer = (v: string): H => ({ authorization: `Bearer ${v}` });
  const ecr = bearer(jeton('ecriture'));
  const ap = (h: H, method: 'GET' | 'PUT' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: unknown, extra: H = {}) =>
    app.inject({ method, url, headers: { ...h, ...extra }, payload: payload as never });
  const brut = (h: H, url: string, octets: Buffer, extra: H = {}) => ap(h, 'PUT', url, octets, { 'content-type': 'application/octet-stream', ...extra });
  const base = `/api/v1/univers/${lame}`;
  const lignes = () => JSON.stringify([app.db.prepare('SELECT * FROM sons ORDER BY id').all(), app.db.prepare('SELECT * FROM sons_bibliotheques ORDER BY son_id, univers_id').all()]);
  return { app, antor, lame, essai, fiche, section, jeton, bearer, ecr, ap, brut, base, compte, lignes };
}

function multipart(champs: Record<string, string>, octets: Buffer) {
  const f = 'XfrontiereX';
  const parts: Buffer[] = [];
  for (const [k, v] of Object.entries(champs)) parts.push(Buffer.from(`--${f}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  parts.push(Buffer.from(`--${f}\r\nContent-Disposition: form-data; name="fichier"; filename="a.ogg"\r\nContent-Type: application/octet-stream\r\n\r\n`), octets, Buffer.from(`\r\n--${f}--\r\n`));
  return { payload: Buffer.concat(parts), headers: { 'content-type': `multipart/form-data; boundary=${f}` } };
}

const TYPE = encodeURIComponent(JSON.stringify({ type: 'fond' }));
const COMMUN = JSON.stringify({ type: 'fond', description: 'Pluie battante', licence: 'CC0' });
const BIB = JSON.stringify({ visibilite: 'joueurs', notes: 'Note MJ' });

test('dépôt brut puis multipart : même résultat ; rejeu inchangee sans réécriture ; deux parties et mesures lues', async () => {
  const m = await monter();
  const q = `?nom=Orage&commun=${encodeURIComponent(COMMUN)}&bibliotheque=${encodeURIComponent(BIB)}`;
  const a = await m.brut(m.ecr, `${m.base}/sons/orage${q}`, audio(2000, 3));
  assert.equal(a.statusCode, 200, a.body);
  assert.equal(a.json().etat, 'creee');
  const cle = a.json().cle as string;
  const mp = multipart({ nom: 'Orage', commun: COMMUN, bibliotheque: BIB }, audio(2000, 4));
  const b = await m.ap(m.ecr, 'PUT', `${m.base}/sons/orage2`, mp.payload, mp.headers);
  assert.equal(b.statusCode, 200, b.body);
  assert.equal(b.json().etat, 'creee');
  const strip = (r: Any) => { const { cle: _c, empreinte: _e, son: s, ...x } = r; const { cle: _k, version: _v, empreinte: _ee, deposeLe: _d, modifieLe: _m, ...y } = s; return { x, y }; };
  assert.deepEqual(strip(a.json()), strip(b.json()));
  const lu = (await m.ap(m.ecr, 'GET', `${m.base}/sons/${cle}`)).json();
  assert.equal(lu.nom, 'Orage');
  assert.equal(lu.description, 'Pluie battante');
  assert.equal(lu.visibilite, 'joueurs');
  assert.equal(lu.notes, 'Note MJ');
  assert.equal(typeof lu.version, 'number');
  assert.ok('taille' in lu || 'tailleOctets' in lu || 'format' in lu, JSON.stringify(Object.keys(lu)));
  // replay of the same deposit: no write at all
  const avant = m.lignes();
  const r = await m.brut(m.ecr, `${m.base}/sons/${cle}${q}`, audio(2000, 3));
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().etat, 'inchangee');
  assert.equal(m.lignes(), avant);
});

test('dépôt dont les octets existent déjà et sont visibles : 409 son_existant avec la clé', async () => {
  const m = await monter();
  const a = (await m.brut(m.ecr, `${m.base}/sons/un?nom=Un&commun=${TYPE}`, audio(1500, 5))).json();
  const r = await m.brut(m.ecr, `${m.base}/sons/deux?nom=Deux&commun=${TYPE}`, audio(1500, 5));
  assert.equal(r.statusCode, 409, r.body);
  assert.equal(r.json().code, 'son_existant');
  assert.ok(r.body.includes(a.cle), r.body);
});

test('PATCH : If-Match périmé = 412 son_modifie, rien écrit ; version périmée = 409 ; If-Match courant passe', async () => {
  const m = await monter();
  const s = (await m.brut(m.ecr, `${m.base}/sons/patch1?nom=P&commun=${TYPE}`, audio(1500, 6))).json();
  const lu = (await m.ap(m.ecr, 'GET', `${m.base}/sons/${s.cle}`));
  const etag = lu.headers.etag as string;
  assert.match(etag, /^"[0-9a-f]{32}"$/);
  const ok = await m.ap(m.ecr, 'PATCH', `${m.base}/sons/${s.cle}`, { commun: { description: 'v2' } }, { 'if-match': etag });
  assert.equal(ok.statusCode, 200, ok.body);
  const avant = m.lignes();
  const perime = await m.ap(m.ecr, 'PATCH', `${m.base}/sons/${s.cle}`, { commun: { description: 'v3' } }, { 'if-match': etag });
  assert.equal(perime.statusCode, 412, perime.body);
  assert.equal(perime.json().code, 'son_modifie');
  assert.equal(m.lignes(), avant);
  const vers = await m.ap(m.ecr, 'PATCH', `${m.base}/sons/${s.cle}`, { commun: { description: 'v3', version: s.son.version } });
  assert.equal(vers.statusCode, 409, vers.body);
  assert.equal(vers.json().code, 'son_modifie');
  assert.equal(m.lignes(), avant);
  assert.equal((await m.ap(m.ecr, 'PATCH', `${m.base}/sons/${s.cle}`, { commun: { description: 'x' } })).statusCode, 400, 'ni If-Match ni version');
});

test('remplacement du fichier ; plage 206 ; 413 sans rien écrire ; lecture seule 403 avant tout service', async () => {
  const m = await monter();
  const s = (await m.brut(m.ecr, `${m.base}/sons/remplace?nom=R&commun=${TYPE}`, audio(1500, 7))).json();
  const etag = (await m.ap(m.ecr, 'GET', `${m.base}/sons/${s.cle}`)).headers.etag as string;
  const rem = await m.brut(m.ecr, `${m.base}/sons/${s.cle}/fichier`, audio(1800, 8), { 'if-match': etag });
  assert.equal(rem.statusCode, 200, rem.body);
  assert.equal(rem.json().etat, 'mise_a_jour');
  const plage = await m.ap(m.ecr, 'GET', `${m.base}/sons/${s.cle}/fichier`, undefined, { range: 'bytes=0-9' });
  assert.equal(plage.statusCode, 206);
  assert.equal(plage.headers['content-range'], 'bytes 0-9/1800');
  assert.equal(plage.rawPayload.length, 10);
  // too heavy: 413 declared by Content-Length, nothing written
  poserReglage(m.app.db, 'fichiers_max_mo', '1', null);
  const avant = m.lignes();
  const gros = await m.brut(m.ecr, `${m.base}/sons/gros?nom=Gros&commun=${TYPE}`, audio(1024 * 1024 + 10, 9));
  assert.equal(gros.statusCode, 413, gros.body);
  assert.equal(gros.json().code, 'fichier_trop_lourd');
  assert.equal(m.lignes(), avant);
  const grosMp = multipart({ nom: 'Gros2', commun: JSON.stringify({ type: 'fond' }) }, audio(1024 * 1024 + 10, 10));
  const r2 = await m.ap(m.ecr, 'PUT', `${m.base}/sons/gros2`, grosMp.payload, grosMp.headers);
  assert.equal(r2.statusCode, 413, r2.body);
  assert.equal(m.lignes(), avant);
  // read-only token
  const lec = m.bearer(m.jeton('lecture'));
  for (const [met, url] of [['PUT', `/sons/xxx?nom=X&commun=${TYPE}`], ['PATCH', `/sons/${s.cle}`], ['DELETE', `/sons/${s.cle}`], ['POST', `/sons/${s.cle}/importer`], ['PUT', `/sons/${s.cle}/fichier`]] as const) {
    const r = await m.ap(lec, met, `${m.base}${url}`, met === 'PATCH' ? { commun: { description: 'z' } } : undefined);
    assert.equal(r.statusCode, 403, `${met} ${url} ${r.body}`);
    assert.equal(r.json().code, 'lecture_seule');
  }
  assert.equal((await m.ap(lec, 'GET', `${m.base}/sons/${s.cle}`)).statusCode, 200);
  assert.equal(m.lignes(), avant);
});

test('jeton sans contenu : aucune route de sons ; autre univers : 404 ; compte plus MJ : plus d’écriture ; sans jeton : 401', async () => {
  const m = await monter();
  const sans = m.bearer(m.jeton('ecriture', m.lame, 'antor', false));
  for (const [met, url] of [['GET', `${m.base}/sons`], ['GET', `/api/v1/sons/tags`], ['PUT', `${m.base}/sons/xxx?nom=X&commun=${TYPE}`]] as const) {
    const r = await m.ap(sans, met, url, met === 'PUT' ? audio(1200) : undefined, met === 'PUT' ? { 'content-type': 'application/octet-stream' } : {});
    assert.ok([401, 403, 404].includes(r.statusCode), `${met} ${url} ${r.statusCode}`);
    assert.ok(r.statusCode !== 200);
  }
  assert.equal((await m.ap(m.ecr, 'GET', `/api/v1/univers/${m.essai}/sons`)).statusCode, 404);
  assert.equal((await m.ap({}, 'GET', `${m.base}/sons`)).statusCode, 401);
  assert.equal((await m.ap(m.ecr, 'GET', `/api/v1/sons/tags`)).statusCode, 200);
  assert.equal((await m.ap(m.bearer(m.jeton('lecture')), 'GET', `/api/v1/sons/tags`)).statusCode, 200);
  m.app.db.prepare("UPDATE membres SET role = 'joueur' WHERE univers_id = ? AND compte_id = ?").run(m.lame, m.compte('antor'));
  const r = await m.brut(m.ecr, `${m.base}/sons/yyy?nom=Y&commun=${TYPE}`, audio(1200, 2));
  assert.ok(r.statusCode >= 400 && r.statusCode < 500, `${r.statusCode} ${r.body}`);
  assert.equal((await m.app.db.prepare('SELECT COUNT(*) n FROM sons').get() as { n: number }).n, 0);
});

test('GET /sons : 50 par page sans total, suivante, filtre texte ; un joueur ne voit pas « MJ seul » ni son compte', async () => {
  const m = await monter();
  for (let i = 0; i < 52; i++) {
    const r = await m.brut(m.ecr, `${m.base}/sons/son${i}?nom=Son${String(i).padStart(2, "0")}&commun=${TYPE}&bibliotheque=${encodeURIComponent(JSON.stringify({ visibilite: i === 0 ? 'mj' : 'joueurs' }))}`, audio(1100, (i % 200) + 1));
    assert.equal(r.statusCode, 200, r.body);
  }
  const p1 = (await m.ap(m.ecr, 'GET', `${m.base}/sons`)).json();
  assert.equal(p1.sons.length, 50);
  assert.ok(p1.suivante);
  assert.ok(!('total' in p1));
  const p2 = (await m.ap(m.ecr, 'GET', `${m.base}/sons?apres=${p1.suivante}`)).json();
  assert.equal(p2.sons.length, 2);
  assert.equal(p2.suivante, null);
  const f = (await m.ap(m.ecr, 'GET', `${m.base}/sons?q=Son07`)).json();
  assert.equal(f.sons.length, 1);
  assert.equal(f.sons[0].nom, 'Son07');
  // a player's token: the « MJ seul » sound is absent
  const lea = m.bearer(creerJeton(m.app.db, m.compte('lea'), { nom: 'L', dureeJours: 30, contenu: true, acces: { tous: false, univers: [{ universId: m.lame, niveau: 'lecture' }] } } as never, m.app.horloge()).valeur);
  const pj = await m.ap(lea, 'GET', `${m.base}/sons`);
  assert.equal(pj.statusCode, 200, pj.body);
  const noms = (pj.json().sons as Any[]).map((x) => x.nom);
  assert.ok(!noms.includes('Son00'));
  assert.ok(!('total' in pj.json()));
  const mjCle = (m.app.db.prepare("SELECT cle FROM sons WHERE nom = 'Son00'").get() as { cle: string }).cle;
  const cache = await m.ap(lea, 'GET', `${m.base}/sons/${mjCle}`);
  const inconnu = await m.ap(lea, 'GET', `${m.base}/sons/zzzzzzzz`);
  assert.equal(cache.statusCode, 404);
  assert.equal(cache.body, inconnu.body);
});

test('placement : liste entière dans la section ; import au passage d’un son de la globale ; clé inconnue refuse tout, rien écrit ; relecture', async () => {
  const m = await monter();
  const s = (await m.brut(m.ecr, `${m.base}/sons/place?nom=Place&commun=${TYPE}`, audio(1300, 11))).json();
  const g = await m.app.inject({ method: 'POST', url: `/api/univers/${m.essai}/sons?nom=Globale&type=fond&visibilite=joueurs`, headers: { ...m.antor, 'content-type': 'application/octet-stream' }, payload: audio(1300, 12) });
  assert.equal(g.statusCode, 200, g.body);
  const gcle = g.json().cle as string;
  const url = `${m.base}/fiches/${m.fiche.id}/sections/${m.section}/sons`;
  const p = await m.ap(m.ecr, 'PUT', url, { sons: [{ son: s.cle, libelle: 'Fond' }] });
  assert.equal(p.statusCode, 200, p.body);
  assert.equal(p.json().sons.length, 1);
  const sec = (await lireSections(m)).find((x) => x.id === m.section);
  assert.equal(sec.sons.length, 1);
  assert.equal(sec.sons[0].son.cle, s.cle);
  const avant = m.lignes();
  const bad = await m.ap(m.ecr, 'PUT', url, { sons: [{ son: s.cle }, { son: gcle }, { son: 'inconnu99' }] });
  assert.equal(bad.statusCode, 404, bad.body);
  assert.equal(m.lignes(), avant, 'rien écrit, import compris');
  const sec2 = (await lireSections(m)).find((x) => x.id === m.section);
  assert.equal(sec2.sons.length, 1);
  const ok = await m.ap(m.ecr, 'PUT', url, { sons: [{ son: gcle }, { son: s.cle }] });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.deepEqual((ok.json().sons as Any[]).map((x) => x.son.cle), [gcle, s.cle]);
  assert.equal((m.app.db.prepare('SELECT COUNT(*) n FROM sons_bibliotheques WHERE univers_id = ?').get(m.lame) as { n: number }).n, 2);
  // by key of the section and sheet too is not required; a replay of the same list changes nothing
  const avant2 = m.lignes();
  const rejeu = await m.ap(m.ecr, 'PUT', url, { sons: [{ son: gcle }, { son: s.cle }] });
  assert.equal(rejeu.statusCode, 200);
  assert.equal(m.lignes(), avant2);
});

test('POST importer : un son de la globale rejoint la bibliothèque de l’univers ; DELETE d’un son placé : 409 son_utilise, puis retiré section montrée', async () => {
  const m = await monter();
  const g = await m.app.inject({ method: 'POST', url: `/api/univers/${m.essai}/sons?nom=Globale2&type=fond&visibilite=joueurs`, headers: { ...m.antor, 'content-type': 'application/octet-stream' }, payload: audio(1300, 13) });
  const gcle = g.json().cle as string;
  assert.equal((await m.ap(m.ecr, 'GET', `${m.base}/sons/${gcle}`)).statusCode, 404, 'pas encore dans l’univers');
  const imp = await m.ap(m.ecr, 'POST', `${m.base}/sons/${gcle}/importer`, {});
  assert.equal(imp.statusCode, 200, imp.body);
  assert.equal(imp.json().cle, gcle);
  assert.equal((await m.ap(m.ecr, 'GET', `${m.base}/sons/${gcle}`)).statusCode, 200);
  const url = `${m.base}/fiches/${m.fiche.id}/sections/${m.section}/sons`;
  assert.equal((await m.ap(m.ecr, 'PUT', url, { sons: [{ son: gcle }] })).statusCode, 200);
  const avant = m.lignes();
  const d = await m.ap(m.ecr, 'DELETE', `${m.base}/sons/${gcle}`);
  assert.equal(d.statusCode, 409, d.body);
  assert.equal(d.json().code, 'son_utilise');
  assert.equal(m.lignes(), avant);
  const vu = await m.ap(m.ecr, 'DELETE', `${m.base}/sons/${gcle}?vu=${m.section}`);
  assert.equal(vu.statusCode, 204, vu.body);
  assert.equal((await m.ap(m.ecr, 'GET', `${m.base}/sons/${gcle}`)).statusCode, 404);
});

test('lot : creee, inchangee, refusee comptées sous « sons », refus avec clé et code ; lot clos 409 lot_clos ; l’alias suit', async () => {
  const m = await monter();
  const valeur = (creerJeton(m.app.db, m.compte('antor'), m.lame, { nom: 'L2', dureeJours: 30 } as never) as Any).valeur;
  const h = m.bearer(valeur);
  const o = await m.ap(h, 'POST', `${m.base}/lots`, {});
  assert.equal(o.statusCode, 201, o.body);
  const lotId = o.json().lotId as number;
  assert.ok(lotId, o.body);
  const u = `?lot=${lotId}&nom=Lot&commun=${TYPE}`;
  assert.equal((await m.brut(h, `${m.base}/sons/lot1${u}`, audio(1400, 21))).json().etat, 'creee');
  assert.equal((await m.brut(h, `${m.base}/sons/lot1${u}`, audio(1400, 21))).json().etat, 'inchangee');
  const ref = await m.brut(h, `/api/import/v1/univers/${m.lame}/sons/lot2${u}`, audio(1400, 21));
  assert.equal(ref.statusCode, 409, ref.body);
  const l = (await m.ap(h, 'GET', `${m.base}/lots/${lotId}`)).json() as Any;
  assert.equal(l.compteurs.sons.creees, 1);
  assert.equal(l.compteurs.sons.inchangees, 1);
  assert.equal(l.compteurs.sons.refusees, 1);
  const refus = (l.rapport as Any[]).find((x) => x.cle === 'lot2');
  assert.ok(refus, JSON.stringify(l.rapport));
  assert.equal(refus.code, 'son_existant');
  const cl = await m.ap(h, 'POST', `${m.base}/lots/${lotId}/clore`, {});
  assert.ok(cl.statusCode < 300, cl.body);
  const apres = await m.brut(h, `${m.base}/sons/lot3${u}`, audio(1400, 22));
  assert.equal(apres.statusCode, 409);
  assert.equal(apres.json().code, 'lot_clos');
  assert.equal((m.app.db.prepare("SELECT COUNT(*) n FROM sons WHERE nom = 'Lot'").get() as { n: number }).n, 1);
});

async function lireSections(m: Awaited<ReturnType<typeof monter>>): Promise<Any[]> {
  const r = await m.app.inject({ method: 'GET', url: `/api/univers/${m.lame}/fiches/${m.fiche.id}`, headers: m.antor });
  assert.equal(r.statusCode, 200, r.body);
  return r.json().sections as Any[];
}

test('son du système : partie bibliothèque envoyée par un MJ d’univers refusée en entier (bibliotheque_systeme), rien écrit, sur PATCH et PUT', async () => {
  const m = await monter();
  const ap = m.ap;
  const co = async (compte: string): Promise<H> => {
    const res = await m.app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const [admin, mira] = [await co('admin'), await co('mira')];
  const zeta = (await ap(m.antor, 'POST', `/api/univers/${m.lame}/systeme-nouveau`, { nom: 'ZetaRevue' })).json();
  assert.equal((await ap(admin, 'POST', `/api/instance/systemes/${zeta.id}/membres`, { username: 'antor' })).statusCode, 201);
  const umira = (await ap(mira, 'POST', '/api/univers', { nom: 'UMiraRevue' })).json();
  assert.equal((await ap(mira, 'PUT', `/api/univers/${umira.id}/systeme`, { systemeId: zeta.id })).statusCode, 204);
  const dep = await ap({ ...m.antor, 'content-type': 'application/octet-stream' }, 'POST', `/api/systemes/${zeta.id}/sons?nom=Sys&type=fond&visibilite=joueurs`, audio(1500, 31));
  assert.equal(dep.statusCode, 200, dep.body);
  const cle = dep.json().cle as string;
  const jm = m.bearer(creerJeton(m.app.db, m.compte('mira'), { nom: 'M', dureeJours: 30, contenu: true, acces: { tous: false, univers: [{ universId: umira.id, niveau: 'ecriture' }] } } as never, m.app.horloge()).valeur);
  const b = `/api/v1/univers/${umira.id}/sons/${cle}`;
  const lu = await ap(jm, 'GET', b);
  assert.equal(lu.statusCode, 200, lu.body);
  const etag = lu.headers.etag as string;
  const avant = m.lignes();
  const essais: [string, unknown, H][] = [
    ['PATCH', { bibliotheque: { notes: 'N' } }, {}],
    ['PATCH', { commun: { description: 'Ne passe pas' }, bibliotheque: { visibilite: 'mj' } }, { 'if-match': etag }],
  ];
  for (const [met, corps, extra] of essais) {
    const r = await ap(jm, met as 'PATCH', b, corps, extra);
    assert.equal(r.statusCode, 403, r.body);
    assert.equal(r.json().code, 'bibliotheque_systeme');
  }
  const put = await ap(jm, 'PUT', `${b}?bibliotheque=${encodeURIComponent(JSON.stringify({ notes: 'N' }))}`, undefined);
  assert.equal(put.statusCode, 403, put.body);
  assert.equal(put.json().code, 'bibliotheque_systeme');
  assert.equal(m.lignes(), avant, 'rien écrit');
});
