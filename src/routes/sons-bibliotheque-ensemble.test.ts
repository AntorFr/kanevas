// Ensemble tests of kanevas-sons-bibliotheque, written from the card (« Livre », exit criterion) and docs/parcours.md
// (B-121 to B-124, B-130, B-131, B-135) without reading the code's diff: the sound library through its doors, real routes, base and rights.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-ensemble-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');

type H = Record<string, string>;
const MO = 1024 * 1024;
const entete = (nom: string) => {
  const b: Record<string, Buffer> = {
    mp3: Buffer.from('ID3'),
    ogg: Buffer.from('OggS'),
    flac: Buffer.from('fLaC'),
    wav: Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE')]),
    m4a: Buffer.concat([Buffer.alloc(4), Buffer.from('ftypM4A ')]),
  };
  return b[nom]!;
};
const audio = (n: number, graine = 1, format = 'ogg') => {
  const b = Buffer.alloc(n, graine);
  entete(format).copy(b);
  return b;
};
const compterDisque = () => readdirSync(RACINE, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;
// Le dossier est partagé par les tests du fichier : on compte depuis le montage de chacun.
let zero = 0;
const fichiersSurDisque = () => compterDisque() - zero;

function multipart(nom: string, contenu: Buffer, champs: Record<string, string> = {}) {
  const B = 'XB';
  const parts: Buffer[] = Object.entries(champs).map(([k, v]) => Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  parts.push(Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="fichier"; filename="${nom}"\r\n\r\n`), contenu, Buffer.from(`\r\n--${B}--\r\n`));
  return { payload: Buffer.concat(parts), type: `multipart/form-data; boundary=${B}` };
}

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  zero = compterDisque();
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor');
  const lea = await co('lea');
  const admin = await co('admin');
  const u = app.db.prepare("SELECT id FROM univers WHERE nom = 'Lame d''Ébène'").get() as { id: number };
  const k = app.db.prepare("SELECT id FROM univers WHERE nom = 'Essai Kanka'").get() as { id: number };
  const base = `/api/univers/${u.id}/sons`;
  const brut = (h: H, method: 'POST' | 'PUT', url: string, corps: Buffer) => app.inject({ method, url, headers: { ...h, 'content-type': 'application/octet-stream' }, payload: corps });
  const limite = (mo: unknown) => app.inject({ method: 'PUT', url: '/api/instance/reglages', headers: admin, payload: { fichiersMaxMo: mo } as object });
  return { app, antor, lea, admin, u, k, base, brut, limite };
}

test('B-124 : les cinq formats sont reconnus par leurs octets, le nom et le type annoncé ne comptent pas', async () => {
  const m = await monter();
  for (const f of ['mp3', 'ogg', 'flac', 'wav', 'm4a']) {
    const r = await m.brut(m.antor, 'POST', `${m.base}?nom=Son-${f}&type=musique`, audio(300, f.length + 10, f));
    assert.equal(r.statusCode, 200, `${f} : ${r.body}`);
  }
  const l = await m.app.inject({ method: 'GET', url: m.base, headers: m.antor });
  assert.equal(l.json().sons.length, 5);
  // un PNG rebaptisé « .mp3 » n'est pas de l'audio
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 1)]);
  const faux = await m.brut(m.antor, 'POST', `${m.base}?nom=faux.mp3&type=musique`, png);
  assert.equal(faux.json().code, 'format_inconnu', faux.body);
  const avant = fichiersSurDisque();
  const vide = await m.brut(m.antor, 'POST', `${m.base}?nom=Vide&type=musique`, Buffer.alloc(0));
  assert.ok(vide.statusCode >= 400 && vide.statusCode < 500, `vide : ${vide.statusCode} ${vide.body}`);
  assert.equal(fichiersSurDisque(), avant);
  assert.equal((await m.app.inject({ method: 'GET', url: m.base, headers: m.antor })).json().sons.length, 5);
});

test('B-122 : deux dépôts de fichiers différents reçoivent deux clés différentes tirées par le serveur', async () => {
  const m = await monter();
  const a = await m.brut(m.antor, 'POST', `${m.base}?nom=Pluie&type=fond`, audio(400, 1));
  const b = await m.brut(m.antor, 'POST', `${m.base}?nom=Pluie&type=fond`, audio(400, 2));
  assert.equal(a.statusCode, 200, a.body);
  assert.equal(b.statusCode, 200, b.body);
  assert.notEqual(a.json().cle, b.json().cle);
  assert.equal(fichiersSurDisque(), 2);
});

test('B-123 : les mêmes octets déposés dans deux univers du même MJ ne font qu’un fichier sur le disque', async () => {
  const m = await monter();
  const a = await m.brut(m.antor, 'POST', `${m.base}?nom=Vent&type=fond`, audio(900, 5));
  assert.equal(a.statusCode, 200, a.body);
  const apres = fichiersSurDisque();
  assert.equal(apres, 1);
  await m.brut(m.antor, 'POST', `/api/univers/${m.k.id}/sons?nom=Vent%20bis&type=fond`, audio(900, 5));
  assert.equal(fichiersSurDisque(), 1);
});

test('B-123 : son_existant n’écrit rien — aucune ligne de son de plus, aucun fichier de plus', async () => {
  const m = await monter();
  await m.brut(m.antor, 'POST', `${m.base}?nom=Feu&type=fond`, audio(700, 3));
  const avant = (await m.app.inject({ method: 'GET', url: m.base, headers: m.antor })).json().sons.length;
  const d = await m.brut(m.antor, 'POST', `${m.base}?nom=Feu%20de%20camp&type=fond`, audio(700, 3));
  assert.equal(d.statusCode, 409, d.body);
  assert.equal(d.json().code, 'son_existant');
  assert.ok(d.json().cle);
  assert.equal((await m.app.inject({ method: 'GET', url: m.base, headers: m.antor })).json().sons.length, avant);
  assert.equal(fichiersSurDisque(), 1);
});

test('B-135 : un fichier d’exactement la limite passe, un octet de plus répond 413 fichier_trop_lourd, rien n’est écrit', async () => {
  const m = await monter();
  assert.equal((await m.limite(1)).statusCode, 200);
  const juste = await m.brut(m.antor, 'POST', `${m.base}?nom=Juste&type=musique`, audio(MO, 1));
  assert.equal(juste.statusCode, 200, juste.body);
  const avant = fichiersSurDisque();
  const trop = await m.brut(m.antor, 'POST', `${m.base}?nom=Trop&type=musique`, audio(MO + 1, 2));
  assert.equal(trop.statusCode, 413);
  assert.equal(trop.json().code, 'fichier_trop_lourd');
  assert.equal(fichiersSurDisque(), avant);
});

test('B-135 : changer la limite en « Limites » change celle des sons, de la médiathèque et des fonds de carte', async () => {
  const m = await monter();
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const png2 = Buffer.concat([PNG, Buffer.alloc(2 * MO, 7)]);
  const mediatheque = () => {
    const x = multipart('a.png', png2);
    return m.app.inject({ method: 'POST', url: `/api/univers/${m.u.id}/fichiers`, headers: { ...m.antor, 'content-type': x.type }, payload: x.payload });
  };
  const fond = () => {
    const x = multipart('f.png', png2, { titre: 'T', forme: 'illustree' });
    return m.app.inject({ method: 'POST', url: `/api/univers/${m.u.id}/cartes`, headers: { ...m.antor, 'content-type': x.type }, payload: x.payload });
  };
  const son = (nom: string, g: number) => m.brut(m.antor, 'POST', `${m.base}?nom=${nom}&type=fond`, audio(2 * MO, g));

  assert.equal((await m.limite(1)).statusCode, 200);
  assert.equal((await son('A', 1)).json().code, 'fichier_trop_lourd');
  assert.equal((await mediatheque()).json().code, 'fichier_trop_lourd');
  assert.equal((await fond()).json().code, 'fond_trop_lourd');

  assert.equal((await m.limite(3)).statusCode, 200);
  assert.equal((await son('B', 2)).statusCode, 200);
  assert.equal((await mediatheque()).statusCode, 201);
  assert.equal((await fond()).statusCode, 201);
  const reg = await m.app.inject({ method: 'GET', url: '/api/instance/reglages', headers: m.admin });
  assert.equal(reg.json().fichiersMaxMo, 3);
});

test('B-135 : un MJ non administrateur ne règle pas la limite', async () => {
  const m = await monter();
  const r = await m.app.inject({ method: 'PUT', url: '/api/instance/reglages', headers: m.antor, payload: { fichiersMaxMo: 1 } as object });
  assert.ok(r.statusCode === 403 || r.statusCode === 404, String(r.statusCode));
  const lim = await m.brut(m.antor, 'POST', `${m.base}?nom=Gros&type=fond`, audio(2 * MO, 9));
  assert.equal(lim.statusCode, 200, lim.body);
});

test('B-130 : Range sur un son « MJ seul » donne au joueur le 404 d’une clé inconnue, octet pour octet ; ouvert, il reçoit 206 de 1024 octets', async () => {
  const m = await monter();
  await m.brut(m.antor, 'PUT', `${m.base}/cache?nom=Cache&type=fond`, audio(5000, 4));
  await m.brut(m.antor, 'PUT', `${m.base}/ouvert?nom=Ouvert&type=fond&visibilite=joueurs`, audio(5000, 5));
  const range = { range: 'bytes=0-1023' };
  const cache = await m.app.inject({ method: 'GET', url: `${m.base}/cache/fichier`, headers: { ...m.lea, ...range } });
  const inconnu = await m.app.inject({ method: 'GET', url: `${m.base}/jamais-vu/fichier`, headers: { ...m.lea, ...range } });
  assert.equal(cache.statusCode, 404);
  assert.equal(cache.statusCode, inconnu.statusCode);
  assert.equal(cache.body, inconnu.body);
  assert.equal(cache.headers['content-type'], inconnu.headers['content-type']);
  assert.equal(cache.headers['content-length'], inconnu.headers['content-length']);
  const ok = await m.app.inject({ method: 'GET', url: `${m.base}/ouvert/fichier`, headers: { ...m.lea, ...range } });
  assert.equal(ok.statusCode, 206);
  assert.equal(ok.rawPayload.length, 1024);
});

test('B-130 : la liste du joueur ne trahit pas l’existence d’un son « MJ seul » (ni nom, ni clé, ni compte) ; le MJ qui l’ouvre le rend visible, qui le referme le cache', async () => {
  const m = await monter();
  await m.brut(m.antor, 'PUT', `${m.base}/archive-secrete?nom=Archive%20secrete&type=musique`, audio(400, 6));
  const l = await m.app.inject({ method: 'GET', url: m.base, headers: m.lea });
  assert.equal(l.statusCode, 200);
  assert.ok(!l.body.includes('archive-secrete'));
  assert.ok(!l.body.includes('Archive'));
  assert.deepEqual(l.json().sons, []);
  const det = await m.app.inject({ method: 'GET', url: `${m.base}/archive-secrete`, headers: m.antor });
  const ouvre = await m.app.inject({ method: 'PATCH', url: `${m.base}/archive-secrete`, headers: m.antor, payload: { bibliotheque: { visibilite: 'joueurs' } } as object });
  assert.equal(ouvre.statusCode, 200, ouvre.body);
  assert.equal(det.statusCode, 200);
  assert.deepEqual(((await m.app.inject({ method: 'GET', url: m.base, headers: m.lea })).json().sons as { cle: string }[]).map((s) => s.cle), ['archive-secrete']);
  await m.app.inject({ method: 'PATCH', url: `${m.base}/archive-secrete`, headers: m.antor, payload: { bibliotheque: { visibilite: 'mj' } } as object });
  assert.deepEqual((await m.app.inject({ method: 'GET', url: m.base, headers: m.lea })).json().sons, []);
  assert.equal((await m.app.inject({ method: 'GET', url: `${m.base}/archive-secrete/fichier`, headers: m.lea })).statusCode, 404);
});

test('B-121 : la bibliothèque d’un univers n’est pas celle d’un autre — un son déposé dans Lame d’Ébène n’est pas listé dans Essai Kanka', async () => {
  const m = await monter();
  await m.brut(m.antor, 'PUT', `${m.base}/mien?nom=Mien&type=fond`, audio(300, 2));
  const l = await m.app.inject({ method: 'GET', url: `/api/univers/${m.k.id}/sons`, headers: m.antor });
  assert.equal(l.statusCode, 200);
  assert.deepEqual(l.json().sons, []);
  assert.equal((await m.app.inject({ method: 'GET', url: `/api/univers/${m.k.id}/sons/mien`, headers: m.antor })).statusCode, 404);
});

test('B-121 : un compte sans rôle dans l’univers (l’administrateur) reçoit la réponse d’un univers inconnu pour la liste et pour un fichier', async () => {
  const m = await monter();
  await m.brut(m.antor, 'PUT', `${m.base}/mien?nom=Mien&type=fond`, audio(300, 2));
  const lis = await m.app.inject({ method: 'GET', url: m.base, headers: m.admin });
  const inc = await m.app.inject({ method: 'GET', url: '/api/univers/999999/sons', headers: m.admin });
  assert.ok(lis.statusCode >= 400 && lis.statusCode < 500);
  assert.equal(lis.statusCode, inc.statusCode);
  const f = await m.app.inject({ method: 'GET', url: `${m.base}/mien/fichier`, headers: m.admin });
  assert.ok(f.statusCode >= 400 && f.statusCode < 500);
  assert.ok(!f.body.includes('Mien'));
});

test('B-131 : retirer un son de la bibliothèque le fait disparaître de la liste et du fichier ; ses octets restent dans l’instance', async () => {
  const m = await monter();
  const d = await m.brut(m.antor, 'POST', `${m.base}?nom=Retrait&type=bruitage`, audio(500, 8));
  const cle = d.json().cle as string;
  assert.equal(fichiersSurDisque(), 1);
  assert.equal((await m.app.inject({ method: 'DELETE', url: `${m.base}/${cle}`, headers: m.antor })).statusCode, 204);
  assert.deepEqual((await m.app.inject({ method: 'GET', url: m.base, headers: m.antor })).json().sons, []);
  assert.equal((await m.app.inject({ method: 'GET', url: `${m.base}/${cle}/fichier`, headers: m.antor })).statusCode, 404);
  assert.equal(fichiersSurDisque(), 1);
});

test('B-130 : un joueur ne dépose, ne modifie, ne retire ni n’importe rien, et la liste du MJ reste intacte', async () => {
  const m = await monter();
  await m.brut(m.antor, 'PUT', `${m.base}/ouvert?nom=Ouvert&type=fond&visibilite=joueurs`, audio(400, 3));
  const avant = fichiersSurDisque();
  const dep = await m.brut(m.lea, 'POST', `${m.base}?nom=Intrus&type=fond`, audio(400, 4));
  assert.ok(dep.statusCode >= 400 && dep.statusCode < 500);
  const mod = await m.app.inject({ method: 'PATCH', url: `${m.base}/ouvert`, headers: m.lea, payload: { commun: { version: 1, nom: 'Piraté' } } as object });
  assert.ok(mod.statusCode >= 400 && mod.statusCode < 500);
  const ret = await m.app.inject({ method: 'DELETE', url: `${m.base}/ouvert`, headers: m.lea });
  assert.ok(ret.statusCode >= 400 && ret.statusCode < 500);
  assert.equal(fichiersSurDisque(), avant);
  const l = (await m.app.inject({ method: 'GET', url: m.base, headers: m.antor })).json().sons as { cle: string; nom: string }[];
  assert.deepEqual(l.map((s) => [s.cle, s.nom]), [['ouvert', 'Ouvert']]);
});

test('B-124 : le type est l’un des trois ; un type inconnu est refusé et ne dépose rien', async () => {
  const m = await monter();
  const mauvais = await m.brut(m.antor, 'POST', `${m.base}?nom=X&type=ambiance`, audio(300, 1));
  assert.equal(mauvais.json().code, 'type_invalide', mauvais.body);
  assert.equal(fichiersSurDisque(), 0);
  for (const t of ['musique', 'fond', 'bruitage']) {
    const r = await m.brut(m.antor, 'POST', `${m.base}?nom=T-${t}&type=${t}`, audio(300, t.length));
    assert.equal(r.statusCode, 200, r.body);
    assert.equal(r.json().type ?? t, t);
  }
});
