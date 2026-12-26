// Ensemble tests of kanevas-sons-administration, written from the card (« Livre », exit criterion), docs/parcours.md
// (P-35 in detail, B-125, B-131, B-134, B-140) and docs/ecrans.md (E-37, E-38, E-23 level) — not from the diff.
// Real routes, base, rights and files; stub mode (only the login is replaced). Effects are proved at their door;
// the screens are in src/e2e/sons-administration-besoin-ecran.test.ts.
//
// TEST PLAN (need -> cases; every expectation is a literal)
//   porte      : a token `ecriture` (of a plain account and of the admin's own account) gets 403 `niveau_insuffisant`
//                on purge (GET, POST) and tags (GET, POST, PATCH, DELETE), instance routes and /api/v1 twins; a plain
//                session gets 404 on the session routes; the admin's session and an `administrateur` token get 200
//   purge      : three orphans listed, two named erased, the third stays; one kept among several unused files
//   invalide   : no id, an unknown id, a « tout » (body or query), a malformed id: `invalide`, nothing erased,
//                even when a valid orphan rides in the same request
//   exclusions : a sound still in a library, a file still used, are never erased by a named id; bytes shared with a
//                sound that stays free 0 and the file survives; the list carries no description nor Notes
//   sections   : purging a sound leaves a missing sound under its name in the section that carried it
//   étiquettes : the count before a removal; removing a value drops its rattachements and nothing else; a stale
//                count removes nothing; removing a category drops its values; names 1..40, unique without case
//   niveau     : an ex-admin's token falls back to `ecriture` (instance routes 403, content routes still write);
//                the stamp older than a session does the same; a plain account creates no `administrateur` token;
//                the level is for « tous les univers » only; the level reads no universe the account does not read
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-administration-besoin-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');

type H = Record<string, string>;
type Methode = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
const audio = (n: number, graine: number) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const admin = await co('admin'); // group « parents »: the instance admin
  const antor = await co('antor'); // GM of « Lame d'Ébène », not the admin
  const u = (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get("Lame d'Ébène") as { id: number }).id;
  const appel = (h: H, method: Methode, url: string, payload?: object) => app.inject({ method, url, headers: h, payload: payload as never });
  const bearer = (valeur: string): H => ({ authorization: `Bearer ${valeur}` });
  const jeton = async (h: H, niveau: 'lecture' | 'ecriture' | 'administrateur', tous = true) => {
    const r = await appel(h, 'POST', '/api/compte/jetons', {
      nom: `jeton ${niveau}`, dureeJours: 30, contenu: true,
      acces: tous ? { tous: true, niveauTous: niveau } : { tous: false, univers: [{ universId: u, niveau: niveau === 'administrateur' ? 'ecriture' : niveau }] },
    });
    return r;
  };
  const valeurJeton = async (h: H, niveau: 'lecture' | 'ecriture' | 'administrateur') => {
    const r = await jeton(h, niveau);
    assert.equal(r.statusCode, 201, r.body);
    return bearer(r.json().valeur as string);
  };
  const depose = async (nom: string, graine: number, opts: { taille?: number; description?: string } = {}) => {
    const r = await app.inject({
      method: 'POST',
      url: `/api/univers/${u}/sons?nom=${encodeURIComponent(nom)}&type=fond&visibilite=joueurs${opts.description ? `&description=${encodeURIComponent(opts.description)}` : ''}`,
      headers: { ...antor, 'content-type': 'application/octet-stream' },
      payload: audio(opts.taille ?? 400, graine),
    });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { cle: string; version: number };
  };
  const retire = async (cle: string, vu: number[] = []) => {
    const r = await appel(antor, 'DELETE', `/api/univers/${u}/sons/${cle}`, { vu });
    assert.equal(r.statusCode, 204, r.body);
  };
  const orphelin = async (nom: string, graine: number, taille = 400) => {
    const s = await depose(nom, graine, { taille });
    await retire(s.cle);
    const id = (app.db.prepare('SELECT id FROM sons WHERE cle = ?').get(s.cle) as { id: number } | undefined)?.id;
    assert.ok(id !== undefined, `le son ${nom} garde sa ligne`);
    return { ...s, id: `son:${id}` };
  };
  const remplace = async (cle: string, version: number, graine: number, taille: number) => {
    const r = await app.inject({ method: 'PUT', url: `/api/univers/${u}/sons/${cle}/fichier?version=${version}`, headers: { ...antor, 'content-type': 'application/octet-stream' }, payload: audio(taille, graine) });
    assert.equal(r.statusCode, 200, r.body);
  };
  const purge = async (h: H = admin) => {
    const r = await appel(h, 'GET', '/api/instance/sons/purge');
    assert.equal(r.statusCode, 200, r.body);
    return r.json().lignes as { id: string; genre: string; nom?: string; libere: number; partage?: boolean; sections?: number }[];
  };
  const nbSons = () => (app.db.prepare('SELECT COUNT(*) AS n FROM sons').get() as { n: number }).n;
  const nbOctets = () => (app.db.prepare('SELECT COUNT(*) AS n FROM sons_octets').get() as { n: number }).n;
  const sonLu = async (cle: string) => appel(antor, 'GET', `/api/univers/${u}/sons/${cle}`);
  return { app, admin, antor, u, appel, bearer, jeton, valeurJeton, depose, retire, orphelin, remplace, purge, nbSons, nbOctets, sonLu };
}

