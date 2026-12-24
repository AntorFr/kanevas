// Review of kanevas-sons-api-systeme-globale, written from the exit criterion: the sound routes of a system and the global
// library on the token door (AD-sons-8, AD-155, AD-jetons-1), by `inject`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'import-sons-systeme-globale-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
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
const COMMUN = JSON.stringify({ type: 'fond', description: 'Pluie battante', licence: 'CC0' });
const BIB = JSON.stringify({ visibilite: 'joueurs', notes: 'Note MJ' });

// antor: GM of Lame (attached to Zeta) and of Zeta; mira: GM of UMira (attached to Zeta), not of Zeta; lea: player of Lame;
// teo: GM of a universe with no system. Eta: a second system antor is GM of.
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
  const lame = (await ap(antor, 'POST', '/api/univers', { nom: 'LameSG' })).json();
  const zeta = (await ap(antor, 'POST', `/api/univers/${lame.id}/systeme-nouveau`, { nom: 'ZetaSG' })).json();
  assert.equal((await ap(admin, 'POST', `/api/instance/systemes/${zeta.id}/membres`, { username: 'antor' })).statusCode, 201);
  const umira = (await ap(mira, 'POST', '/api/univers', { nom: 'UMiraSG' })).json();
  assert.equal((await ap(mira, 'PUT', `/api/univers/${umira.id}/systeme`, { systemeId: zeta.id })).statusCode, 204);
  const uteo = (await ap(teo, 'POST', '/api/univers', { nom: 'UTeoSG' })).json();
  const eta = (await ap(antor, 'POST', '/api/systemes', { nom: 'EtaSG' })).json();
  assert.equal((await ap(admin, 'POST', `/api/instance/systemes/${eta.id}/membres`, { username: 'antor' })).statusCode, 201);
  app.db.prepare("INSERT INTO membres (univers_id, compte_id, role) VALUES (?, ?, 'joueur')").run(lame.id, compte('lea'));
  const jeton = (qui: string, o: { contenu?: boolean; systemes?: { id: number; niveau: 'lecture' | 'ecriture' }[]; univers?: { universId: number; niveau: 'lecture' | 'ecriture' }[]; tous?: boolean }): H => {
    const contenu = o.contenu ?? true;
    const acces = o.tous ? { tous: true, niveauTous: 'ecriture' } : { tous: false, univers: o.univers ?? [{ universId: lame.id, niveau: 'lecture' }] };
    const v = creerJeton(app.db, compte(qui), { nom: 'T', dureeJours: 30, contenu, ...(contenu ? {} : { outils: ['swn/galaxie'] }), acces, ...(o.systemes ? { systemes: o.systemes } : {}) } as never, app.horloge()).valeur;
    return { authorization: `Bearer ${v}` };
  };
  const brut = (h: H, url: string, octets: Buffer, extra: H = {}) => ap(h, 'PUT', url, octets, { 'content-type': 'application/octet-stream', ...extra });
  const sons = () => JSON.stringify([app.db.prepare('SELECT * FROM sons ORDER BY id').all(), app.db.prepare('SELECT * FROM sons_bibliotheques ORDER BY son_id, univers_id').all()]);
  const sys = `/api/v1/systemes/${zeta.id}`;
  const ecrZ = jeton('antor', { systemes: [{ id: zeta.id, niveau: 'ecriture' }] });
  return { app, antor, mira, teo, ap, brut, compte, lame, zeta, umira, uteo, eta, jeton, sons, sys, ecrZ };
}
type Monde = Awaited<ReturnType<typeof monde>>;

/** A sound deposited in Zeta's library through its token (two parts), the key returned. */
async function deposerZeta(m: Monde, nom = 'Orage', graine = 3): Promise<string> {
  const r = await m.brut(m.ecrZ, `${m.sys}/sons/${nom.toLowerCase()}?nom=${nom}&commun=${encodeURIComponent(COMMUN)}&bibliotheque=${encodeURIComponent(BIB)}`, audio(2000, graine));
  assert.equal(r.statusCode, 200, r.body);
  return r.json().cle as string;
}

