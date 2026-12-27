// Ensemble tests of kanevas-sons-api, written from the need (B-140, P-36) and the exit criterion: the guard matrix of AD-jetons-1 played
// on a sound route of each space (universe, system, global), then the script's journey. Door: the real routes by `inject`, stub accounts.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'import-sons-api-besoin-'));
delete process.env.DB_PATH;

const { monterApi } = await import('./monde-routes-api.js');
const { avecCarteSpatiale } = await import('../outils/swn/monde-carte-spatiale.js');
const { enregistrerImportSons } = await import('./import-sons-api.js');
const { registerSonsRoutes } = await import('./sons.js');
const { registerInstanceSonsRoutes, registerInstanceSonsJeton } = await import('./instance-sons.js');
const { creerFiche } = await import('../services/fiches.js');
const { creerJeton } = await import('../services/jetons.js');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
type H = Record<string, string>;
const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};
const TYPE = encodeURIComponent(JSON.stringify({ type: 'fond' }));
const COMMUN = encodeURIComponent(JSON.stringify({ type: 'fond', description: 'Pluie battante' }));
const BIB = encodeURIComponent(JSON.stringify({ visibilite: 'joueurs', notes: 'Note MJ' }));
const OCTETS = { 'content-type': 'application/octet-stream' };

// antor: GM of Lame (attached to Zeta) and of Zeta; mira: GM of UMira (attached to Zeta), not of Zeta; lea: player of Lame;
// teo: GM of UTeo, which has no system.
async function monde() {
  const app = await monterApi(avecCarteSpatiale({ ouvertes: [registerInstanceSonsJeton], api: [enregistrerImportSons], gardees: [registerInstanceSonsRoutes, registerSonsRoutes] }));
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const [antor, mira, teo, admin] = [await co('antor'), await co('mira'), await co('teo'), await co('admin')];
  await co('lea');
  const ap = (h: H, method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: unknown, extra: H = {}) =>
    app.inject({ method, url, headers: { ...h, ...extra }, payload: payload as never });
  const compte = (u: string) => (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get(u) as { id: number }).id;
  const lame = (await ap(antor, 'POST', '/api/univers', { nom: 'LameBesoin' })).json();
  const zeta = (await ap(antor, 'POST', `/api/univers/${lame.id}/systeme-nouveau`, { nom: 'ZetaBesoin' })).json();
  assert.equal((await ap(admin, 'POST', `/api/instance/systemes/${zeta.id}/membres`, { username: 'antor' })).statusCode, 201);
  const umira = (await ap(mira, 'POST', '/api/univers', { nom: 'UMiraBesoin' })).json();
  assert.equal((await ap(mira, 'PUT', `/api/univers/${umira.id}/systeme`, { systemeId: zeta.id })).statusCode, 204);
  const uteo = (await ap(teo, 'POST', '/api/univers', { nom: 'UTeoBesoin' })).json();
  const eta = (await ap(antor, 'POST', '/api/systemes', { nom: 'EtaBesoin' })).json();
  assert.equal((await ap(admin, 'POST', `/api/instance/systemes/${eta.id}/membres`, { username: 'antor' })).statusCode, 201);
  app.db.prepare("INSERT INTO membres (univers_id, compte_id, role) VALUES (?, ?, 'joueur')").run(lame.id, compte('lea'));
  type Opt = { contenu?: boolean; systemes?: { id: number; niveau: 'lecture' | 'ecriture' }[]; univers?: { universId: number; niveau: 'lecture' | 'ecriture' }[] };
  const jeton = (qui: string, o: Opt): H => {
    const contenu = o.contenu ?? true;
    const acces = { tous: false, univers: o.univers ?? [{ universId: lame.id, niveau: 'lecture' }] };
    const v = creerJeton(app.db, compte(qui), { nom: 'T', dureeJours: 30, contenu, ...(contenu ? {} : { outils: ['swn/galaxie'] }), acces, ...(o.systemes ? { systemes: o.systemes } : {}) } as never, app.horloge()).valeur;
    return { authorization: `Bearer ${v}` };
  };
  const brut = (h: H, url: string, octets: Buffer, extra: H = {}) => ap(h, 'PUT', url, octets, { ...OCTETS, ...extra });
  const etat = () => JSON.stringify([
    app.db.prepare('SELECT * FROM sons ORDER BY id').all(),
    app.db.prepare('SELECT * FROM sons_bibliotheques ORDER BY son_id, univers_id').all(),
    app.db.prepare('SELECT * FROM sections_sons').all(),
  ]);
  const fiche = (universId: number, titre: string, qui = 'antor') => {
    const f = creerFiche(app.db, compte(qui), universId, { type: 'objet', titre, sections: [{ titre: 'Texte', joueursLisent: true }] });
    const sec = (app.db.prepare('SELECT id FROM sections WHERE fiche_id = ?').get(f.id) as { id: number }).id;
    return { fid: f.id, sid: sec };
  };
  const ecrZ = jeton('antor', { systemes: [{ id: zeta.id, niveau: 'ecriture' }] });
  const ecrL = jeton('antor', { univers: [{ universId: lame.id, niveau: 'ecriture' }] });
  return { app, ap, brut, compte, lame, zeta, umira, uteo, eta, jeton, etat, fiche, ecrZ, ecrL, sys: `/api/v1/systemes/${zeta.id}`, uni: `/api/v1/univers/${lame.id}` };
}
type Monde = Awaited<ReturnType<typeof monde>>;