// ---------- la porte : qui ouvre les routes d'instance ----------

test('porte : un jeton « écriture » (compte ordinaire ou celui de l’administrateur) reçoit 403 niveau_insuffisant sur la purge et sur les tags, routes d’instance et jumelles v1', async () => {
  const m = await monter();
  try {
    const o = await m.orphelin('Orage', 1);
    for (const jeton of [await m.valeurJeton(m.antor, 'ecriture'), await m.valeurJeton(m.admin, 'ecriture')]) {
      for (const base of ['/api/v1/instance/sons']) {
        for (const [methode, url, corps] of [
          ['GET', `${base}/purge`, undefined],
          ['POST', `${base}/purge`, { ids: [o.id] }],
          ['GET', `${base}/categories`, undefined],
          ['POST', `${base}/categories`, { nom: 'Lieu' }],
          ['PATCH', `${base}/categories/1`, { nom: 'Style' }],
          ['DELETE', `${base}/categories/1`, undefined],
          ['GET', `${base}/valeurs`, undefined],
          ['POST', `${base}/valeurs`, { categorieId: 1, nom: 'Épique' }],
          ['GET', `${base}/valeurs/1/compte`, undefined],
        ] as [Methode, string, object | undefined][]) {
          const r = await m.appel(jeton, methode, url, corps);
          assert.equal(r.statusCode, 403, `${methode} ${url} ${r.body}`);
          assert.equal(r.json().code, 'niveau_insuffisant', `${methode} ${url}`);
        }
      }
    }
    // nothing moved
    assert.equal((await m.purge()).length, 1);
    assert.equal(m.nbSons(), 1);
    assert.equal(((await m.appel(m.admin, 'GET', '/api/instance/sons/categories')).json().categories as { nom: string }[]).map((c) => c.nom).join(','), 'Genre,Émotion');
  } finally { await m.app.close(); }
});

test('porte : la session de l’administrateur et le jeton « administrateur » passent ; la session d’un autre compte lit « Page introuvable » (404)', async () => {
  const m = await monter();
  try {
    const adm = await m.valeurJeton(m.admin, 'administrateur');
    for (const [h, url] of [[m.admin, '/api/instance/sons/purge'], [m.admin, '/api/instance/sons/categories'], [adm, '/api/v1/instance/sons/purge'], [adm, '/api/v1/instance/sons/categories'], [adm, '/api/v1/instance/sons/valeurs']] as [H, string][]) {
      assert.equal((await m.appel(h, 'GET', url)).statusCode, 200, url);
    }
    for (const url of ['/api/instance/sons/purge', '/api/instance/sons/categories', '/api/instance/sons/valeurs']) {
      assert.equal((await m.appel(m.antor, 'GET', url)).statusCode, 404, url);
    }
    assert.equal((await m.appel(m.antor, 'POST', '/api/instance/sons/categories', { nom: 'Lieu' })).statusCode, 404);
  } finally { await m.app.close(); }
});

// ---------- la purge : trois orphelins, deux nommés, le troisième reste ----------

test('purge nominal : le jeton « administrateur » liste trois orphelins, en efface deux nommés, le troisième reste (avec son fichier)', async () => {
  const m = await monter();
  try {
    const adm = await m.valeurJeton(m.admin, 'administrateur');
    const a = await m.orphelin('Orage', 1, 400);
    const b = await m.orphelin('Vent', 2, 600);
    const c = await m.orphelin('Brume', 3, 800);
    const vive = await m.depose('Reste en bibliothèque', 9);
    const liste = (await m.appel(adm, 'GET', '/api/v1/instance/sons/purge')).json().lignes as { id: string; nom: string; libere: number }[];
    assert.deepEqual(liste.map((l) => l.nom).sort(), ['Brume', 'Orage', 'Vent']);
    assert.deepEqual(liste.map((l) => l.libere).sort((x, y) => x - y), [400, 600, 800]);
    const r = await m.appel(adm, 'POST', '/api/v1/instance/sons/purge', { ids: [a.id, c.id] });
    assert.equal(r.statusCode, 200, r.body);
    assert.deepEqual([...r.json().effaces].sort(), [a.id, c.id].sort());
    assert.deepEqual(r.json().echecs, []);
    const apres = (await m.appel(adm, 'GET', '/api/v1/instance/sons/purge')).json().lignes as { id: string; nom: string }[];
    assert.deepEqual(apres.map((l) => [l.id, l.nom]), [[b.id, 'Vent']]);
    assert.equal(m.nbSons(), 2, 'Vent et le son en bibliothèque restent');
    assert.equal(m.nbOctets(), 2, 'les octets de Vent et du son en bibliothèque restent, ceux des deux effacés partent');
    assert.equal((await m.sonLu(vive.cle)).statusCode, 200, 'le son en bibliothèque est intact');
  } finally { await m.app.close(); }
});

