// Ensemble tests of kanevas-sons-classement, written from the card (« Livre », exit criterion) and docs/parcours.md
// (B-122, B-123, B-125, B-127, P-30 steps 1 to 3, AD-sons-2) without reading the diff: the sound classification through
// its doors, real routes, base and rights, stub mode (only the login is replaced).
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-classement-ensemble-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');

type H = Record<string, string>;
const audio = (n: number, graine: number, format: 'ogg' | 'mp3' = 'ogg') => {
  const b = Buffer.alloc(n, graine);
  Buffer.from(format === 'ogg' ? 'OggS' : 'ID3').copy(b);
  return b;
};
const fichiersSurDisque = () => readdirSync(RACINE, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const zero = fichiersSurDisque();
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor');
  const lea = await co('lea');
  const mira = await co('mira');
  const u = app.db.prepare("SELECT id FROM univers WHERE nom = 'Lame d''Ébène'").get() as { id: number };
  const k = app.db.prepare("SELECT id FROM univers WHERE nom = 'Essai Kanka'").get() as { id: number };
  // Generic tags: the stub world has the two categories without values.
  const cat = (nom: string) => (app.db.prepare('SELECT id FROM sons_categories WHERE nom = ?').get(nom) as { id: number }).id;
  const val = app.db.prepare('INSERT OR IGNORE INTO sons_valeurs (categorie_id, nom, position) VALUES (?, ?, ?)');
  val.run(cat('Émotion'), 'Calme', 1);
  val.run(cat('Émotion'), 'Tendu', 2);
  val.run(cat('Genre'), 'Rock', 1);
  val.run(cat('Genre'), 'Jazz', 2);
  const base = `/api/univers/${u.id}/sons`;
  const baseK = `/api/univers/${k.id}/sons`;
  const depose = async (nom: string, type: string, graine: number, h: H = antor, b = base) => {
    const r = await app.inject({ method: 'POST', url: `${b}?nom=${encodeURIComponent(nom)}&type=${type}`, headers: { ...h, 'content-type': 'application/octet-stream' }, payload: audio(400, graine) });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { cle: string; version: number };
  };
  const lire = async (h: H, cle: string, b = base) => app.inject({ method: 'GET', url: `${b}/${cle}`, headers: h });
  const patch = (h: H, cle: string, payload: object, b = base) => app.inject({ method: 'PATCH', url: `${b}/${cle}`, headers: h, payload });
  const biblio = (h: H, cle: string, payload: object, b = base) => app.inject({ method: 'PATCH', url: `${b}/${cle}/bibliotheque`, headers: h, payload });
  const remplacer = (h: H, cle: string, version: number | string, corps: Buffer, b = base) =>
    app.inject({ method: 'PUT', url: `${b}/${cle}/fichier?version=${version}`, headers: { ...h, 'content-type': 'application/octet-stream' }, payload: corps });
  const noms = async (h: H, requete = '', b = base) => {
    const r = await app.inject({ method: 'GET', url: `${b}${requete}`, headers: h });
    assert.equal(r.statusCode, 200, r.body);
    return (r.json().sons as { nom: string }[]).map((s) => s.nom);
  };
  return { app, antor, lea, mira, u, k, base, baseK, depose, lire, patch, biblio, remplacer, noms, zero };
}

// ---------- B-122 : la partie commune ----------

test('B-122 : le MJ change la description avec la version lue, la lecture la rend et la version avance', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  const r = await m.patch(m.antor, s.cle, { version: s.version, description: 'Pluie battante sur un toit de tuiles' });
  assert.equal(r.statusCode, 200, r.body);
  const l = (await m.lire(m.antor, s.cle)).json();
  assert.equal(l.description, 'Pluie battante sur un toit de tuiles');
  assert.ok(l.version > s.version, `version ${l.version}`);
});