/** An écriture-level token's deposit under `base` (universe or system door). */
const deposer = async (m: Monde, h: H, base: string, nom: string, graine: number) => {
  const r = await m.brut(h, `${base}/sons/${nom.toLowerCase()}?nom=${nom}&commun=${COMMUN}&bibliotheque=${BIB}`, audio(2000, graine));
  assert.equal(r.statusCode, 200, r.body);
  return r.json().cle as string;
};

/** One write request per space: the same matrix is played on each. */
function ecritures(m: Monde, cle: string): { espace: string; req: (h: H) => ReturnType<Monde['ap']>; lecture: (h: H) => ReturnType<Monde['ap']> }[] {
  return [
    { espace: 'univers', req: (h) => m.brut(h, `${m.uni}/sons/nouveau?nom=Nouveau&commun=${TYPE}`, audio(1500, 9)), lecture: (h) => m.ap(h, 'GET', `${m.uni}/sons`) },
    { espace: 'système', req: (h) => m.brut(h, `${m.sys}/sons/nouveau?nom=Nouveau&commun=${TYPE}`, audio(1500, 9)), lecture: (h) => m.ap(h, 'GET', `${m.sys}/sons`) },
    { espace: 'globale', req: (h) => m.ap(h, 'PATCH', `/api/v1/sons/${cle}`, { commun: { description: 'Pirate', version: 1 } }), lecture: (h) => m.ap(h, 'GET', '/api/v1/sons') },
  ];
}

test('matrice : un jeton lecture reçoit 403 lecture_seule sur une écriture de chaque espace, et lit', async () => {
  const m = await monde();
  const cle = await deposer(m, m.ecrZ, m.sys, 'Orage', 3);
  const lec = m.jeton('antor', { univers: [{ universId: m.lame.id, niveau: 'lecture' }], systemes: [{ id: m.zeta.id, niveau: 'lecture' }] });
  for (const e of ecritures(m, cle)) {
    const avant = m.etat();
    const r = await e.req(lec);
    assert.equal(r.statusCode, 403, `${e.espace}: ${r.body}`);
    assert.equal(r.json().code, 'lecture_seule', e.espace);
    assert.equal(m.etat(), avant, `${e.espace}: rien d'écrit`);
    assert.equal((await e.lecture(lec)).statusCode, 200, `${e.espace}: la lecture reste ouverte`);
  }
});

test('matrice : un jeton sans la permission contenu n’ouvre aucune route de sons, lecture comme écriture', async () => {
  const m = await monde();
  const cle = await deposer(m, m.ecrZ, m.sys, 'Orage', 3);
  const sans = m.jeton('antor', { contenu: false, univers: [{ universId: m.lame.id, niveau: 'ecriture' }] });
  for (const e of ecritures(m, cle)) {
    const avant = m.etat();
    const w = await e.req(sans);
    assert.ok(w.statusCode >= 400 && w.statusCode < 500, `${e.espace} écriture: ${w.statusCode} ${w.body}`);
    const l = await e.lecture(sans);
    assert.ok(l.statusCode >= 400 && l.statusCode < 500, `${e.espace} lecture: ${l.statusCode}`);
    assert.ok(!l.body.includes('Orage'), `${e.espace}: rien ne fuit`);
    assert.equal(m.etat(), avant);
  }
});

