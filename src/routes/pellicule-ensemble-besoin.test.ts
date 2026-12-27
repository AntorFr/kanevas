// Door-level tests of kanevas-pellicule (B-pellicule-1, notation and what each reader receives), written from
// the need (the fiche's « Livre », docs/systemes/mediatheque.md, docs/systemes/mediatheque/pellicule.md), not from the code.
// Real routes, real database, stub mode; only the sign-in is the stub's. Expectations are literals.
//
// TEST PLAN
//   nominal   : a section `+++pellicule` + four images read by a player -> one div.pellicule, four <img> in the text's order
//   bords     : (the opening is exactly `+++pellicule`: a blank inside it opens no block) one image; closing with four plus signs; trailing blanks after the opening; `+++Pellicule`, `+++pellicule x`
//               and a lone `+++` are not a block; a section with the images and no block has no div.pellicule
//   exclusions: a :::mj block inside the strip -> the player gets neither its image nor a trace, the GM gets it inside the
//               strip, the GM in player mode gets the player's html; a strip inside a :::mj block -> nothing for the player;
//               a GM-only file in a strip is no <img> for the player
//   échec/portes: the preview with nature « texte » keeps the lines as text; the stored text is the block's text, as typed
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'pellicule-ensemble-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { buildApp } = await import('../app.js');
const { semerBouchon } = await import('../bouchon/depart.js');

type App = Awaited<ReturnType<typeof buildApp>>;
type H = Record<string, string>;

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({
    method: 'POST',
    url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    payload: `compte=${compte}`,
  });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c);
  return { cookie: `kanevas_session=${c.value}` };
}