test('B-122 : une modification avec une version périmée répond 409 son_modifie et ne change rien', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  assert.equal((await m.patch(m.antor, s.cle, { version: s.version, description: 'Première' })).statusCode, 200);
  const r = await m.patch(m.antor, s.cle, { version: s.version, description: 'Seconde' });
  assert.equal(r.statusCode, 409, r.body);
  assert.equal(r.json().code, 'son_modifie');
  assert.equal((await m.lire(m.antor, s.cle)).json().description, 'Première');
});

test('B-122 : sans version la modification est refusée 400, rien n’est écrit', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  const r = await m.patch(m.antor, s.cle, { description: 'Sans version' });
  assert.equal(r.statusCode, 400, r.body);
  assert.equal((await m.lire(m.antor, s.cle)).json().description, '');
});

test('B-122 : type, source, auteur, licence, adresse, référence d’origine, boucle, écouté et privé se règlent et se relisent', async () => {
  const m = await monter();
  const s = await m.depose('Vent', 'fond', 2);
  const r = await m.patch(m.antor, s.cle, {
    version: s.version,
    type: 'musique',
    source: 'freesound',
    auteur: 'Lise Marchand',
    licence: 'CC-BY 4.0',
    adresse: 'https://exemple.test/vent',
    referenceOrigine: 'FS-4521',
    boucleSansCouture: true,
    ecoute: true,
    prive: true,
  });
  assert.equal(r.statusCode, 200, r.body);
  const l = (await m.lire(m.antor, s.cle)).json();
  assert.equal(l.type, 'musique');
  assert.equal(l.source, 'freesound');
  assert.equal(l.auteur, 'Lise Marchand');
  assert.equal(l.licence, 'CC-BY 4.0');
  assert.equal(l.adresse, 'https://exemple.test/vent');
  assert.equal(l.referenceOrigine, 'FS-4521');
  assert.equal(l.boucleSansCouture, true);
  assert.equal(l.ecoute, true);
  assert.equal(l.prive, true);
});

test('B-124 : un type hors musique, fond, bruitage est refusé 400 et le type reste', async () => {
  const m = await monter();
  const s = await m.depose('Vent', 'fond', 2);
  const r = await m.patch(m.antor, s.cle, { version: s.version, type: 'jingle' });
  assert.equal(r.statusCode, 400, r.body);
  assert.equal((await m.lire(m.antor, s.cle)).json().type, 'fond');
});

test('B-122 : la clé changée, l’ancienne résout encore le même son, la nouvelle aussi', async () => {
  const m = await monter();
  const s = await m.depose('Orage', 'fond', 3);
  const r = await m.patch(m.antor, s.cle, { version: s.version, cle: 'orage-lointain' });
  assert.equal(r.statusCode, 200, r.body);
  const nouveau = await m.lire(m.antor, 'orage-lointain');
  assert.equal(nouveau.statusCode, 200);
  assert.equal(nouveau.json().nom, 'Orage');
  assert.equal(nouveau.json().cle, 'orage-lointain');
  const ancien = await m.lire(m.antor, s.cle);
  assert.equal(ancien.statusCode, 200, ancien.body);
  assert.equal(ancien.json().cle, 'orage-lointain');
  assert.equal((await m.noms(m.antor)).length, 1);
});

test('B-122 : une clé prise par un autre son répond 409 cle_prise, la clé du son ne bouge pas', async () => {
  const m = await monter();
  const a = await m.depose('Orage', 'fond', 3);
  const b = await m.depose('Taverne', 'musique', 4);
  const r = await m.patch(m.antor, a.cle, { version: a.version, cle: b.cle });
  assert.equal(r.statusCode, 409, r.body);
  assert.equal(r.json().code, 'cle_prise');
  assert.equal((await m.lire(m.antor, a.cle)).json().cle, a.cle);
});