test('matrice : un jeton dont le compte n’est plus MJ de la bibliothèque n’y écrit plus', async () => {
  const m = await monde();
  const cle = await deposer(m, m.ecrZ, m.sys, 'Orage', 3);
  const tout = m.jeton('antor', { univers: [{ universId: m.lame.id, niveau: 'ecriture' }], systemes: [{ id: m.zeta.id, niveau: 'ecriture' }] });
  // antor is no more GM of Zeta's space, nor of Lame
  m.app.db.prepare('DELETE FROM membres WHERE univers_id = (SELECT id FROM univers WHERE espace_systeme_id = ?) AND compte_id = ?').run(m.zeta.id, m.compte('antor'));
  m.app.db.prepare("UPDATE membres SET role = 'joueur' WHERE univers_id = ? AND compte_id = ?").run(m.lame.id, m.compte('antor'));
  for (const e of ecritures(m, cle)) {
    const avant = m.etat();
    const r = await e.req(tout);
    assert.ok(r.statusCode >= 400 && r.statusCode < 500, `${e.espace}: ${r.statusCode} ${r.body}`);
    assert.equal(m.etat(), avant, `${e.espace}: rien d'écrit`);
  }
});

test('matrice : une bibliothèque hors de portée du jeton est un 404, identique à une inconnue', async () => {
  const m = await monde();
  const cle = await deposer(m, m.ecrZ, m.sys, 'Orage', 3);
  const avant = m.etat();
  // universe: a token on Lame reaches UTeo's library? no
  const ecrL = m.ecrL;
  const hors = await m.brut(ecrL, `/api/v1/univers/${m.uteo.id}/sons/x?nom=X&commun=${TYPE}`, audio(1500, 9));
  const inconnu = await m.brut(ecrL, '/api/v1/univers/999999/sons/x?nom=X&commun=' + TYPE, audio(1500, 9));
  assert.equal(hors.statusCode, 404, hors.body);
  assert.equal(hors.body, inconnu.body);
  assert.equal((await m.ap(ecrL, 'GET', `/api/v1/univers/${m.uteo.id}/sons`)).statusCode, 404);
  // system: a token on Zeta does not reach Eta
  const surEta = await m.brut(m.ecrZ, `/api/v1/systemes/${m.eta.id}/sons/x?nom=X&commun=${TYPE}`, audio(1500, 9));
  assert.equal(surEta.statusCode, 404, surEta.body);
  assert.equal((await m.ap(m.ecrZ, 'GET', `/api/v1/systemes/${m.eta.id}/sons`)).statusCode, 404);
  // global: lea, a player only, holds no library
  const lea = m.jeton('lea', { univers: [{ universId: m.lame.id, niveau: 'ecriture' }] });
  for (const [meth, url] of [['GET', '/api/v1/sons'], ['GET', `/api/v1/sons/${cle}`]] as const) {
    assert.equal((await m.ap(lea, meth, url)).statusCode, 404, url);
  }
  assert.equal((await m.ap(lea, 'PATCH', `/api/v1/sons/${cle}`, { commun: { description: 'z', version: 1 } })).statusCode, 404);
  assert.equal(m.etat(), avant);
});

test('un jeton sans ligne dans jetons_systemes n’ouvre aucune route d’un système (404), même écriture sur l’univers rattaché', async () => {
  const m = await monde();
  const cle = await deposer(m, m.ecrZ, m.sys, 'Orage', 3);
  const sans = m.ecrL;
  const avant = m.etat();
  const routes: [string, string, unknown?, H?][] = [
    ['GET', 'sons'], ['GET', `sons/${cle}`], ['GET', `sons/${cle}/fichier`],
    ['PUT', 'sons/x?nom=X&commun=' + TYPE, audio(1500, 9), OCTETS],
    ['PATCH', `sons/${cle}`, { commun: { description: 'z', version: 1 } }],
    ['PUT', `sons/${cle}/fichier`, audio(1500, 8), OCTETS], ['POST', `sons/${cle}/importer`], ['DELETE', `sons/${cle}`],
  ];
  for (const [meth, chemin, payload, extra] of routes) {
    const r = await m.ap(sans, meth as never, `${m.sys}/${chemin}`, payload, extra);
    assert.equal(r.statusCode, 404, `${meth} ${chemin}: ${r.body}`);
  }
  assert.equal(m.etat(), avant);
});