test('purge, session : la session de l’administrateur efface de même un son nommé', async () => {
  const m = await monter();
  try {
    const a = await m.orphelin('Orage', 1);
    const r = await m.appel(m.admin, 'POST', '/api/instance/sons/purge', { ids: [a.id] });
    assert.equal(r.statusCode, 200, r.body);
    assert.deepEqual(r.json().effaces, [a.id]);
    assert.equal(m.nbSons(), 0);
    assert.equal(m.nbOctets(), 0);
  } finally { await m.app.close(); }
});

test('purge invalide : aucun identifiant, un identifiant mal formé, un « tout » (corps ou paramètre) répondent invalide et rien n’est effacé, même avec un orphelin valide dans la même requête', async () => {
  const m = await monter();
  try {
    const a = await m.orphelin('Orage', 1);
    const b = await m.orphelin('Vent', 2);
    const url = '/api/instance/sons/purge';
    const cas: [string, string, object][] = [
      ['aucun identifiant (liste vide)', url, { ids: [] }],
      ['corps vide', url, {}],
      ['paramètre « tout » dans le corps, sans liste', url, { tout: true }],
      ['paramètre « tout » dans le corps, avec un orphelin valide', url, { ids: [a.id], tout: true }],
      ['paramètre « all » dans le corps', url, { ids: [a.id], all: true }],
      ['identifiant mal formé avec un orphelin valide', url, { ids: [a.id, 'nimporte-quoi'] }],
    ];
    for (const [nom, u, corps] of cas) {
      const r = await m.appel(m.admin, 'POST', u, corps);
      assert.equal(r.statusCode, 400, `${nom} : ${r.body}`);
      assert.equal((await m.purge()).length, 2, `${nom} : rien n’est effacé`);
      assert.equal(m.nbSons(), 2, nom);
    }
    assert.deepEqual((await m.purge()).map((l) => l.id).sort(), [a.id, b.id].sort());
  } finally { await m.app.close(); }
});

test('purge invalide : un paramètre « tout » dans l’adresse (?tout=true), même avec un orphelin nommé, répond invalide et n’efface rien', async () => {
  const m = await monter();
  try {
    const a = await m.orphelin('Orage', 1);
    for (const q of ['tout=true', 'tout=1', 'all=true']) {
      const r = await m.appel(m.admin, 'POST', `/api/instance/sons/purge?${q}`, { ids: [a.id] });
      assert.equal(r.statusCode, 400, `?${q} : ${r.body}`);
      assert.equal((await m.purge()).length, 1, `?${q} : rien n’est effacé`);
    }
  } finally { await m.app.close(); }
});

test('purge invalide : un identifiant inconnu (aucun son ni fichier de ce numéro) répond invalide et n’efface rien, même avec un orphelin valide dans la même requête', async () => {
  const m = await monter();
  try {
    const a = await m.orphelin('Orage', 1);
    for (const inconnu of ['son:99999', 'octets:99999']) {
      const r = await m.appel(m.admin, 'POST', '/api/instance/sons/purge', { ids: [a.id, inconnu] });
      assert.equal(r.statusCode, 400, `${inconnu} : ${r.body}`);
      assert.equal((await m.purge()).length, 1, `${inconnu} : l’orphelin valide n’est pas effacé`);
    }
    const seul = await m.appel(m.admin, 'POST', '/api/instance/sons/purge', { ids: ['son:99999'] });
    assert.equal(seul.statusCode, 400, seul.body);
  } finally { await m.app.close(); }
});

// ---------- les exclusions de la purge ----------