test('B-122 : une clé qui est l’ancienne clé d’un autre son répond cle_prise', async () => {
  const m = await monter();
  const a = await m.depose('Orage', 'fond', 3);
  const b = await m.depose('Taverne', 'musique', 4);
  assert.equal((await m.patch(m.antor, b.cle, { version: b.version, cle: 'taverne-bis' })).statusCode, 200);
  const r = await m.patch(m.antor, a.cle, { version: a.version, cle: b.cle });
  assert.equal(r.statusCode, 409, r.body);
  assert.equal(r.json().code, 'cle_prise');
});

test('B-122 : une clé vide ou mal formée répond 400 invalide, l’ancienne reste', async () => {
  const m = await monter();
  const a = await m.depose('Orage', 'fond', 3);
  for (const cle of ['', 'a b/c', 'Ça!']) {
    const r = await m.patch(m.antor, a.cle, { version: a.version, cle });
    assert.equal(r.statusCode, 400, `« ${cle} » : ${r.body}`);
  }
  assert.equal((await m.lire(m.antor, a.cle)).json().cle, a.cle);
});

test('B-122 : une joueuse ne modifie ni la partie commune ni la partie bibliothèque d’un son qu’elle lit', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  assert.equal((await m.biblio(m.antor, s.cle, { visibilite: 'joueurs' })).statusCode, 200);
  assert.equal((await m.lire(m.lea, s.cle)).statusCode, 200);
  const a = await m.patch(m.lea, s.cle, { version: s.version, description: 'Piratée' });
  assert.ok(a.statusCode === 403 || a.statusCode === 404, `commune : ${a.statusCode}`);
  const b = await m.biblio(m.lea, s.cle, { notes: 'Piratées' });
  assert.ok(b.statusCode === 403 || b.statusCode === 404, `bibliothèque : ${b.statusCode}`);
  const l = (await m.lire(m.antor, s.cle)).json();
  assert.equal(l.description, '');
  assert.equal(l.notes, '');
});

// ---------- B-122 : partie bibliothèque (propre à chacune) ----------

test('B-122 : la description est partagée par deux bibliothèques, les étiquettes propres et les Notes restent à chacune', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  const imp = await m.app.inject({ method: 'POST', url: `${m.baseK}/${s.cle}/importer`, headers: m.antor });
  assert.equal(imp.statusCode, 200, imp.body);
  assert.equal((await m.biblio(m.antor, s.cle, { etiquettesPropres: ['lame'], notes: 'Notes de Lame d’Ébène' })).statusCode, 200);
  assert.equal((await m.biblio(m.antor, s.cle, { etiquettesPropres: ['kanka'], notes: 'Notes de Kanka' }, m.baseK)).statusCode, 200);
  assert.equal((await m.patch(m.antor, s.cle, { version: s.version, description: 'Pluie commune' }, m.baseK)).statusCode, 200);
  const a = (await m.lire(m.antor, s.cle)).json();
  const b = (await m.lire(m.antor, s.cle, m.baseK)).json();
  assert.equal(a.description, 'Pluie commune');
  assert.equal(b.description, 'Pluie commune');
  assert.deepEqual(a.etiquettesPropres, ['lame']);
  assert.deepEqual(b.etiquettesPropres, ['kanka']);
  assert.equal(a.notes, 'Notes de Lame d’Ébène');
  assert.equal(b.notes, 'Notes de Kanka');
});

test('B-122 : un joueur qui lit un son reçoit ses Notes sans les blocs MJ, nulle part dans la réponse', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  const notes = 'Ambiance du col\n\n:::mj\nLe dragon dort dessous\n:::\n\nFin publique';
  assert.equal((await m.biblio(m.antor, s.cle, { visibilite: 'joueurs', notes })).statusCode, 200);
  const mj = (await m.lire(m.antor, s.cle)).json();
  assert.ok(JSON.stringify(mj).includes('Le dragon dort dessous'), 'le MJ voit son bloc');
  const r = await m.lire(m.lea, s.cle);
  assert.equal(r.statusCode, 200, r.body);
  assert.ok(r.body.includes('Ambiance du col'));
  assert.ok(r.body.includes('Fin publique'));
  assert.ok(!r.body.includes('dragon'), `fuite : ${r.body}`);
  const liste = await m.app.inject({ method: 'GET', url: m.base, headers: m.lea });
  assert.ok(!liste.body.includes('dragon'), `fuite liste : ${liste.body}`);
});