test('dépôt dans la bibliothèque d’un système avec ses deux parties, rejeu inchangee sans écriture', async () => {
  const m = await monde();
  const q = `?nom=Orage&commun=${encodeURIComponent(COMMUN)}&bibliotheque=${encodeURIComponent(BIB)}`;
  const a = await m.brut(m.ecrZ, `${m.sys}/sons/orage${q}`, audio(2000, 3));
  assert.equal(a.statusCode, 200, a.body);
  assert.equal(a.json().etat, 'creee');
  const lu = (await m.ap(m.ecrZ, 'GET', `${m.sys}/sons/${a.json().cle}`)).json();
  assert.equal(lu.nom, 'Orage');
  assert.equal(lu.description, 'Pluie battante');
  assert.equal(lu.visibilite, 'joueurs');
  assert.equal(lu.notes, 'Note MJ');
  const avant = m.sons();
  const r = await m.brut(m.ecrZ, `${m.sys}/sons/${a.json().cle}${q}`, audio(2000, 3));
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().etat, 'inchangee');
  assert.equal(m.sons(), avant);
  // the bytes sit in the system's library only
  const liste = (await m.ap(m.ecrZ, 'GET', `${m.sys}/sons`)).json();
  assert.deepEqual((liste.sons as Any[]).map((s) => s.nom), ['Orage']);
});

test('un jeton sans ligne de jetons_systemes reçoit le 404 d’un système inconnu sur chaque route, même `tous` sur les univers', async () => {
  const m = await monde();
  const cle = await deposerZeta(m);
  const sansLigne = m.jeton('antor', { tous: true });
  const sansLigneBis = m.jeton('antor', { univers: [{ universId: m.lame.id, niveau: 'ecriture' }] });
  const surEta = m.jeton('antor', { systemes: [{ id: m.eta.id, niveau: 'ecriture' }] });
  const routes: [string, string, unknown?, H?][] = [
    ['GET', 'sons'], ['GET', `sons/${cle}`], ['GET', `sons/${cle}/fichier`],
    ['PUT', `sons/x?nom=X&commun=${TYPE}`, audio(1500, 9), { 'content-type': 'application/octet-stream' }],
    ['PATCH', `sons/${cle}`, { commun: { description: 'z', version: 1 } }], ['PUT', `sons/${cle}/fichier`, audio(1500, 8), { 'content-type': 'application/octet-stream' }],
    ['DELETE', `sons/${cle}`],
  ];
  const avant = m.sons();
  for (const h of [sansLigne, sansLigneBis, surEta]) {
    for (const [meth, chemin, payload, extra] of routes) {
      const r = await m.ap(h, meth as never, `${m.sys}/${chemin}`, payload, extra);
      const inconnu = await m.ap(h, meth as never, `/api/v1/systemes/999999/${chemin}`, payload, extra);
      assert.equal(r.statusCode, 404, `${meth} ${chemin} : ${r.body}`);
      assert.equal(r.body, inconnu.body, `${meth} ${chemin}`);
      // a text key answers the same
      const texte = await m.ap(h, meth as never, `/api/v1/systemes/zeta/${chemin}`, payload, extra);
      assert.equal(texte.statusCode, 404, `${meth} ${chemin} (clé de texte)`);
    }
  }
  assert.equal(m.sons(), avant, 'rien écrit');
});

test('jeton en lecture sur le système : lit, 403 lecture_seule sur toute écriture, rien d’écrit', async () => {
  const m = await monde();
  const cle = await deposerZeta(m);
  const lec = m.jeton('antor', { systemes: [{ id: m.zeta.id, niveau: 'lecture' }] });
  assert.equal((await m.ap(lec, 'GET', `${m.sys}/sons`)).statusCode, 200);
  assert.equal((await m.ap(lec, 'GET', `${m.sys}/sons/${cle}`)).statusCode, 200);
  const plage = await m.ap(lec, 'GET', `${m.sys}/sons/${cle}/fichier`, undefined, { range: 'bytes=0-9' });
  assert.equal(plage.statusCode, 206);
  const avant = m.sons();
  for (const [meth, chemin, payload, extra] of [
    ['PUT', `sons/nv?nom=Nv&commun=${TYPE}`, audio(1500, 9), { 'content-type': 'application/octet-stream' }],
    ['PATCH', `sons/${cle}`, { commun: { description: 'z', version: 1 } }, {}],
    ['PUT', `sons/${cle}/fichier`, audio(1500, 8), { 'content-type': 'application/octet-stream' }],
    ['DELETE', `sons/${cle}`, undefined, {}],
  ] as [string, string, unknown, H][]) {
    const r = await m.ap(lec, meth as never, `${m.sys}/${chemin}`, payload, extra);
    assert.equal(r.statusCode, 403, `${meth} : ${r.body}`);
    assert.equal(r.json().code, 'lecture_seule');
  }
  assert.equal(m.sons(), avant);
});