test('purge exclusion : un son encore en bibliothèque et un fichier encore utilisé ne s’effacent pas par leur identifiant ; le son et son fichier restent lisibles', async () => {
  const m = await monter();
  try {
    const vif = await m.depose('Vif', 5, { taille: 700 });
    const idVif = (m.app.db.prepare('SELECT id FROM sons WHERE cle = ?').get(vif.cle) as { id: number }).id;
    const octetsVif = (m.app.db.prepare('SELECT octets_id AS o FROM sons WHERE id = ?').get(idVif) as { o: number }).o;
    const r = await m.appel(m.admin, 'POST', '/api/instance/sons/purge', { ids: [`son:${idVif}`, `octets:${octetsVif}`] });
    assert.equal(r.statusCode, 200, r.body);
    assert.deepEqual(r.json().effaces, []);
    assert.equal(m.nbSons(), 1);
    assert.equal(m.nbOctets(), 1);
    const f = await m.appel(m.antor, 'GET', `/api/univers/${m.u}/sons/${vif.cle}/fichier`);
    assert.equal(f.statusCode, 200);
    assert.equal(f.rawPayload.length, 700);
  } finally { await m.app.close(); }
});

test('purge exclusion : des octets partagés avec un son qui reste libèrent 0 et le disent ; effacer la ligne retire le son et garde le fichier', async () => {
  const m = await monter();
  try {
    const garde = await m.depose('Gardé', 4, { taille: 500 });
    const jumeau = await m.depose('Jumeau', 5, { taille: 500 });
    await m.remplace(jumeau.cle, jumeau.version, 4, 500); // its file becomes the same bytes as « Gardé »
    await m.retire(jumeau.cle);
    assert.equal(m.nbOctets(), 2, 'précondition : les octets communs aux deux sons, et l’ancien fichier de Jumeau');
    const lignes = await m.purge();
    assert.equal(lignes.length, 2);
    const ligne = lignes.find((l) => l.nom === 'Jumeau')!;
    assert.equal(ligne.libere, 0);
    assert.equal(ligne.partage, true);
    const r = await m.appel(m.admin, 'POST', '/api/instance/sons/purge', { ids: [ligne.id] });
    assert.deepEqual(r.json().effaces, [ligne.id]);
    assert.equal(m.nbSons(), 1);
    assert.equal(m.nbOctets(), 2, 'le fichier commun reste, l’ancien fichier de Jumeau reste listé comme inutilisé');
    const f = await m.appel(m.antor, 'GET', `/api/univers/${m.u}/sons/${garde.cle}/fichier`);
    assert.equal(f.statusCode, 200);
    assert.equal(f.rawPayload.length, 500);
  } finally { await m.app.close(); }
});

test('purge exclusion : la liste ne porte ni la description ni les Notes d’un son', async () => {
  const m = await monter();
  try {
    const s = await m.depose('Secret', 6, { description: 'TEXTE-DESCRIPTION-SECRET' });
    await m.appel(m.antor, 'PATCH', `/api/univers/${m.u}/sons/${s.cle}`, { bibliotheque: { notes: 'NOTE-DU-MJ-SECRETE' } });
    await m.retire(s.cle);
    const r = await m.appel(m.admin, 'GET', '/api/instance/sons/purge');
    assert.equal(r.statusCode, 200);
    assert.equal(r.json().lignes.length, 1);
    assert.equal(r.body.includes('TEXTE-DESCRIPTION-SECRET'), false);
    assert.equal(r.body.includes('NOTE-DU-MJ-SECRETE'), false);
  } finally { await m.app.close(); }
});

// ---------- les fichiers inutilisés ----------

test('purge fichiers inutilisés : l’ancien fichier d’un remplacement est listé avec sa taille ; on en efface un parmi plusieurs, l’autre et le son restent', async () => {
  const m = await monter();
  try {
    const s = await m.depose('Pluie', 1, { taille: 300 });
    await m.remplace(s.cle, s.version, 2, 450);
    const v2 = (await m.sonLu(s.cle)).json() as { version: number };
    await m.remplace(s.cle, v2.version, 3, 650);
    const lignes = await m.purge();
    assert.deepEqual(lignes.map((l) => [l.genre, l.libere]).sort(), [['octets', 300], ['octets', 450]]);
    assert.ok(lignes.every((l) => l.id.startsWith('octets:')));
    const cible = lignes.find((l) => l.libere === 300)!;
    const r = await m.appel(m.admin, 'POST', '/api/instance/sons/purge', { ids: [cible.id] });
    assert.deepEqual(r.json().effaces, [cible.id]);
    const apres = await m.purge();
    assert.deepEqual(apres.map((l) => l.libere), [450]);
    assert.equal(m.nbSons(), 1);
    const f = await m.appel(m.antor, 'GET', `/api/univers/${m.u}/sons/${s.cle}/fichier`);
    assert.equal(f.statusCode, 200);
    assert.equal(f.rawPayload.length, 650, 'le fichier courant du son est intact');
  } finally { await m.app.close(); }
});