test('un script dépose un son avec ses deux parties, le rejoue sans effet, remplace le fichier', async () => {
  const m = await monde();
  const q = `?nom=Pluie&commun=${COMMUN}&bibliotheque=${BIB}`;
  const a = await m.brut(m.ecrL, `${m.uni}/sons/pluie${q}`, audio(2000, 3));
  assert.equal(a.statusCode, 200, a.body);
  assert.equal(a.json().etat, 'creee');
  const cle = a.json().cle as string;
  const lu = (await m.ap(m.ecrL, 'GET', `${m.uni}/sons/${cle}`)).json();
  assert.equal(lu.nom, 'Pluie');
  assert.equal(lu.description, 'Pluie battante');
  assert.equal(lu.visibilite, 'joueurs');
  assert.equal(lu.notes, 'Note MJ');
  const avant = m.etat();
  const r = await m.brut(m.ecrL, `${m.uni}/sons/${cle}${q}`, audio(2000, 3));
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().etat, 'inchangee');
  assert.equal(m.etat(), avant, 'le rejeu n’écrit rien');
  const etag = (await m.ap(m.ecrL, 'GET', `${m.uni}/sons/${cle}`)).headers.etag as string;
  const rem = await m.brut(m.ecrL, `${m.uni}/sons/${cle}/fichier`, audio(2600, 7), { 'if-match': etag });
  assert.equal(rem.statusCode, 200, rem.body);
  const plage = await m.ap(m.ecrL, 'GET', `${m.uni}/sons/${cle}/fichier`, undefined, { range: 'bytes=0-9' });
  assert.equal(plage.statusCode, 206);
  assert.equal(plage.headers['content-range'], 'bytes 0-9/2600');
});

test('les mêmes octets sous une autre clé : 409 son_existant ; un If-Match périmé : 412 son_modifie ; type absent : type_invalide', async () => {
  const m = await monde();
  const cle = await deposer(m, m.ecrL, m.uni, 'Pluie', 3);
  const dup = await m.brut(m.ecrL, `${m.uni}/sons/autre?nom=Autre&commun=${TYPE}`, audio(2000, 3));
  assert.equal(dup.statusCode, 409, dup.body);
  assert.equal(dup.json().code, 'son_existant');
  const sansType = await m.brut(m.ecrL, `${m.uni}/sons/sanstype?nom=Nu`, audio(1700, 5));
  assert.equal(sansType.statusCode, 400, sansType.body);
  assert.equal(sansType.json().code, 'type_invalide');
  const etag = (await m.ap(m.ecrL, 'GET', `${m.uni}/sons/${cle}`)).headers.etag as string;
  assert.equal((await m.ap(m.ecrL, 'PATCH', `${m.uni}/sons/${cle}`, { commun: { description: 'A' } }, { 'if-match': etag })).statusCode, 200);
  const avant = m.etat();
  const perime = await m.ap(m.ecrL, 'PATCH', `${m.uni}/sons/${cle}`, { commun: { description: 'B' } }, { 'if-match': etag });
  assert.equal(perime.statusCode, 412, perime.body);
  assert.equal(perime.json().code, 'son_modifie');
  assert.equal(m.etat(), avant);
});

test('un script place un son dans la section d’une fiche, rejoue sans effet, et supprimer un son placé répond son_utilise', async () => {
  const m = await monde();
  const cle = await deposer(m, m.ecrL, m.uni, 'Pluie', 3);
  const { fid, sid } = m.fiche(m.lame.id, 'Scénario Pluie');
  const url = `${m.uni}/fiches/${fid}/sections/${sid}/sons`;
  const ok = await m.ap(m.ecrL, 'PUT', url, { sons: [{ cle }] });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal((ok.json().sons as Any[]).length, 1);
  assert.equal((m.app.db.prepare('SELECT COUNT(*) n FROM sections_sons WHERE section_id = ?').get(sid) as { n: number }).n, 1);
  assert.equal((await m.ap(m.ecrL, 'PUT', url, { sons: [{ cle }] })).json().etat, 'inchangee');
  const avant = m.etat();
  const del = await m.ap(m.ecrL, 'DELETE', `${m.uni}/sons/${cle}`);
  assert.equal(del.statusCode, 409, del.body);
  assert.equal(del.json().code, 'son_utilise');
  assert.equal(m.etat(), avant);
});