test('B-122 : des Notes de plus de 100 000 caractères sont refusées 400, les anciennes restent', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  assert.equal((await m.biblio(m.antor, s.cle, { notes: 'x'.repeat(100000) })).statusCode, 200);
  const r = await m.biblio(m.antor, s.cle, { notes: 'y'.repeat(100001) });
  assert.equal(r.statusCode, 400, r.body.slice(0, 200));
  assert.equal((await m.lire(m.antor, s.cle)).json().notes.length, 100000);
});

test('B-122 : une étiquette propre de 40 caractères passe, de 41 est refusée 400 ; un doublon ne s’ajoute pas', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  const ok = await m.biblio(m.antor, s.cle, { etiquettesPropres: ['a'.repeat(40), 'combat', 'combat'] });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.deepEqual([...(await m.lire(m.antor, s.cle)).json().etiquettesPropres].sort(), ['a'.repeat(40), 'combat'].sort());
  const trop = await m.biblio(m.antor, s.cle, { etiquettesPropres: ['a'.repeat(41)] });
  assert.equal(trop.statusCode, 400, trop.body);
});

// ---------- B-125 : étiquettes génériques ----------

test('B-125 : GET /api/sons/tags rend les catégories Genre et Émotion avec leurs valeurs, à un joueur comme à un MJ', async () => {
  const m = await monter();
  for (const h of [m.antor, m.lea]) {
    const r = await m.app.inject({ method: 'GET', url: '/api/sons/tags', headers: h });
    assert.equal(r.statusCode, 200, r.body);
    const cats = r.json().categories as { nom: string; valeurs: unknown[] }[];
    assert.deepEqual(cats.map((c) => c.nom), ['Genre', 'Émotion']);
    const emo = JSON.stringify(cats.find((c) => c.nom === 'Émotion')!.valeurs);
    assert.ok(emo.includes('Calme') && emo.includes('Tendu'), emo);
  }
  assert.equal((await m.app.inject({ method: 'GET', url: '/api/sons/tags' })).statusCode, 401);
});

test('B-125 : un son prend plusieurs valeurs d’une catégorie et une valeur d’une autre, relues telles quelles', async () => {
  const m = await monter();
  const s = await m.depose('Taverne', 'musique', 5);
  const r = await m.patch(m.antor, s.cle, { version: s.version, etiquettes: { Émotion: ['Calme', 'Tendu'], Genre: ['Jazz'] } });
  assert.equal(r.statusCode, 200, r.body);
  const e = (await m.lire(m.antor, s.cle)).json().etiquettes;
  assert.deepEqual([...e['Émotion']].sort(), ['Calme', 'Tendu']);
  assert.deepEqual(e['Genre'], ['Jazz']);
});

test('B-125 : une valeur ou une catégorie inconnue est refusée 400 et les étiquettes du son restent', async () => {
  const m = await monter();
  const s = await m.depose('Taverne', 'musique', 5);
  assert.equal((await m.patch(m.antor, s.cle, { version: s.version, etiquettes: { Émotion: ['Calme'] } })).statusCode, 200);
  const v = (await m.lire(m.antor, s.cle)).json().version;
  assert.equal((await m.patch(m.antor, s.cle, { version: v, etiquettes: { Émotion: ['Inconnue'] } })).statusCode, 400);
  assert.equal((await m.patch(m.antor, s.cle, { version: v, etiquettes: { Couleur: ['Rouge'] } })).statusCode, 400);
  assert.deepEqual((await m.lire(m.antor, s.cle)).json().etiquettes, { Émotion: ['Calme'] });
});