// ---------- la purge d'un son et les sections ----------

test('sections : purger un son rend un son manquant sous son nom dans la section qui le portait, les autres entrées restent', async () => {
  const m = await monter();
  try {
    const pluie = await m.depose('Pluie', 1);
    const vent = await m.depose('Vent', 2);
    const r0 = await m.appel(m.antor, 'POST', `/api/univers/${m.u}/fiches`, { type: 'lieu', titre: 'Taverne', sections: [{ titre: 'Ambiance', joueursLisent: true }] });
    assert.equal(r0.statusCode, 201, r0.body);
    const fid = r0.json().id as number;
    const sid = ((await m.appel(m.antor, 'GET', `/api/univers/${m.u}/fiches/${fid}`)).json().sections as { id: number }[])[0]!.id;
    const pose = await m.appel(m.antor, 'PUT', `/api/univers/${m.u}/fiches/${fid}/sections/${sid}/sons`, { sons: [{ son: pluie.cle }, { son: vent.cle }] });
    assert.equal(pose.statusCode, 200, pose.body);
    await m.retire(pluie.cle, [sid]);
    const l = (await m.purge()).find((x) => x.nom === 'Pluie')!;
    assert.equal(l.sections, 1, 'la ligne dit qu’une section le porte');
    const r = await m.appel(m.admin, 'POST', '/api/instance/sons/purge', { ids: [l.id] });
    assert.deepEqual(r.json().effaces, [l.id]);
    const sons = (await m.appel(m.antor, 'GET', `/api/univers/${m.u}/fiches/${fid}`)).json().sections[0].sons as { son: { cle: string } | null; manquant: { nom: string } | null }[];
    assert.equal(sons.length, 2);
    assert.equal(sons[0]!.son, null);
    assert.equal(sons[0]!.manquant!.nom, 'Pluie');
    assert.equal(sons[1]!.son!.cle, vent.cle);
  } finally { await m.app.close(); }
});

// ---------- les tags ----------

type Cat = { id: number; nom: string; valeurs: { id: number; nom: string; sons: number }[] };
const categories = async (m: Awaited<ReturnType<typeof monter>>, h: H = m.admin) => (await m.appel(h, 'GET', '/api/instance/sons/categories')).json().categories as Cat[];

async function tagge(m: Awaited<ReturnType<typeof monter>>, cle: string, etiquettes: Record<string, string[]>) {
  const v = (await m.sonLu(cle)).json().version as number;
  const r = await m.appel(m.antor, 'PATCH', `/api/univers/${m.u}/sons/${cle}`, { commun: { version: v, etiquettes } });
  assert.equal(r.statusCode, 200, r.body);
}

test('tags : supprimer une valeur donne d’abord son compte, retire ses rattachements et rien d’autre (nom, fichier, autres tags)', async () => {
  const m = await monter();
  try {
    assert.equal((await m.appel(m.admin, 'POST', '/api/instance/sons/valeurs', { categorieId: 1, nom: 'Épique' })).statusCode, 201);
    assert.equal((await m.appel(m.admin, 'POST', '/api/instance/sons/valeurs', { categorieId: 1, nom: 'Sombre' })).statusCode, 201);
    const cs = await categories(m);
    const genre = cs.find((c) => c.nom === 'Genre')!;
    const epique = genre.valeurs.find((v) => v.nom === 'Épique')!;
    const sombre = genre.valeurs.find((v) => v.nom === 'Sombre')!;
    const a = await m.depose('Tonnerre', 1);
    const b = await m.depose('Chant', 2);
    const c = await m.depose('Silence', 3);
    await tagge(m, a.cle, { Genre: ['Épique', 'Sombre'] });
    await tagge(m, b.cle, { Genre: ['Épique'] });
    await tagge(m, c.cle, { Genre: ['Sombre'] });
    const compte = await m.appel(m.admin, 'GET', `/api/instance/sons/valeurs/${epique.id}/compte`);
    assert.equal(compte.statusCode, 200);
    assert.deepEqual(compte.json(), { sons: 2 });
    const avant = (m.app.db.prepare('SELECT COUNT(*) AS n FROM sons_tags').get() as { n: number }).n;
    assert.equal(avant, 4);
    const del = await m.appel(m.admin, 'DELETE', `/api/instance/sons/valeurs/${epique.id}?compte=2`);
    assert.equal(del.statusCode, 204, del.body);
    assert.equal((m.app.db.prepare('SELECT COUNT(*) AS n FROM sons_tags').get() as { n: number }).n, 2, 'deux rattachements partent, deux restent');
    assert.equal((await m.sonLu(b.cle)).json().nom, 'Chant');
    assert.deepEqual((await m.sonLu(a.cle)).json().etiquettes, { Genre: ['Sombre'] });
    assert.deepEqual((await m.sonLu(b.cle)).json().etiquettes, {});
    assert.deepEqual((await m.sonLu(c.cle)).json().etiquettes, { Genre: ['Sombre'] });
    assert.equal(m.nbSons(), 3);
    assert.equal(m.nbOctets(), 3);
    assert.deepEqual((await categories(m)).find((x) => x.nom === 'Genre')!.valeurs.map((v) => [v.id, v.nom, v.sons]), [[sombre.id, 'Sombre', 2]]);
  } finally { await m.app.close(); }
});