test('le son de la globale que l’univers ne tient pas est importé au passage ; une clé inconnue refuse toute la liste (introuvable)', async () => {
  const m = await monde();
  const cle = await deposer(m, m.ecrZ, m.sys, 'Orage', 3);
  const ecrTeo = m.jeton('teo', { univers: [{ universId: m.uteo.id, niveau: 'ecriture' }] });
  const base = `/api/v1/univers/${m.uteo.id}`;
  const avantListe = (await m.ap(ecrTeo, 'GET', `${base}/sons`)).json();
  assert.ok(!(avantListe.sons as Any[]).some((s) => s.cle === cle), 'UTeo ne tient pas le son');
  const f = m.fiche(m.uteo.id, 'Fiche Teo', 'teo');
  const url = `${base}/fiches/${f.fid}/sections/${f.sid}/sons`;
  // an unknown key: the whole list is refused, the known key is not imported either
  const avant = m.etat();
  const inconnu = await m.ap(ecrTeo, 'PUT', url, { sons: [{ cle }, { cle: 'zzzzzzzz' }] });
  // `introuvable` is the service's error kind (a 404); the body carries the message only
  assert.equal(inconnu.statusCode, 404, inconnu.body);
  assert.equal(m.etat(), avant, 'liste refusée en entier');
  // the known key alone: placed and imported
  const ok = await m.ap(ecrTeo, 'PUT', url, { sons: [{ cle }] });
  assert.equal(ok.statusCode, 200, ok.body);
  const apres = (await m.ap(ecrTeo, 'GET', `${base}/sons`)).json();
  assert.ok((apres.sons as Any[]).some((s) => s.cle === cle), 'le son est maintenant dans la bibliothèque de l’univers');
  assert.equal((m.app.db.prepare('SELECT COUNT(*) n FROM sections_sons WHERE section_id = ?').get(f.sid) as { n: number }).n, 1);
});

test('une partie bibliothèque envoyée pour un son du système par un MJ d’univers est refusée en entier, la partie commune avec', async () => {
  const m = await monde();
  const cle = await deposer(m, m.ecrZ, m.sys, 'Orage', 3);
  const etag = (await m.ap(m.ecrL, 'GET', `${m.uni}/sons/${cle}`)).headers.etag as string;
  const avant = m.etat();
  const r = await m.ap(m.ecrL, 'PATCH', `${m.uni}/sons/${cle}`, { commun: { description: 'Glissée' }, bibliotheque: { notes: 'Pirate' } }, { 'if-match': etag });
  assert.ok(r.statusCode >= 400 && r.statusCode < 500, `${r.statusCode} ${r.body}`);
  assert.equal(m.etat(), avant, 'ni la partie bibliothèque ni la partie commune n’est écrite');
  assert.equal((await m.ap(m.ecrZ, 'GET', `${m.sys}/sons/${cle}`)).json().description, 'Pluie battante');
});

test('GET /api/v1/sons/tags : tout jeton contenu lit les catégories et valeurs, un jeton sans contenu non', async () => {
  const m = await monde();
  const lec = m.jeton('lea', { univers: [{ universId: m.lame.id, niveau: 'lecture' }] });
  const r = await m.ap(lec, 'GET', '/api/v1/sons/tags');
  assert.equal(r.statusCode, 200, r.body);
  const sans = m.jeton('antor', { contenu: false, univers: [{ universId: m.lame.id, niveau: 'ecriture' }] });
  const n = await m.ap(sans, 'GET', '/api/v1/sons/tags');
  assert.ok(n.statusCode >= 400 && n.statusCode < 500, `${n.statusCode}`);
});

test('le comptage de l’import : ?lot= sur un dépôt de son compte un son', async () => {
  const m = await monde();
  const lot = await m.ap(m.ecrL, 'POST', `${m.uni}/lots`);
  assert.ok([200, 201].includes(lot.statusCode), lot.body);
  const id = lot.json().id ?? lot.json().lotId;
  const r = await m.brut(m.ecrL, `${m.uni}/sons/pluie?nom=Pluie&commun=${TYPE}&lot=${id}`, audio(2000, 3));
  assert.equal(r.statusCode, 200, r.body);
  const clos = await m.ap(m.ecrL, 'POST', `${m.uni}/lots/${id}/clore`);
  assert.equal(clos.statusCode, 200, clos.body);
  assert.equal(clos.json().compteurs.sons.creees, 1, clos.body);
});