function multipart(nom: string, contenu: Buffer) {
  const B = 'XB';
  const payload = Buffer.concat([
    Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="fichier"; filename="${nom}"\r\nContent-Type: image/png\r\n\r\n`),
    contenu,
    Buffer.from(`\r\n--${B}--\r\n`),
  ]);
  return { payload, type: `multipart/form-data; boundary=${B}` };
}

async function monter() {
  const app = await buildApp();
  semerBouchon(app.db);
  const antor = await connecter(app, 'antor');
  const lea = await connecter(app, 'lea');
  const u = app.db.prepare("SELECT id FROM univers WHERE nom = 'Lame d''Ébène'").get() as { id: number };
  const base = `/api/univers/${u.id}`;
  const port = app.db.prepare("SELECT id FROM fiches WHERE titre = 'Port-Sel'").get() as { id: number };
  const image = async (nom: string, visibilite: 'joueurs' | 'mj' = 'joueurs'): Promise<number> => {
    const m = multipart(`${nom}.png`, Buffer.concat([PNG, Buffer.from(nom)]));
    const r = await app.inject({ method: 'POST', url: `${base}/fichiers`, headers: { ...antor, 'content-type': m.type }, payload: m.payload });
    assert.ok(r.statusCode < 300, r.body);
    const id = r.json().id as number;
    const p = await app.inject({ method: 'PATCH', url: `${base}/fichiers/${id}`, headers: antor, payload: { visibilite } });
    assert.ok(p.statusCode < 300, p.body);
    return id;
  };
  let n = 0;
  /** A new section of « Port-Sel » that players read, holding `contenu`; returns its url. */
  const section = async (contenu: string): Promise<string> => {
    n += 1;
    const c = await app.inject({ method: 'POST', url: `${base}/fiches/${port.id}/sections`, headers: antor, payload: { titre: `Film ${n}`, contenu: '' } });
    assert.ok(c.statusCode < 300, c.body);
    const url = `${base}/fiches/${port.id}/sections/${c.json().id}`;
    const b = await app.inject({ method: 'PATCH', url, headers: antor, payload: { joueursLisent: true } });
    assert.ok(b.statusCode < 300, b.body);
    const lu = (await app.inject({ method: 'GET', url, headers: antor })).json();
    const w = await app.inject({ method: 'PUT', url: `${url}/contenu`, headers: antor, payload: { contenu, version: lu.version } });
    assert.equal(w.statusCode, 200, w.body);
    return url;
  };
  const html = async (h: H, url: string) => (await app.inject({ method: 'GET', url, headers: h })).json().html as string;
  return { app, antor, lea, base, u, image, section, html };
}

const imgs = (h: string) => [...h.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
const nbPellicules = (h: string) => (h.match(/<div class="pellicule"/g) ?? []).length;
const ref = (alt: string, id: number) => `![${alt}](fichier:${id})`;
const altsDans = (h: string) => imgs(h).map((i) => /alt="([^"]*)"/.exec(i)?.[1]);

test('un lecteur joueur reçoit un seul div.pellicule portant les quatre images dans l’ordre du texte', async () => {
  const m = await monter();
  const ids = [await m.image('a'), await m.image('b'), await m.image('c'), await m.image('d')];
  const url = await m.section(`+++pellicule\n${ref('Aldric jeune', ids[0]!)}\n${ref('En robe', ids[1]!)}\n${ref('Blessé', ids[2]!)}\n${ref('Âgé', ids[3]!)}\n+++`);
  const h = await m.html(m.lea, url);
  assert.equal(nbPellicules(h), 1, h);
  assert.deepEqual(altsDans(h), ['Aldric jeune', 'En robe', 'Blessé', 'Âgé']);
  const dedans = /<div class="pellicule"[^>]*>([\s\S]*?)<\/div>/.exec(h)![1]!;
  assert.equal(imgs(dedans).length, 4, 'les quatre images sont dans le bloc');
  assert.ok(!h.includes('+++'), 'les clôtures ne se lisent pas comme du texte');
  assert.ok(!h.includes('bloc-mj'));
});

test('sans le bloc, deux images restent les unes sous les autres : aucun div.pellicule', async () => {
  const m = await monter();
  const [a, b] = [await m.image('e'), await m.image('f')];
  const h = await m.html(m.lea, await m.section(`${ref('Un', a)}\n\n${ref('Deux', b)}`));
  assert.equal(nbPellicules(h), 0, h);
  assert.deepEqual(altsDans(h), ['Un', 'Deux']);
});

test('bords : une seule image, clôture à quatre plus, blancs après l’ouverture — des blocs ; la forme hors notation n’en est pas un', async () => {
  const m = await monter();
  const [a, b] = [await m.image('g'), await m.image('h')];
  const seule = await m.html(m.lea, await m.section(`+++pellicule\n${ref('Seule', a)}\n+++`));
  assert.equal(nbPellicules(seule), 1);
  assert.deepEqual(altsDans(seule), ['Seule']);
  const quatre = await m.html(m.lea, await m.section(`+++pellicule\n${ref('P', a)}\n${ref('Q', b)}\n++++`));
  assert.equal(nbPellicules(quatre), 1, quatre);
  assert.equal(imgs(quatre).length, 2);
  const blancs = await m.html(m.lea, await m.section(`+++pellicule   \n${ref('P', a)}\n${ref('Q', b)}\n+++`));
  assert.equal(nbPellicules(blancs), 1, blancs);
  for (const ouverture of ['+++Pellicule', '+++pellicule suite', '++pellicule']) {
    const h = await m.html(m.lea, await m.section(`${ouverture}\n${ref('P', a)}\n+++`));
    assert.equal(nbPellicules(h), 0, `${ouverture} n'ouvre pas de bloc : ${h}`);
  }
  const seul = await m.html(m.lea, await m.section('avant\n\n+++\n\naprès'));
  assert.equal(nbPellicules(seul), 0);
  assert.ok(seul.includes('+++'), 'une ligne +++ seule reste du texte');
});

test('l’ouverture est exactement « +++pellicule » : un blanc entre les plus et le nom n’ouvre pas de bloc (docs/systemes/mediatheque/pellicule.md, Notation)', async () => {
  const m = await monter();
  const a = await m.image('s');
  const h = await m.html(m.lea, await m.section(`+++ pellicule\n${ref('P', a)}\n+++`));
  assert.equal(nbPellicules(h), 0, h);
});