test('tags : un compte qui a bougé depuis l’affichage (DELETE ?compte=N) répond conflit compte_change avec le nouveau compte et ne retire rien', async () => {
  const m = await monter();
  try {
    const v = await m.appel(m.admin, 'POST', '/api/instance/sons/valeurs', { categorieId: 1, nom: 'Épique' });
    const id = v.json().id as number;
    const a = await m.depose('Tonnerre', 1);
    await tagge(m, a.cle, { Genre: ['Épique'] });
    const r = await m.appel(m.admin, 'DELETE', `/api/instance/sons/valeurs/${id}?compte=0`);
    assert.equal(r.statusCode, 409, r.body);
    assert.equal(r.json().code, 'compte_change');
    assert.equal(r.json().compte, 1);
    assert.deepEqual((await m.sonLu(a.cle)).json().etiquettes, { Genre: ['Épique'] });
    assert.equal((await categories(m)).find((c) => c.nom === 'Genre')!.valeurs.length, 1);
  } finally { await m.app.close(); }
});

test('tags : retirer une catégorie retire ses valeurs et leurs rattachements, pas les sons ni les autres catégories', async () => {
  const m = await monter();
  try {
    const cat = (await m.appel(m.admin, 'POST', '/api/instance/sons/categories', { nom: 'Ambiance' })).json().id as number;
    await m.appel(m.admin, 'POST', '/api/instance/sons/valeurs', { categorieId: cat, nom: 'Taverne' });
    await m.appel(m.admin, 'POST', '/api/instance/sons/valeurs', { categorieId: 1, nom: 'Épique' });
    const a = await m.depose('Chope', 1);
    await tagge(m, a.cle, { Ambiance: ['Taverne'], Genre: ['Épique'] });
    const compte = await m.appel(m.admin, 'GET', `/api/instance/sons/categories/${cat}/compte`);
    assert.equal(compte.statusCode, 200, compte.body);
    assert.equal(compte.json().sons, 1);
    const del = await m.appel(m.admin, 'DELETE', `/api/instance/sons/categories/${cat}?compte=1`);
    assert.equal(del.statusCode, 204, del.body);
    assert.deepEqual((await categories(m)).map((c) => c.nom), ['Genre', 'Émotion']);
    assert.deepEqual((await m.sonLu(a.cle)).json().etiquettes, { Genre: ['Épique'] });
    assert.equal((m.app.db.prepare('SELECT COUNT(*) AS n FROM sons_valeurs WHERE nom = ?').get('Taverne') as { n: number }).n, 0);
  } finally { await m.app.close(); }
});

test('tags : renommer une valeur la change partout (le son la garde sous son nouveau nom, les filtres la lisent), la catégorie aussi', async () => {
  const m = await monter();
  try {
    const id = (await m.appel(m.admin, 'POST', '/api/instance/sons/valeurs', { categorieId: 1, nom: 'Épique' })).json().id as number;
    const a = await m.depose('Chant', 1);
    await tagge(m, a.cle, { Genre: ['Épique'] });
    const r = await m.appel(m.admin, 'PATCH', `/api/instance/sons/valeurs/${id}`, { nom: 'Héroïque' });
    assert.equal(r.statusCode, 200, r.body);
    assert.deepEqual((await m.sonLu(a.cle)).json().etiquettes, { Genre: ['Héroïque'] });
    assert.deepEqual((await categories(m)).find((c) => c.nom === 'Genre')!.valeurs.map((v) => [v.nom, v.sons]), [['Héroïque', 1]]);
    const rc = await m.appel(m.admin, 'PATCH', '/api/instance/sons/categories/1', { nom: 'Style' });
    assert.equal(rc.statusCode, 200, rc.body);
    assert.deepEqual((await m.sonLu(a.cle)).json().etiquettes, { Style: ['Héroïque'] });
  } finally { await m.app.close(); }
});

