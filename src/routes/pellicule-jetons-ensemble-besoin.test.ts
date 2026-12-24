// Door-level tests of kanevas-pellicule for the readers that run no screen code (B-pellicule-1, docs/systemes/mediatheque/pellicule.md:
// « no viewer: they read text, the block as its `+++` lines »; AD-114 for GM blocks), written from the need, not from the code.
// Real server in stub mode, real routes and database; the token door (`/api/v1`) is the one an assistant, the MCP door or a script reads by.
// Expectations are literals.
//
// TEST PLAN
//   nominal    : the GM's token reads a section holding a strip: the notation lines come back as text, no HTML viewer
//   exclusions : a player's token reads the same section: the GM block inside the strip (its image, its words) never reaches it, the fences stay
//   round trip : a write by token of a strip is read back with its fences, in the same order of images
//   export     : the export carries the notation as text
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const DOSSIER = mkdtempSync(join(tmpdir(), 'pellicule-jetons-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.DB_PATH = join(DOSSIER, 'k.db');
const { buildApp } = await import('../app.js');
const { semerBouchon } = await import('../bouchon/depart.js');
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

let app: Any;
let base = '';
let univers = 0;
const cookies: Record<string, string> = {};
const jetons: Record<string, string> = {};
let n = 0;

async function session(compte: string): Promise<string> {
  const r = await fetch(`${base}/connexion-bouchon`, {
    method: 'POST', redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `compte=${compte}`,
  });
  return (r.headers.getSetCookie?.() ?? []).map((x) => x.split(';')[0]).join('; ');
}
async function ecran(compte: string, m: string, p: string, corps?: unknown): Promise<{ status: number; json: Any }> {
  const r = await fetch(base + p, {
    method: m,
    headers: { cookie: cookies[compte], ...(corps === undefined ? {} : { 'content-type': 'application/json' }) },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
  const t = await r.text();
  let json: Any = null;
  try { json = JSON.parse(t); } catch { json = t; }
  return { status: r.status, json };
}
async function jeton(compte: string, niveau: 'lecture' | 'ecriture'): Promise<string> {
  const r = await ecran(compte, 'POST', '/api/compte/jetons', { nom: `T ${compte} ${niveau}`, dureeJours: 30, acces: { tous: true, niveauTous: niveau } });
  assert.equal(r.status, 201);
  return r.json.valeur;
}
async function api(t: string, p: string, init: RequestInit = {}): Promise<{ status: number; json: Any; texte: string }> {
  const r = await fetch(base + `/api/v1/univers/${univers}${p}`, { ...init, headers: { authorization: `Bearer ${t}`, ...(init.headers as Record<string, string> | undefined) } });
  const texte = await r.text();
  let json: Any = null;
  try { json = JSON.parse(texte); } catch { /* not json */ }
  return { status: r.status, json, texte };
}
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
async function image(nom: string): Promise<number> {
  const B = 'XB';
  const payload = Buffer.concat([
    Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="fichier"; filename="${nom}.png"\r\nContent-Type: image/png\r\n\r\n`),
    PNG, Buffer.from(nom), Buffer.from(`\r\n--${B}--\r\n`),
  ]);
  const r = await fetch(`${base}/api/univers/${univers}/fichiers`, { method: 'POST', headers: { cookie: cookies.antor, 'content-type': `multipart/form-data; boundary=${B}` }, body: payload });
  assert.ok(r.status < 300);
  const id = (JSON.parse(await r.text())).id as number;
  const p = await ecran('antor', 'PATCH', `/api/univers/${univers}/fichiers/${id}`, { visibilite: 'joueurs' });
  assert.ok(p.status < 300);
  return id;
}
async function fiche(contenu: string): Promise<{ id: number; sid: number; cle: string }> {
  const f = await ecran('antor', 'POST', `/api/univers/${univers}/fiches`, { type: 'lieu', titre: `Pellicule jetons ${++n}` });
  assert.equal(f.status, 201);
  const s = await ecran('antor', 'POST', `/api/univers/${univers}/fiches/${f.json.id}/sections`, { titre: 'Corps', contenu: '' });
  assert.equal(s.status, 201);
  const w = await ecran('antor', 'PUT', `/api/univers/${univers}/fiches/${f.json.id}/sections/${s.json.id}/contenu`, { contenu, version: s.json.version });
  assert.equal(w.status, 200);
  const a = await ecran('antor', 'PATCH', `/api/univers/${univers}/fiches/${f.json.id}/sections/${s.json.id}`, { joueursLisent: true });
  assert.equal(a.status, 200);
  return { id: f.json.id, sid: s.json.id, cle: f.json.cle };
}
const contenus = (rep: Any): string => (rep.json.sections as Any[]).map((s) => s.contenu as string).join('\n');

before(async () => {
  app = await buildApp();
  semerBouchon(app.db);
  await app.listen({ port: 0, host: '127.0.0.1' });
  base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  for (const c of ['antor', 'lea']) cookies[c] = await session(c);
  const us = (await ecran('antor', 'GET', '/api/univers')).json;
  univers = [...(us.univers ?? us)].find((u: Any) => u.nom === "Lame d'Ébène").id;
  jetons.antorLec = await jeton('antor', 'lecture');
  jetons.antorEcr = await jeton('antor', 'ecriture');
  jetons.leaLec = await jeton('lea', 'lecture');
});
after(async () => { await app.close(); });

test('jeton du MJ : la pellicule se lit comme ses lignes « +++pellicule » … « +++ », sans visionneuse HTML', async () => {
  const [a, b] = [await image('jt-a'), await image('jt-b')];
  const f = await fiche(`Avant\n+++pellicule\n![Un](fichier:${a})\n![Deux](fichier:${b})\n+++\nAprès`);
  const r = await api(jetons.antorLec, `/fiches/id/${f.id}`);
  assert.equal(r.status, 200);
  const c = contenus(r);
  assert.ok(c.includes('+++pellicule'), c);
  assert.ok(c.includes('![Un]'), c);
  assert.ok(c.indexOf('![Un]') < c.indexOf('![Deux]'), c);
  assert.ok(/\n\+\+\+\n/.test(c), c);
  assert.ok(!c.includes('class="pellicule"'), c);
});

test('exclusion : le jeton d’un joueur ne reçoit ni l’image ni les mots d’un bloc :::mj de la pellicule, et garde les bornes', async () => {
  const [a, b, c3] = [await image('jt-c'), await image('jt-d'), await image('jt-e')];
  const f = await fiche(`+++pellicule\n![Visible un](fichier:${a})\n:::mj\n![Secrète MJ](fichier:${b})\nMot-secret-du-bloc\n:::\n![Visible trois](fichier:${c3})\n+++`);
  const lea = contenus(await api(jetons.leaLec, `/fiches/id/${f.id}`));
  assert.ok(lea.includes('![Visible un]'), lea);
  assert.ok(lea.includes('![Visible trois]'), lea);
  assert.ok(lea.includes('+++pellicule'), lea);
  assert.ok(!lea.includes('Secrète MJ'), lea);
  assert.ok(!lea.includes('Mot-secret-du-bloc'), lea);
  assert.ok(!lea.includes(':::mj'), lea);
  const mj = contenus(await api(jetons.antorLec, `/fiches/id/${f.id}`));
  assert.ok(mj.includes('![Secrète MJ]'), mj);
});

test('aller-retour par jeton d’écriture : la pellicule écrite se relit avec ses bornes et l’ordre de ses images', async () => {
  const [a, b, c3] = [await image('jt-f'), await image('jt-g'), await image('jt-h')];
  const f = await fiche('Départ');
  const lu = await api(jetons.antorLec, `/fiches/id/${f.id}`);
  const cle = lu.json.sections[0].cle as string;
  const texte = `+++pellicule\n![Trois](fichier:${c3})\n![Un](fichier:${a})\n![Deux](fichier:${b})\n+++`;
  const w = await api(jetons.antorEcr, `/fiches/${f.cle}/sections/${cle}`, {
    method: 'PUT', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ titre: 'Corps', contenu: texte, joueursLisent: true }),
  });
  assert.ok(w.status < 300, w.texte);
  const c = contenus(await api(jetons.antorLec, `/fiches/id/${f.id}`));
  assert.ok(c.includes('+++pellicule'), c);
  assert.ok(c.indexOf('![Trois]') < c.indexOf('![Un]') && c.indexOf('![Un]') < c.indexOf('![Deux]'), c);
  assert.ok(/\)\n\+\+\+/.test(c), c);
});

test('export : la pellicule d’une fiche y est écrite en notation, ses lignes « +++ » comprises', async () => {
  const a = await image('jt-i');
  const f = await fiche(`+++pellicule\n![Exportée](fichier:${a})\n![Autre](fichier:${a})\n+++`);
  const r = await api(jetons.antorLec, '/export');
  assert.equal(r.status, 200);
  const ligne = r.texte.split('\n').filter((l) => l !== '').map((l) => JSON.parse(l)).find((l: Any) => l.type === 'fiche' && JSON.stringify(l).includes('![Exportée]'));
  assert.ok(ligne, 'la fiche exportée est absente');
  assert.ok(JSON.stringify(ligne).includes('+++pellicule'));
  void f;
});