test('jeton sans la permission contenu : aucune route de sons, ni du système ni de la globale', async () => {
  const m = await monde();
  const cle = await deposerZeta(m);
  const sans = m.jeton('antor', { contenu: false, univers: [{ universId: m.lame.id, niveau: 'ecriture' }] });
  for (const url of [`${m.sys}/sons`, `${m.sys}/sons/${cle}`, '/api/v1/sons', `/api/v1/sons/${cle}`, `/api/v1/sons/${cle}/fichier`]) {
    const r = await m.ap(sans, 'GET', url);
    assert.ok([401, 403, 404].includes(r.statusCode), `${url} : ${r.statusCode}`);
    assert.ok(!r.body.includes(cle) && !r.body.includes('Orage'), url);
  }
  assert.ok([401, 403, 404].includes((await m.ap(sans, 'PATCH', `/api/v1/sons/${cle}`, { commun: { description: 'z', version: 1 } })).statusCode));
});

test('le compte n’est plus MJ du système : le jeton d’écriture n’écrit plus (lecture seule ou 404), ne lit pas plus qu’un lecteur', async () => {
  const m = await monde();
  const cle = await deposerZeta(m);
  m.app.db.prepare('DELETE FROM membres WHERE univers_id = (SELECT id FROM univers WHERE espace_systeme_id = ?) AND compte_id = ?').run(m.zeta.id, m.compte('antor'));
  const avant = m.sons();
  const r = await m.ap(m.ecrZ, 'PATCH', `${m.sys}/sons/${cle}`, { commun: { description: 'z', version: 1 } });
  assert.ok([403, 404].includes(r.statusCode), `${r.statusCode} ${r.body}`);
  const d = await m.brut(m.ecrZ, `${m.sys}/sons/nv?nom=Nv&commun=${TYPE}`, audio(1500, 9));
  assert.ok([403, 404].includes(d.statusCode), `${d.statusCode} ${d.body}`);
  assert.equal(m.sons(), avant);
});

test('jeton de MJ d’univers : lit un son du système par la porte d’univers, n’écrit que la partie commune', async () => {
  const m = await monde();
  const cle = await deposerZeta(m);
  const u = m.jeton('antor', { univers: [{ universId: m.lame.id, niveau: 'ecriture' }] });
  const base = `/api/v1/univers/${m.lame.id}`;
  const lu = await m.ap(u, 'GET', `${base}/sons/${cle}`);
  assert.equal(lu.statusCode, 200, lu.body);
  assert.equal(lu.json().origine, 'systeme');
  const etag = lu.headers.etag as string;
  const ok = await m.ap(u, 'PATCH', `${base}/sons/${cle}`, { commun: { description: 'Revue' } }, { 'if-match': etag });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal((await m.ap(m.ecrZ, 'GET', `${m.sys}/sons/${cle}`)).json().description, 'Revue');
  const avant = m.sons();
  const ref = await m.ap(u, 'PATCH', `${base}/sons/${cle}`, { bibliotheque: { notes: 'pirate' } });
  assert.ok(ref.statusCode >= 400 && ref.statusCode < 500, `${ref.statusCode} ${ref.body}`);
  const remp = await m.brut(u, `${base}/sons/${cle}/fichier`, audio(1800, 8));
  assert.ok(remp.statusCode >= 400 && remp.statusCode < 500, `${remp.statusCode} ${remp.body}`);
  assert.equal(m.sons(), avant, 'ni la partie bibliothèque ni le fichier du système ne bougent par la porte d’univers');
});