test('tags bords : un nom de 1 et de 40 caractères passe, vide et 41 caractères répondent invalide ; un nom déjà pris (casse ignorée) refuse, dans la catégorie seulement', async () => {
  const m = await monter();
  try {
    const post = (url: string, nom: string, plus: object = {}) => m.appel(m.admin, 'POST', `/api/instance/sons/${url}`, { nom, ...plus });
    assert.equal((await post('categories', 'A')).statusCode, 201);
    assert.equal((await post('categories', 'B'.repeat(40))).statusCode, 201);
    for (const mauvais of ['', 'C'.repeat(41)]) {
      const r = await post('categories', mauvais);
      assert.equal(r.statusCode, 400, `« ${mauvais} » ${r.body}`);
    }
    const apres = (await categories(m)).map((c) => c.nom);
    assert.deepEqual(apres, ['Genre', 'Émotion', 'A', 'B'.repeat(40)]);
    const dup = await post('categories', 'genre');
    assert.ok(dup.statusCode === 409 || dup.statusCode === 400, dup.body);
    assert.equal((await categories(m)).length, 4, 'la catégorie « genre » n’a pas été ajoutée');
    assert.equal((await post('valeurs', 'Épique', { categorieId: 1 })).statusCode, 201);
    const dupV = await post('valeurs', 'ÉPIQUE', { categorieId: 1 });
    assert.ok(dupV.statusCode === 409 || dupV.statusCode === 400, dupV.body);
    assert.equal((await post('valeurs', 'Épique', { categorieId: 2 })).statusCode, 201, 'le même nom dans une autre catégorie passe');
    const long = await post('valeurs', 'D'.repeat(41), { categorieId: 1 });
    assert.equal(long.statusCode, 400);
    assert.equal((await post('valeurs', 'D'.repeat(40), { categorieId: 1 })).statusCode, 201);
  } finally { await m.app.close(); }
});

test('tags : une valeur ou une catégorie inconnue répond 404 (retrait, compte, renommage)', async () => {
  const m = await monter();
  try {
    assert.equal((await m.appel(m.admin, 'GET', '/api/instance/sons/valeurs/9999/compte')).statusCode, 404);
    assert.equal((await m.appel(m.admin, 'DELETE', '/api/instance/sons/valeurs/9999?compte=0')).statusCode, 404);
    assert.equal((await m.appel(m.admin, 'PATCH', '/api/instance/sons/valeurs/9999', { nom: 'X' })).statusCode, 404);
    assert.equal((await m.appel(m.admin, 'PATCH', '/api/instance/sons/categories/9999', { nom: 'X' })).statusCode, 404);
  } finally { await m.app.close(); }
});

// ---------- le niveau « administrateur » ----------

test('niveau : le jeton d’un compte qui a cessé d’être administrateur ne passe plus les routes d’instance (403) et garde « écriture » sur ce que le compte lit', async () => {
  const m = await monter();
  try {
    const adm = await m.valeurJeton(m.admin, 'administrateur');
    assert.equal((await m.appel(adm, 'GET', '/api/v1/instance/sons/purge')).statusCode, 200, 'précondition : il passe tant que le compte est administrateur');
    const compteId = (m.app.db.prepare('SELECT id FROM comptes WHERE username = ?').get('admin') as { id: number } | undefined)?.id;
    assert.ok(compteId !== undefined);
    m.app.db.prepare('UPDATE comptes SET admin_vu_le = NULL WHERE id = ?').run(compteId);
    const r = await m.appel(adm, 'GET', '/api/v1/instance/sons/purge');
    assert.equal(r.statusCode, 403, r.body);
    assert.equal(r.json().code, 'niveau_insuffisant');
    assert.equal((await m.appel(adm, 'POST', '/api/v1/instance/sons/categories', { nom: 'Lieu' })).statusCode, 403);
    // still `ecriture` on what the account reads: the token lists universes
    const uAdmin = (m.app.db.prepare("SELECT mb.univers_id AS id FROM membres mb JOIN comptes c ON c.id = mb.compte_id WHERE c.username = 'admin' AND mb.role = 'mj' LIMIT 1").get() as { id: number } | undefined)?.id;
    assert.ok(uAdmin !== undefined, 'le compte administrateur est MJ d’un univers du jeu d’essai');
    const ecrit = await m.app.inject({ method: 'POST', url: `/api/v1/univers/${uAdmin}/lots`, headers: adm });
    assert.equal(ecrit.statusCode, 201, `un jeton retombé à « écriture » écrit encore : ${ecrit.body}`);
  } finally { await m.app.close(); }
});