// ---------- B-127 : la recherche ----------

async function bibliothequeDeRecherche() {
  const m = await monter();
  const mod = async (nom: string, type: string, graine: number, commun: object, propre: object = {}) => {
    const s = await m.depose(nom, type, graine);
    assert.equal((await m.patch(m.antor, s.cle, { version: s.version, ...commun })).statusCode, 200);
    assert.equal((await m.biblio(m.antor, s.cle, { visibilite: 'joueurs', ...propre })).statusCode, 200);
    return s.cle;
  };
  await mod('Orage lointain', 'fond', 10, { description: 'Tonnerre grave', auteur: 'Lise', source: 'freesound', boucleSansCouture: true, ecoute: true, etiquettes: { Émotion: ['Tendu'] } }, { etiquettesPropres: ['météo'] });
  await mod('Pluie douce', 'fond', 11, { auteur: 'Marc', source: 'maison', etiquettes: { Émotion: ['Calme'], Genre: ['Jazz'] } }, { etiquettesPropres: ['météo', 'nuit'] });
  await mod('Cri', 'bruitage', 12, { source: 'freesound' }, { notes: 'Une lame rouillée racle la pierre\n\n:::mj\nsecretdumj\n:::\n' });
  await mod('Taverne', 'musique', 13, { description: 'Luth et rires', ecoute: true, etiquettes: { Émotion: ['Calme', 'Tendu'], Genre: ['Rock'] } });
  // Fixture: the deposit date of Orage, so that « depuis » has a before and an after.
  m.app.db.prepare("UPDATE sons SET depose_le = '2020-01-01T00:00:00.000Z' WHERE nom = 'Orage lointain'").run();
  return m;
}

test('B-127 : sans filtre la liste rend tous les sons de la bibliothèque, triés par nom', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor), ['Cri', 'Orage lointain', 'Pluie douce', 'Taverne']);
});

test('B-127 : le texte libre cherche dans le nom, la description, les Notes et l’auteur — et nulle part ailleurs', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor, '?texte=Orage'), ['Orage lointain']);
  assert.deepEqual(await m.noms(m.antor, '?texte=Tonnerre'), ['Orage lointain']);
  assert.deepEqual(await m.noms(m.antor, '?texte=rouillée'), ['Cri']);
  assert.deepEqual(await m.noms(m.antor, '?texte=Marc'), ['Pluie douce']);
  assert.deepEqual(await m.noms(m.antor, '?texte=freesound'), [], 'la source n’est pas du texte libre');
  assert.deepEqual(await m.noms(m.antor, '?texte=zzzintrouvable'), []);
});

test('B-127 : un joueur cherche dans les Notes sans les blocs MJ — le mot du bloc ne trouve rien, le mot public trouve', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor, '?texte=secretdumj'), ['Cri']);
  assert.deepEqual(await m.noms(m.lea, '?texte=secretdumj'), []);
  assert.deepEqual(await m.noms(m.lea, '?texte=rouillée'), ['Cri']);
});

test('B-127 : un son « MJ seul » n’est trouvé par un joueur ni par son titre ni par aucun filtre', async () => {
  const m = await bibliothequeDeRecherche();
  const cache = await m.depose('Caveau interdit', 'musique', 99);
  assert.equal((await m.biblio(m.antor, cache.cle, { visibilite: 'mj' })).statusCode, 200);
  assert.deepEqual(await m.noms(m.lea, '?texte=Caveau'), []);
  assert.ok(!(await m.noms(m.lea)).includes('Caveau interdit'));
  assert.ok(!(await m.noms(m.lea, '?type=musique')).includes('Caveau interdit'));
  assert.ok(!(await m.noms(m.lea, '?sansEtiquetteDans=Genre')).includes('Caveau interdit'));
  assert.ok((await m.noms(m.antor, '?texte=Caveau')).includes('Caveau interdit'));
});