test('une section de l’espace d’un système refuse un son d’une autre bibliothèque (section_systeme), accepte celui du système', async () => {
  const m = await monde();
  const cle = await deposerZeta(m);
  const espace = (m.app.db.prepare('SELECT id FROM univers WHERE espace_systeme_id = ?').get(m.zeta.id) as { id: number }).id;
  const f = creerFiche(m.app.db, m.compte('antor'), espace, { type: 'objet', titre: 'Fiche système', sections: [{ titre: 'Texte', joueursLisent: true }] });
  const sec = (m.app.db.prepare('SELECT id FROM sections WHERE fiche_id = ?').get(f.id) as { id: number }).id;
  // a sound of the universe's own library
  const uni = m.jeton('antor', { univers: [{ universId: m.lame.id, niveau: 'ecriture' }] });
  const d = await m.brut(uni, `/api/v1/univers/${m.lame.id}/sons/autre?nom=Autre&commun=${TYPE}`, audio(1700, 5));
  assert.equal(d.statusCode, 200, d.body);
  const url = `${m.sys}/fiches/${f.id}/sections/${sec}/sons`;
  const avant = JSON.stringify(m.app.db.prepare('SELECT * FROM sections_sons').all());
  const refus = await m.ap(m.ecrZ, 'PUT', url, { sons: [{ cle: d.json().cle }] });
  assert.equal(refus.statusCode, 400, refus.body);
  assert.equal(refus.json().code, 'section_systeme');
  assert.equal(JSON.stringify(m.app.db.prepare('SELECT * FROM sections_sons').all()), avant);
  const ok = await m.ap(m.ecrZ, 'PUT', url, { sons: [{ cle }] });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal((ok.json().sons as Any[]).length, 1);
  // the same list again: inchangee
  assert.equal((await m.ap(m.ecrZ, 'PUT', url, { sons: [{ cle }] })).json().etat, 'inchangee');
  // a read token cannot place
  const lec = m.jeton('antor', { systemes: [{ id: m.zeta.id, niveau: 'lecture' }] });
  assert.equal((await m.ap(lec, 'PUT', url, { sons: [] })).statusCode, 403);
});

test('globale : se lit, s’écoute par plage (206), la partie commune se modifie ; bibliotheque refusée invalide', async () => {
  const m = await monde();
  const cle = await deposerZeta(m);
  const g = m.jeton('antor', { systemes: [{ id: m.zeta.id, niveau: 'ecriture' }] });
  const liste = await m.ap(g, 'GET', '/api/v1/sons');
  assert.equal(liste.statusCode, 200, liste.body);
  assert.ok((liste.json().sons as Any[]).some((s) => s.cle === cle));
  const lu = await m.ap(g, 'GET', `/api/v1/sons/${cle}`);
  assert.equal(lu.statusCode, 200, lu.body);
  const etag = lu.headers.etag as string;
  assert.match(etag, /^"[0-9a-f]{32}"$/);
  const plage = await m.ap(g, 'GET', `/api/v1/sons/${cle}/fichier`, undefined, { range: 'bytes=0-9' });
  assert.equal(plage.statusCode, 206);
  assert.equal(plage.headers['content-range'], 'bytes 0-9/2000');
  assert.equal(plage.rawPayload.length, 10);
  const avant = m.sons();
  const biblio = await m.ap(g, 'PATCH', `/api/v1/sons/${cle}`, { commun: { description: 'x' }, bibliotheque: { notes: 'N' } }, { 'if-match': etag });
  assert.equal(biblio.statusCode, 400, biblio.body);
  assert.equal(biblio.json().code, 'invalide');
  assert.equal(m.sons(), avant);
  const ok = await m.ap(g, 'PATCH', `/api/v1/sons/${cle}`, { commun: { description: 'Globale' } }, { 'if-match': etag });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal((await m.ap(g, 'GET', `/api/v1/sons/${cle}`)).json().description, 'Globale');
  // stale If-Match: 412 and nothing written
  const apres = m.sons();
  const perime = await m.ap(g, 'PATCH', `/api/v1/sons/${cle}`, { commun: { description: 'Encore' } }, { 'if-match': etag });
  assert.equal(perime.statusCode, 412, perime.body);
  assert.equal(m.sons(), apres);
  // the file replaced through the global door
  const etag2 = (await m.ap(g, 'GET', `/api/v1/sons/${cle}`)).headers.etag as string;
  const rem = await m.brut(g, `/api/v1/sons/${cle}/fichier`, audio(2500, 7), { 'if-match': etag2 });
  assert.equal(rem.statusCode, 200, rem.body);
  assert.equal(rem.json().etat, 'mise_a_jour');
  assert.equal((await m.ap(g, 'GET', `/api/v1/sons/${cle}/fichier`, undefined, { range: 'bytes=0-1' })).headers['content-range'], 'bytes 0-1/2500');
});