test('niveau : un compte administrateur dont la dernière connexion est plus vieille qu’une session n’ouvre plus les routes d’instance par jeton', async () => {
  const m = await monter();
  try {
    const adm = await m.valeurJeton(m.admin, 'administrateur');
    m.app.db.prepare("UPDATE comptes SET admin_vu_le = '2000-01-01T00:00:00.000Z'").run();
    const r = await m.appel(adm, 'GET', '/api/v1/instance/sons/purge');
    assert.equal(r.statusCode, 403, r.body);
    assert.equal(r.json().code, 'niveau_insuffisant');
  } finally { await m.app.close(); }
});

test('niveau : un compte qui n’est pas l’administrateur ne crée pas de jeton « administrateur » (403 niveau_insuffisant, aucune ligne)', async () => {
  const m = await monter();
  try {
    const r = await m.jeton(m.antor, 'administrateur');
    assert.equal(r.statusCode, 403, r.body);
    assert.equal(r.json().code, 'niveau_insuffisant');
    assert.equal((m.app.db.prepare("SELECT COUNT(*) AS n FROM jetons_api WHERE niveau_tous = 'administrateur' AND nom <> 'Jeton administrateur du bouchon'").get() as { n: number }).n, 0);
    // a token already carrying `ecriture` cannot be turned into it either: no admin token through a token
    const ecr = await m.valeurJeton(m.admin, 'ecriture');
    const viaJeton = await m.appel(ecr, 'POST', '/api/compte/jetons', { nom: 'x', dureeJours: 30, contenu: true, acces: { tous: true, niveauTous: 'administrateur' } });
    assert.ok(viaJeton.statusCode >= 400 && viaJeton.statusCode < 500, `${viaJeton.statusCode} ${viaJeton.body}`);
    assert.equal((m.app.db.prepare("SELECT COUNT(*) AS n FROM jetons_api WHERE niveau_tous = 'administrateur' AND nom <> 'Jeton administrateur du bouchon'").get() as { n: number }).n, 0);
  } finally { await m.app.close(); }
});

test('niveau : « administrateur » ne se crée que pour « tous les univers » ; pour des univers choisis la création n’aboutit pas', async () => {
  const m = await monter();
  try {
    const r = await m.appel(m.admin, 'POST', '/api/compte/jetons', {
      nom: 'choisis', dureeJours: 30, contenu: true,
      acces: { tous: false, niveauTous: 'administrateur', univers: [{ universId: m.u, niveau: 'administrateur' }] },
    });
    assert.ok(r.statusCode >= 400 && r.statusCode < 500, `${r.statusCode} ${r.body}`);
    assert.equal((m.app.db.prepare("SELECT COUNT(*) AS n FROM jetons_api WHERE niveau_tous = 'administrateur' AND nom <> 'Jeton administrateur du bouchon'").get() as { n: number }).n, 0);
  } finally { await m.app.close(); }
});

test('niveau exclusion : le jeton « administrateur » ne lit pas un univers que le compte ne lit pas (404 comme pour la session du compte)', async () => {
  const m = await monter();
  try {
    const adm = await m.valeurJeton(m.admin, 'administrateur');
    const sess = await m.appel(m.admin, 'GET', `/api/univers/${m.u}`);
    assert.equal(sess.statusCode, 404, 'précondition : le compte administrateur ne lit pas « Lame d’Ébène »');
    const r = await m.appel(adm, 'GET', `/api/v1/univers/${m.u}`);
    assert.equal(r.statusCode, 404, r.body);
    const ecr = await m.appel(adm, 'GET', `/api/v1/univers/${m.u}/sons`);
    assert.equal(ecr.statusCode, 404, ecr.body);
  } finally { await m.app.close(); }
});

test('niveau : le jeton « administrateur » écrit comme « écriture » sur ce que le compte lit (ouvre un lot d’écriture dans son univers) et un jeton « lecture » reçoit 403 lecture_seule', async () => {
  const m = await monter();
  try {
    const uAdmin = (m.app.db.prepare("SELECT mb.univers_id AS id FROM membres mb JOIN comptes c ON c.id = mb.compte_id WHERE c.username = 'admin' AND mb.role = 'mj' LIMIT 1").get() as { id: number } | undefined)?.id;
    assert.ok(uAdmin !== undefined, 'le compte administrateur est MJ d’un univers du jeu d’essai');
    const adm = await m.valeurJeton(m.admin, 'administrateur');
    const r = await m.app.inject({ method: 'POST', url: `/api/v1/univers/${uAdmin}/lots`, headers: adm });
    assert.equal(r.statusCode, 201, r.body);
    const lec = await m.valeurJeton(m.admin, 'lecture');
    const rl = await m.app.inject({ method: 'POST', url: `/api/v1/univers/${uAdmin}/lots`, headers: lec });
    assert.equal(rl.statusCode, 403, rl.body);
    assert.equal(rl.json().code, 'lecture_seule');
  } finally { await m.app.close(); }
});