test('B-127 : le type filtre, un type sans son rend une liste vide', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor, '?type=fond'), ['Orage lointain', 'Pluie douce']);
  assert.deepEqual(await m.noms(m.antor, '?type=bruitage'), ['Cri']);
  assert.deepEqual(await m.noms(m.antor, '?type=musique'), ['Taverne']);
});

test('B-127 : deux valeurs d’une même catégorie s’additionnent', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor, '?etiquette=Émotion:Calme'), ['Pluie douce', 'Taverne']);
  assert.deepEqual(await m.noms(m.antor, '?etiquette=Émotion:Tendu'), ['Orage lointain', 'Taverne']);
  assert.deepEqual(await m.noms(m.antor, '?etiquette=Émotion:Calme&etiquette=Émotion:Tendu'), ['Orage lointain', 'Pluie douce', 'Taverne']);
});

test('B-127 : deux catégories se cumulent', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor, '?etiquette=Émotion:Calme&etiquette=Genre:Jazz'), ['Pluie douce']);
  assert.deepEqual(await m.noms(m.antor, '?etiquette=Émotion:Calme&etiquette=Émotion:Tendu&etiquette=Genre:Rock'), ['Taverne']);
  assert.deepEqual(await m.noms(m.antor, '?etiquette=Émotion:Tendu&etiquette=Genre:Jazz'), []);
});

test('B-127 : « sans étiquette dans Émotion » rend les sons sans valeur de cette catégorie, et un son classé en sort', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor, '?sansEtiquetteDans=Émotion'), ['Cri']);
  assert.deepEqual(await m.noms(m.antor, '?sansEtiquetteDans=Genre'), ['Cri', 'Orage lointain']);
  assert.deepEqual(await m.noms(m.antor, '?sansEtiquetteDans=Genre&sansEtiquetteDans=Émotion'), ['Cri']);
  const cri = (await m.app.inject({ method: 'GET', url: `${m.base}?texte=Cri`, headers: m.antor })).json().sons[0];
  assert.equal((await m.patch(m.antor, cri.cle, { version: cri.version, etiquettes: { Émotion: ['Calme'] } })).statusCode, 200);
  assert.deepEqual(await m.noms(m.antor, '?sansEtiquetteDans=Émotion'), []);
});

test('B-127 : « sans étiquette » se combine avec le type et avec une valeur d’une autre catégorie', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor, '?sansEtiquetteDans=Genre&type=fond'), ['Orage lointain']);
  assert.deepEqual(await m.noms(m.antor, '?sansEtiquetteDans=Genre&etiquette=Émotion:Tendu'), ['Orage lointain']);
});

test('B-127 : les étiquettes propres de la bibliothèque filtrent', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor, '?propre=météo'), ['Orage lointain', 'Pluie douce']);
  assert.deepEqual(await m.noms(m.antor, '?propre=nuit'), ['Pluie douce']);
  assert.deepEqual(await m.noms(m.antor, '?propre=inconnue'), []);
});

test('B-127 : la source filtre sur la valeur entière, casse ignorée', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor, '?source=freesound'), ['Cri', 'Orage lointain']);
  assert.deepEqual(await m.noms(m.antor, '?source=FreeSound'), ['Cri', 'Orage lointain']);
  assert.deepEqual(await m.noms(m.antor, '?source=maison'), ['Pluie douce']);
  assert.deepEqual(await m.noms(m.antor, '?source=free'), []);
});

test('B-127 : « boucle sans coupure » ne garde que les sons bouclés', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor, '?boucleSansCouture=true'), ['Orage lointain']);
  assert.deepEqual(await m.noms(m.antor, '?boucleSansCouture=false'), ['Cri', 'Pluie douce', 'Taverne']);
});

test('B-127 : « écouté » et « non écouté » se séparent', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor, '?ecoute=true'), ['Orage lointain', 'Taverne']);
  assert.deepEqual(await m.noms(m.antor, '?ecoute=false'), ['Cri', 'Pluie douce']);
});