test('globale : un MJ qui ne tient pas le son reçoit introuvable, en lecture comme en écriture', async () => {
  const m = await monde();
  const cle = await deposerZeta(m); // held by Zeta only; mira's universe also hears it, but mira is no GM of Zeta
  // a private sound of Eta (mira is GM of neither Eta nor Zeta)
  const ecrEta = m.jeton('antor', { systemes: [{ id: m.eta.id, niveau: 'ecriture' }] });
  const e = await m.brut(ecrEta, `/api/v1/systemes/${m.eta.id}/sons/secret-eta?nom=Secret&commun=${TYPE}&bibliotheque=${encodeURIComponent(JSON.stringify({ visibilite: 'mj' }))}`, audio(1600, 4));
  assert.equal(e.statusCode, 200, e.body);
  const cleEta = e.json().cle as string;
  // a token that reaches only Zeta never writes a sound held by Eta alone
  const surZeta = m.jeton('antor', { systemes: [{ id: m.zeta.id, niveau: 'ecriture' }] });
  // a non-private sound of Eta is the global library's: seen, never written by a token that reaches Zeta only
  assert.equal((await m.ap(surZeta, 'GET', `/api/v1/sons/${cleEta}`)).statusCode, 200);
  const etagEta = (await m.ap(ecrEta, 'GET', `/api/v1/sons/${cleEta}`)).headers.etag as string;
  const rendu = await m.ap(ecrEta, 'PATCH', `/api/v1/sons/${cleEta}`, { commun: { prive: true } }, { 'if-match': etagEta });
  assert.equal(rendu.statusCode, 200, rendu.body);
  const avant = m.sons();
  const r = await m.ap(surZeta, 'PATCH', `/api/v1/sons/${cleEta}`, { commun: { description: 'z', version: 1 } });
  const inconnu = await m.ap(surZeta, 'PATCH', '/api/v1/sons/zzzzzzzz', { commun: { description: 'z', version: 1 } });
  assert.equal(r.statusCode, 404, r.body);
  assert.equal(inconnu.statusCode, 404, inconnu.body);
  assert.equal(inconnu.json().code ?? r.json().code, r.json().code);
  const lectE = await m.ap(surZeta, 'GET', `/api/v1/sons/${cleEta}`);
  const lectI = await m.ap(surZeta, 'GET', '/api/v1/sons/zzzzzzzz');
  assert.equal(lectE.statusCode, 404, lectE.body);
  assert.equal(lectI.statusCode, 404);
  assert.equal((await m.ap(surZeta, 'GET', `/api/v1/sons/${cleEta}/fichier`)).statusCode, 404);
  assert.ok(!(await m.ap(surZeta, 'GET', '/api/v1/sons')).body.includes(cleEta), 'le son privé d’Eta n’est pas listé');
  // mira: GM of a universe attached to Zeta, no GM of Zeta; she writes nothing of the global library
  const mira = m.jeton('mira', { univers: [{ universId: m.umira.id, niveau: 'ecriture' }] });
  const w = await m.ap(mira, 'PATCH', `/api/v1/sons/${cle}`, { commun: { description: 'z', version: 1 } });
  assert.ok([403, 404].includes(w.statusCode), `${w.statusCode} ${w.body}`);
  assert.equal((await m.ap(mira, 'PUT', `/api/v1/sons/${cle}/fichier`, audio(1500, 8), { 'content-type': 'application/octet-stream' })).statusCode >= 400, true);
  assert.equal(m.sons(), avant);
});