test('exclusion : une image d’un bloc :::mj dans la pellicule n’existe pas pour Léa ni pour Antor en mode joueur, le MJ la reçoit dans le bloc', async () => {
  const m = await monter();
  const ids = [await m.image('i'), await m.image('j'), await m.image('k')];
  const url = await m.section(`+++pellicule\n${ref('Un', ids[0]!)}\n:::mj\n${ref('Secret', ids[1]!)}\n:::\n${ref('Trois', ids[2]!)}\n+++`);
  const lea = await m.html(m.lea, url);
  assert.deepEqual(altsDans(lea), ['Un', 'Trois']);
  for (const trace of ['Secret', 'bloc-mj', `fichiers/${ids[1]}`, ':::']) assert.ok(!lea.includes(trace), `${trace} : ${lea}`);
  const mode = (await m.app.inject({ method: 'GET', url: `${url}?mode=joueur`, headers: m.antor })).json().html as string;
  assert.equal(mode, lea, 'le MJ en mode joueur lit comme Léa');
  const mj = await m.html(m.antor, url);
  assert.deepEqual(altsDans(mj), ['Un', 'Secret', 'Trois']);
  assert.equal(nbPellicules(mj), 1);
  const dedans = /<div class="pellicule"[^>]*>([\s\S]*)<\/div>/.exec(mj)![1]!;
  assert.match(dedans, /<div class="bloc-mj"[\s\S]*Secret[\s\S]*<\/div>/);
});

test('exclusion : une pellicule entière dans un bloc :::mj ne laisse rien à Léa, pas même le mot du bloc', async () => {
  const m = await monter();
  const [a, b] = [await m.image('l'), await m.image('m')];
  const url = await m.section(`:::mj\n+++pellicule\n${ref('Piège', a)}\n${ref('Cache', b)}\n+++\nrévélation\n:::\n\nvisible`);
  const lea = await m.html(m.lea, url);
  for (const trace of ['Piège', 'Cache', 'révélation', 'pellicule', 'bloc-mj']) assert.ok(!lea.includes(trace), `${trace} : ${lea}`);
  assert.ok(lea.includes('visible'));
  const mj = await m.html(m.antor, url);
  assert.equal(nbPellicules(mj), 1, mj);
  assert.ok(mj.includes('révélation') && mj.includes('Piège'));
});

test('exclusion : un fichier réservé au MJ dans une pellicule n’est pas une image pour Léa, le MJ l’a', async () => {
  const m = await monter();
  const [a, secret, c] = [await m.image('n'), await m.image('o', 'mj'), await m.image('p')];
  const url = await m.section(`+++pellicule\n${ref('Visible', a)}\n${ref('Réservée', secret)}\n${ref('Autre', c)}\n+++`);
  const lea = await m.html(m.lea, url);
  assert.deepEqual(altsDans(lea), ['Visible', 'Autre']);
  assert.ok(!lea.includes(`fichiers/${secret}/`), 'l’adresse du fichier réservé ne sort pas');
  const mj = await m.html(m.antor, url);
  assert.deepEqual(altsDans(mj), ['Visible', 'Réservée', 'Autre']);
});

test('l’aperçu d’un texte de nature section rend la pellicule ; nature « texte » garde les lignes en texte ; le texte enregistré est celui du bloc', async () => {
  const m = await monter();
  const [a, b] = [await m.image('q'), await m.image('r')];
  const bloc = `+++pellicule\n${ref('Un', a)}\n${ref('Deux', b)}\n+++`;
  const ap = (h: H, extra: object) => m.app.inject({ method: 'POST', url: '/api/apercu', headers: h, payload: { texte: bloc, ...extra } });
  const section = await ap(m.antor, { nature: 'section', univers_id: m.u.id });
  assert.equal(section.statusCode, 200, section.body);
  assert.equal(nbPellicules(section.json().html), 1);
  assert.equal(imgs(section.json().html).length, 2);
  const texte = await ap(m.antor, { nature: 'texte', univers_id: m.u.id });
  assert.equal(nbPellicules(texte.json().html), 0);
  assert.ok(texte.json().html.includes('+++pellicule'));
  const url = await m.section(bloc);
  const lu = (await m.app.inject({ method: 'GET', url, headers: m.antor })).json();
  assert.equal(lu.contenu, bloc);
});