test('B-127 : « depuis » garde les sons déposés à partir de la date, le jour même compris', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor, '?depuis=2019-12-31'), ['Cri', 'Orage lointain', 'Pluie douce', 'Taverne']);
  assert.deepEqual(await m.noms(m.antor, '?depuis=2020-01-01'), ['Cri', 'Orage lointain', 'Pluie douce', 'Taverne']);
  assert.deepEqual(await m.noms(m.antor, '?depuis=2020-01-02'), ['Cri', 'Pluie douce', 'Taverne']);
});

test('B-127 : les filtres se cumulent (texte, type, étiquette, écouté)', async () => {
  const m = await bibliothequeDeRecherche();
  assert.deepEqual(await m.noms(m.antor, '?type=fond&etiquette=Émotion:Calme'), ['Pluie douce']);
  assert.deepEqual(await m.noms(m.antor, '?type=fond&ecoute=true&source=freesound'), ['Orage lointain']);
  assert.deepEqual(await m.noms(m.antor, '?texte=Luth&type=fond'), []);
});

// ---------- B-123 / AD-sons-2 : remplacer le fichier ----------

test('B-123 : remplacer le fichier garde nom, clé, étiquettes ; la version avance, « Écouté » repasse à faux, l’ancien fichier reste sur le disque', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  assert.equal((await m.patch(m.antor, s.cle, { version: s.version, etiquettes: { Émotion: ['Calme'] }, ecoute: true, description: 'Douce' })).statusCode, 200);
  const avant = (await m.lire(m.antor, s.cle)).json();
  assert.equal(avant.ecoute, true);
  const disque = fichiersSurDisque();
  const r = await m.remplacer(m.antor, s.cle, avant.version, audio(900, 7));
  assert.equal(r.statusCode, 200, r.body);
  assert.notEqual(r.json().inchange, true);
  const apres = (await m.lire(m.antor, s.cle)).json();
  assert.equal(apres.nom, 'Pluie');
  assert.equal(apres.cle, s.cle);
  assert.deepEqual(apres.etiquettes, { Émotion: ['Calme'] });
  assert.equal(apres.description, 'Douce');
  assert.equal(apres.ecoute, false);
  assert.equal(apres.taille, 900);
  assert.ok(apres.version > avant.version);
  assert.equal(fichiersSurDisque(), disque + 1, 'l’ancien fichier reste, le nouveau s’ajoute');
  assert.equal((await m.noms(m.antor)).length, 1, 'un seul son, pas un doublon');
});

test('B-123 : les mêmes octets répondent 200 inchange: true, sans nouveau fichier sur le disque', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  const disque = fichiersSurDisque();
  const r = await m.remplacer(m.antor, s.cle, s.version, audio(400, 1));
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().inchange, true);
  assert.equal(fichiersSurDisque(), disque);
  assert.equal((await m.lire(m.antor, s.cle)).json().taille, 400);
});

test('B-123 : remplacer avec une version périmée répond 409 son_modifie, le fichier et le disque ne changent pas', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  assert.equal((await m.patch(m.antor, s.cle, { version: s.version, description: 'Autre MJ' })).statusCode, 200);
  const disque = fichiersSurDisque();
  const r = await m.remplacer(m.antor, s.cle, s.version, audio(900, 7));
  assert.equal(r.statusCode, 409, r.body);
  assert.equal(r.json().code, 'son_modifie');
  assert.equal((await m.lire(m.antor, s.cle)).json().taille, 400);
  assert.equal(fichiersSurDisque(), disque);
});

test('B-123 : remplacer par un fichier qui n’est pas de l’audio est refusé, le son garde son fichier', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(300, 1)]);
  const r = await m.remplacer(m.antor, s.cle, s.version, png);
  assert.equal(r.statusCode, 400, r.body);
  assert.equal(r.json().code, 'format_inconnu');
  const l = (await m.lire(m.antor, s.cle)).json();
  assert.equal(l.taille, 400);
  assert.equal(l.version, s.version);
});