test('globale : jeton en lecture 403 lecture_seule sur écriture ; jeton sans bibliothèque atteinte ou sans compte MJ : 404 de chemin non enregistré', async () => {
  const m = await monde();
  const cle = await deposerZeta(m);
  const lec = m.jeton('antor', { systemes: [{ id: m.zeta.id, niveau: 'lecture' }] });
  assert.equal((await m.ap(lec, 'GET', `/api/v1/sons/${cle}`)).statusCode, 200);
  const avant0 = m.sons();
  const p = await m.ap(lec, 'PATCH', `/api/v1/sons/${cle}`, { commun: { description: 'z', version: 1 } });
  assert.equal(p.statusCode, 403, p.body);
  assert.equal(p.json().code, 'lecture_seule');
  const f = await m.brut(lec, `/api/v1/sons/${cle}/fichier`, audio(1500, 8));
  assert.equal(f.statusCode, 403, f.body);
  assert.equal(f.json().code, 'lecture_seule');
  assert.equal(m.sons(), avant0);
  // a token with no library reached at all
  const rien = m.jeton('lea', { univers: [{ universId: m.lame.id, niveau: 'ecriture' }] });
  for (const url of ['/api/v1/sons', `/api/v1/sons/${cle}`, `/api/v1/sons/${cle}/fichier`]) {
    const r = await m.ap(rien, 'GET', url);
    const nonEnreg = await m.ap(rien, 'GET', '/api/v1/chemin-absent-xyz');
    assert.equal(r.statusCode, 404, url);
    assert.equal(r.body, nonEnreg.body, url);
  }
  // a token of a GM of no library at all (teo's only universe has no system but he is GM: his own library is reached,
  // yet the system's sound is not his)
  const teo = m.jeton('teo', { univers: [{ universId: m.uteo.id, niveau: 'ecriture' }] });
  // a public sound is the global library's: any GM reads it, none writes it without holding it
  assert.equal((await m.ap(teo, 'GET', `/api/v1/sons/${cle}`)).statusCode, 200);
  assert.equal((await m.ap(teo, 'PATCH', `/api/v1/sons/${cle}`, { commun: { description: 'z', version: 1 } })).statusCode, 404);
  // made private by a GM of the holder, it is no more seen by another GM
  const g = m.jeton('antor', { systemes: [{ id: m.zeta.id, niveau: 'ecriture' }] });
  const etag = (await m.ap(g, 'GET', `/api/v1/sons/${cle}`)).headers.etag as string;
  const pr = await m.ap(g, 'PATCH', `/api/v1/sons/${cle}`, { commun: { prive: true } }, { 'if-match': etag });
  assert.equal(pr.statusCode, 200, pr.body);
  const avant = m.sons();
  assert.equal((await m.ap(teo, 'GET', `/api/v1/sons/${cle}`)).statusCode, 404);
  assert.equal((await m.ap(teo, 'GET', `/api/v1/sons/${cle}/fichier`)).statusCode, 404);
  assert.ok(!(await m.ap(teo, 'GET', '/api/v1/sons')).body.includes(cle));
  assert.equal((await m.ap(teo, 'PATCH', `/api/v1/sons/${cle}`, { commun: { description: 'z', version: 1 } })).statusCode, 404);
  assert.equal(m.sons(), avant);
});

test('globale : un jeton de lecture sur une bibliothèque et d’écriture sur une autre n’écrit que le son que la seconde tient', async () => {
  const m = await monde();
  const cleZ = await deposerZeta(m);
  const ecrEta = m.jeton('antor', { systemes: [{ id: m.eta.id, niveau: 'ecriture' }] });
  const e = await m.brut(ecrEta, `/api/v1/systemes/${m.eta.id}/sons/eta-un?nom=E&commun=${TYPE}`, audio(1600, 4));
  const cleEta = e.json().cle as string;
  const mixte = m.jeton('antor', { systemes: [{ id: m.zeta.id, niveau: 'lecture' }, { id: m.eta.id, niveau: 'ecriture' }] });
  const refus = await m.ap(mixte, 'PATCH', `/api/v1/sons/${cleZ}`, { commun: { description: 'z', version: 1 } });
  assert.equal(refus.statusCode, 403, refus.body);
  assert.equal(refus.json().code, 'lecture_seule');
  const lectureEta = await m.ap(mixte, 'GET', `/api/v1/sons/${cleEta}`);
  assert.equal(lectureEta.statusCode, 200, lectureEta.body);
  const etag = lectureEta.headers.etag as string;
  const ok = await m.ap(mixte, 'PATCH', `/api/v1/sons/${cleEta}`, { commun: { description: 'ok' } }, { 'if-match': etag });
  assert.equal(ok.statusCode, 200, ok.body);
});