test('B-123 : remplacer sans version est refusé 400 ; un fichier vide aussi, le son reste intact', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  const sans = await m.app.inject({ method: 'PUT', url: `${m.base}/${s.cle}/fichier`, headers: { ...m.antor, 'content-type': 'application/octet-stream' }, payload: audio(900, 7) });
  assert.equal(sans.statusCode, 400, sans.body);
  const vide = await m.remplacer(m.antor, s.cle, s.version, Buffer.alloc(0));
  assert.ok(vide.statusCode >= 400 && vide.statusCode < 500, `vide : ${vide.statusCode}`);
  assert.equal((await m.lire(m.antor, s.cle)).json().taille, 400);
});

test('B-123 : un fichier d’exactement la limite remplace, un octet de plus répond 413 fichier_trop_lourd', async () => {
  const m = await monter();
  const admin = await (async () => {
    const res = await m.app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'compte=admin' });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  })();
  assert.equal((await m.app.inject({ method: 'PUT', url: '/api/instance/reglages', headers: admin, payload: { fichiersMaxMo: 1 } as object })).statusCode, 200);
  const s = await m.depose('Pluie', 'fond', 1);
  const MO = 1024 * 1024;
  const trop = await m.remplacer(m.antor, s.cle, s.version, audio(MO + 1, 8));
  assert.equal(trop.statusCode, 413, trop.body.slice(0, 200));
  assert.equal(trop.json().code, 'fichier_trop_lourd');
  assert.equal((await m.lire(m.antor, s.cle)).json().taille, 400);
  const juste = await m.remplacer(m.antor, s.cle, s.version, audio(MO, 8));
  assert.equal(juste.statusCode, 200, juste.body.slice(0, 200));
  assert.equal((await m.lire(m.antor, s.cle)).json().taille, MO);
});

test('B-123 : remplacer par les octets d’un autre son de la bibliothèque est un remplacement (200), jamais un 409 son_existant', async () => {
  const m = await monter();
  const a = await m.depose('Pluie', 'fond', 1);
  await m.depose('Vent', 'fond', 2);
  const r = await m.remplacer(m.antor, a.cle, a.version, audio(400, 2));
  assert.equal(r.statusCode, 200, r.body);
  assert.equal((await m.noms(m.antor)).length, 2);
});

test('B-123 : une joueuse ne remplace pas le fichier ; le son reste inchangé', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  assert.equal((await m.biblio(m.antor, s.cle, { visibilite: 'joueurs' })).statusCode, 200);
  const disque = fichiersSurDisque();
  const r = await m.remplacer(m.lea, s.cle, s.version, audio(900, 7));
  assert.ok(r.statusCode === 403 || r.statusCode === 404, `${r.statusCode}`);
  assert.equal((await m.lire(m.antor, s.cle)).json().taille, 400);
  assert.equal(fichiersSurDisque(), disque);
});

test('B-123 : un MJ d’un autre univers qui ne voit pas le son ne le remplace pas (introuvable)', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  const r = await m.remplacer(m.mira, s.cle, s.version, audio(900, 7));
  assert.equal(r.statusCode, 404, r.body);
  assert.equal((await m.lire(m.antor, s.cle)).json().taille, 400);
});

test('B-122 : remplacer le fichier garde les étiquettes propres et les Notes de la bibliothèque', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', 1);
  assert.equal((await m.biblio(m.antor, s.cle, { etiquettesPropres: ['météo'], notes: 'Mes notes' })).statusCode, 200);
  assert.equal((await m.remplacer(m.antor, s.cle, s.version, audio(900, 7))).statusCode, 200);
  const l = (await m.lire(m.antor, s.cle)).json();
  assert.deepEqual(l.etiquettesPropres, ['météo']);
  assert.equal(l.notes, 'Mes notes');
});
