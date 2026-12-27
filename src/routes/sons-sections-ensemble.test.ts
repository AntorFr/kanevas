// Ensemble tests of kanevas-sons-sections, written from the card (« Livre », exit criterion) and docs/parcours.md
// (B-131, B-132, B-133, P-32, P-34) without reading the diff: the sounds of a section through their doors,
// real routes, base and rights, stub mode (only the login is replaced).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-sections-ensemble-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');

type H = Record<string, string>;
type Entree = { son: { cle: string; nom: string } | null; manquant: { nom: string; description: string; ou: string } | null; libelle?: string | null; lecture?: string | null; gainDb?: number | null; boucle?: boolean | null; consigne?: string | null };
const audio = (n: number, graine: number) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};

// antor: GM of « Lame d'Ébène » and « Essai Kanka ». lea: player of « Lame d'Ébène », GM nowhere. mira: GM elsewhere.
async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor');
  const lea = await co('lea');
  const mira = await co('mira');
  const id = (nom: string) => (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get(nom) as { id: number }).id;
  const u = id("Lame d'Ébène");
  const k = id('Essai Kanka');
  const appel = (h: H, method: 'GET' | 'PUT' | 'POST' | 'DELETE' | 'PATCH', url: string, payload?: object) => app.inject({ method, url, headers: h, payload: payload as never });
  const fiche = async (type: string, titre: string, sections: { titre: string; joueursLisent: boolean }[], univers = u) => {
    const r = await appel(antor, 'POST', `/api/univers/${univers}/fiches`, { type, titre, sections });
    assert.equal(r.statusCode, 201, r.body);
    const f = (await appel(antor, 'GET', `/api/univers/${univers}/fiches/${r.json().id}`)).json();
    return { id: f.id as number, sections: (f.sections as { id: number }[]).map((s) => s.id) };
  };
  const depose = async (nom: string, graine: number, opts: { univers?: number; h?: H; visibilite?: string } = {}) => {
    const r = await app.inject({
      method: 'POST',
      url: `/api/univers/${opts.univers ?? u}/sons?nom=${encodeURIComponent(nom)}&type=fond&visibilite=${opts.visibilite ?? 'joueurs'}`,
      headers: { ...(opts.h ?? antor), 'content-type': 'application/octet-stream' },
      payload: audio(400, graine),
    });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { cle: string; version: number };
  };
  const poser = (h: H, f: { id: number; sections: number[] }, i: number, sons: object[], univers = u) =>
    appel(h, 'PUT', `/api/univers/${univers}/fiches/${f.id}/sections/${f.sections[i]}/sons`, { sons });
  const lire = async (h: H, f: { id: number }, univers = u) => {
    const r = await appel(h, 'GET', `/api/univers/${univers}/fiches/${f.id}`);
    assert.equal(r.statusCode, 200, r.body);
    return { corps: r.body, sections: r.json().sections as { id: number; titre: string; html: string; sons: Entree[] }[] };
  };
  const lignes = (sql: string, ...p: (string | number)[]) => (app.db.prepare(sql).get(...p) as { n: number }).n;
  return { app, antor, lea, mira, u, k, appel, fiche, depose, poser, lire, lignes };
}

// ---------- B-132 : la liste ordonnée d'une section ----------

test('B-132 nominal : le MJ pose un son, un son manquant et leurs réglages ; la fiche les rend dans l’ordre posé', async () => {
  const m = await monter();
  const pluie = await m.depose('Pluie', 1);
  const f = await m.fiche('lieu', 'Taverne', [{ titre: 'Ambiance', joueursLisent: true }]);
  const r = await m.poser(m.antor, f, 0, [
    { son: pluie.cle, libelle: 'Averse', lecture: 'musique', gainDb: -6, boucle: true, consigne: 'Dès que la porte claque' },
    { manquant: { nom: 'Violon', description: 'Un air triste', ou: 'Bibliothèque de Claire' } },
  ]);
  assert.equal(r.statusCode, 200, r.body);
  const { sections } = await m.lire(m.antor, f);
  const e = sections[0]!.sons;
  assert.equal(e.length, 2);
  assert.equal(e[0]!.son!.cle, pluie.cle);
  assert.equal(e[0]!.libelle, 'Averse');
  assert.equal(e[0]!.lecture, 'musique');
  assert.equal(e[0]!.gainDb, -6);
  assert.equal(e[0]!.boucle, true);
  assert.equal(e[0]!.consigne, 'Dès que la porte claque');
  assert.equal(e[1]!.son, null);
  assert.deepEqual(e[1]!.manquant, { nom: 'Violon', description: 'Un air triste', ou: 'Bibliothèque de Claire' });
});

test('B-132 ordre : poser la liste dans un autre ordre la remplace d’un bloc, sans ligne d’historique ni version de section changée', async () => {
  const m = await monter();
  const a = await m.depose('Alpha', 1);
  const b = await m.depose('Bravo', 2);
  const c = await m.depose('Charlie', 3);
  const f = await m.fiche('lieu', 'Ordre', [{ titre: 'S', joueursLisent: true }]);
  await m.poser(m.antor, f, 0, [{ son: a.cle }, { son: b.cle }, { son: c.cle }]);
  const histo = () => m.lignes('SELECT COUNT(*) n FROM historique');
  const avantHisto = histo();
  const avantVersion = m.lignes('SELECT version n FROM sections WHERE id = ?', f.sections[0]!);
  const r = await m.poser(m.antor, f, 0, [{ son: c.cle }, { son: a.cle }]);
  assert.equal(r.statusCode, 200, r.body);
  assert.deepEqual((await m.lire(m.antor, f)).sections[0]!.sons.map((x) => x.son!.nom), ['Charlie', 'Alpha']);
  assert.equal(m.lignes('SELECT COUNT(*) n FROM sections_sons'), 2);
  assert.equal(histo(), avantHisto);
  assert.equal(m.lignes('SELECT version n FROM sections WHERE id = ?', f.sections[0]!), avantVersion);
});

test('B-132 bords : 50 entrées passent, 51 sont refusées et l’ancienne liste reste ; liste vide vide la section', async () => {
  const m = await monter();
  const s = await m.depose('Vent', 1);
  const f = await m.fiche('lieu', 'Bords', [{ titre: 'S', joueursLisent: true }]);
  const manquants = (n: number) => Array.from({ length: n }, (_, i) => ({ manquant: { nom: `M${i}` } }));
  assert.equal((await m.poser(m.antor, f, 0, manquants(50))).statusCode, 200);
  assert.equal((await m.lire(m.antor, f)).sections[0]!.sons.length, 50);
  const trop = await m.poser(m.antor, f, 0, [{ son: s.cle }, ...manquants(50)]);
  assert.equal(trop.statusCode, 400, trop.body);
  assert.match(trop.body, /limite_sons/);
  assert.equal((await m.lire(m.antor, f)).sections[0]!.sons.length, 50);
  assert.equal((await m.poser(m.antor, f, 0, [])).statusCode, 200);
  assert.equal((await m.lire(m.antor, f)).sections[0]!.sons.length, 0);
});

test('B-132 bords : gain de −24 à +12 dB accepté, au-delà refusé et rien n’est écrit', async () => {
  const m = await monter();
  const s = await m.depose('Vent', 1);
  const f = await m.fiche('lieu', 'Gain', [{ titre: 'S', joueursLisent: true }]);
  for (const g of [-24, 12, 0]) assert.equal((await m.poser(m.antor, f, 0, [{ son: s.cle, gainDb: g }])).statusCode, 200, `gain ${g}`);
  for (const g of [-24.5, 12.5, 40]) {
    const r = await m.poser(m.antor, f, 0, [{ son: s.cle, gainDb: g }, { manquant: { nom: 'Reste' } }]);
    assert.equal(r.statusCode, 400, `gain ${g} : ${r.body}`);
  }
  const e = (await m.lire(m.antor, f)).sections[0]!.sons;
  assert.equal(e.length, 1);
  assert.equal(e[0]!.gainDb, 0);
});

test('B-132 bords : la consigne tient 500 caractères, 501 sont refusés', async () => {
  const m = await monter();
  const s = await m.depose('Vent', 1);
  const f = await m.fiche('lieu', 'Consigne', [{ titre: 'S', joueursLisent: true }]);
  assert.equal((await m.poser(m.antor, f, 0, [{ son: s.cle, consigne: 'x'.repeat(500) }])).statusCode, 200);
  assert.equal((await m.poser(m.antor, f, 0, [{ son: s.cle, consigne: 'x'.repeat(501) }])).statusCode, 400);
  assert.equal((await m.lire(m.antor, f)).sections[0]!.sons[0]!.consigne, 'x'.repeat(500));
});

test('B-132 échec : une liste qui contient une clé inconnue est refusée en entier, l’ancienne liste reste', async () => {
  const m = await monter();
  const a = await m.depose('Alpha', 1);
  const f = await m.fiche('lieu', 'Echec', [{ titre: 'S', joueursLisent: true }]);
  await m.poser(m.antor, f, 0, [{ son: a.cle }]);
  const r = await m.poser(m.antor, f, 0, [{ manquant: { nom: 'Nouveau' } }, { son: 'cle-inconnue-xyz' }]);
  assert.equal(r.statusCode, 404, r.body);
  assert.deepEqual((await m.lire(m.antor, f)).sections[0]!.sons.map((x) => x.son?.nom), ['Alpha']);
});

test('B-132 un scénario a une section par scène : chacune porte sa liste', async () => {
  const m = await monter();
  const a = await m.depose('Alpha', 1);
  const b = await m.depose('Bravo', 2);
  const f = await m.fiche('aventure', 'Les Ombres', [
    { titre: 'Scène 1', joueursLisent: true },
    { titre: 'Scène 2', joueursLisent: true },
  ]);
  assert.equal((await m.poser(m.antor, f, 0, [{ son: a.cle }])).statusCode, 200);
  assert.equal((await m.poser(m.antor, f, 1, [{ son: b.cle }])).statusCode, 200);
  const { sections } = await m.lire(m.antor, f);
  assert.deepEqual(sections.map((s) => [s.titre, s.sons.map((x) => x.son!.nom)]), [['Scène 1', ['Alpha']], ['Scène 2', ['Bravo']]]);
});

test('B-132 « Placer le son » : l’entrée manquante est remplacée par un son choisi, avec son libellé, ses réglages et sa place', async () => {
  const m = await monter();
  const a = await m.depose('Alpha', 1);
  const orage = await m.depose('Orage', 2);
  const f = await m.fiche('lieu', 'Placer', [{ titre: 'S', joueursLisent: true }]);
  await m.poser(m.antor, f, 0, [{ son: a.cle }, { manquant: { nom: 'Tonnerre', description: 'Grave', ou: 'Quelque part' }, libelle: 'Coup', lecture: 'bruitage', gainDb: 3, boucle: false, consigne: 'Au signal' }]);
  const r = await m.poser(m.antor, f, 0, [{ son: a.cle }, { son: orage.cle, libelle: 'Coup', lecture: 'bruitage', gainDb: 3, boucle: false, consigne: 'Au signal' }]);
  assert.equal(r.statusCode, 200, r.body);
  const e = (await m.lire(m.antor, f)).sections[0]!.sons;
  assert.deepEqual(e.map((x) => x.son?.nom), ['Alpha', 'Orage']);
  assert.equal(e[1]!.manquant, null);
  assert.equal(e[1]!.libelle, 'Coup');
  assert.equal(e[1]!.gainDb, 3);
  assert.equal(e[1]!.consigne, 'Au signal');
});

// ---------- B-132 / P-34 : deux gardes, le joueur ne voit que ce qu'il lit ----------

test('B-132 deux sections portant le même son dont l’une est cachée : le joueur reçoit une seule entrée, sans trace de la cachée', async () => {
  const m = await monter();
  const s = await m.depose('Orage', 1);
  const f = await m.fiche('lieu', 'Deux', [
    { titre: 'Ouverte', joueursLisent: true },
    { titre: 'Réservée', joueursLisent: false },
  ]);
  await m.poser(m.antor, f, 0, [{ son: s.cle }]);
  await m.poser(m.antor, f, 1, [{ son: s.cle }]);
  const lea = await m.lire(m.lea, f);
  assert.deepEqual(lea.sections.map((x) => x.titre), ['Ouverte']);
  assert.equal(lea.sections.reduce((n, x) => n + x.sons.length, 0), 1);
  assert.ok(!lea.corps.includes('Réservée'));
  assert.deepEqual((await m.lire(m.antor, f)).sections.map((x) => x.sons.length), [1, 1]);
});

test('B-132 exclusion : un son MJ seul d’une section ouverte, un son manquant et le nom d’un son caché ne sortent pas chez le joueur ; aucun bloc vide', async () => {
  const m = await monter();
  const ouvert = await m.depose('Public', 1);
  const prive = await m.depose('SecretDuMJ', 2, { visibilite: 'mj' });
  const f = await m.fiche('lieu', 'Gardes', [
    { titre: 'Seul le MJ', joueursLisent: true },
    { titre: 'Mixte', joueursLisent: true },
  ]);
  await m.poser(m.antor, f, 0, [{ son: prive.cle }, { manquant: { nom: 'Introuvable', description: 'Desc cachée', ou: 'Où cachée' } }]);
  await m.poser(m.antor, f, 1, [{ son: prive.cle, libelle: 'LibelleSecret' }, { son: ouvert.cle }, { manquant: { nom: 'Introuvable' } }]);
  const lea = await m.lire(m.lea, f);
  assert.deepEqual(lea.sections.map((x) => x.sons.map((e) => e.son?.nom)), [[], ['Public']]);
  for (const mot of ['SecretDuMJ', prive.cle, 'Introuvable', 'Desc cachée', 'Où cachée', 'LibelleSecret']) assert.ok(!lea.corps.includes(mot), mot);
  const mj = await m.lire(m.antor, f);
  assert.deepEqual(mj.sections.map((x) => x.sons.length), [2, 3]);
});

test('B-132 un joueur ne pose aucune liste : refusé, rien n’est écrit', async () => {
  const m = await monter();
  const s = await m.depose('Vent', 1);
  const f = await m.fiche('lieu', 'Droits', [{ titre: 'S', joueursLisent: true }]);
  const r = await m.poser(m.lea, f, 0, [{ son: s.cle }]);
  assert.ok([403, 404].includes(r.statusCode), r.body);
  const etranger = await m.poser(m.mira, f, 0, [{ son: s.cle }]);
  assert.ok([403, 404].includes(etranger.statusCode), etranger.body);
  assert.equal(m.lignes('SELECT COUNT(*) n FROM sections_sons'), 0);
});

// ---------- B-132 : le son retiré laisse un son manquant ----------

test('B-131/B-132 le son retiré de l’univers laisse chez le MJ un son manquant sous son nom et chez le joueur rien', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  const f = await m.fiche('lieu', 'Retrait', [{ titre: 'S', joueursLisent: true }]);
  await m.poser(m.antor, f, 0, [{ son: s.cle }]);
  const url = `/api/univers/${m.u}/sons/${s.cle}`;
  const premier = await m.appel(m.antor, 'DELETE', url);
  assert.equal(premier.statusCode, 409, premier.body);
  assert.match(premier.body, /son_utilise/);
  assert.deepEqual((premier.json().sections as { sectionId: number }[]).map((x) => x.sectionId), [f.sections[0]]);
  assert.equal((await m.appel(m.antor, 'DELETE', url, { vu: [f.sections[0]] })).statusCode, 204);
  const mj = (await m.lire(m.antor, f)).sections[0]!.sons;
  assert.equal(mj.length, 1);
  assert.equal(mj[0]!.son, null);
  assert.equal(mj[0]!.manquant!.nom, 'Pluie');
  const lea = await m.lire(m.lea, f);
  assert.equal(lea.sections[0]!.sons.length, 0);
  assert.ok(!lea.corps.includes('Pluie'));
});

test('B-131 bords : le retrait d’un son placé avec une liste « vu » incomplète est refusé, un son non placé part sans question', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  const libre = await m.depose('Libre', 2);
  const f = await m.fiche('lieu', 'Vu', [{ titre: 'A', joueursLisent: true }, { titre: 'B', joueursLisent: false }]);
  await m.poser(m.antor, f, 0, [{ son: s.cle }]);
  await m.poser(m.antor, f, 1, [{ son: s.cle }]);
  const u = `/api/univers/${m.u}/sons/${s.cle}`;
  assert.equal((await m.appel(m.antor, 'DELETE', u, { vu: [f.sections[0]] })).statusCode, 409);
  assert.equal((await m.appel(m.antor, 'GET', u)).statusCode, 200);
  assert.equal((await m.appel(m.antor, 'DELETE', `/api/univers/${m.u}/sons/${libre.cle}`)).statusCode, 204);
  assert.equal((await m.appel(m.antor, 'DELETE', u, { vu: f.sections })).statusCode, 204);
});

// ---------- B-132 : poser un son de la globale ----------

test('B-132 poser un son de la globale que l’univers ne tient pas l’importe « MJ seul », sans étiquette propre, Notes vides, dans le même appel', async () => {
  const m = await monter();
  const g = await m.depose('Globale', 1, { univers: m.k });
  const f = await m.fiche('lieu', 'Import', [{ titre: 'S', joueursLisent: true }]);
  assert.equal(m.lignes('SELECT COUNT(*) n FROM sons_bibliotheques WHERE univers_id = ?', m.u), 0);
  const r = await m.poser(m.antor, f, 0, [{ son: g.cle }]);
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().sons[0].son.cle, g.cle);
  const d = (await m.appel(m.antor, 'GET', `/api/univers/${m.u}/sons/${g.cle}`)).json();
  assert.equal(d.visibilite, 'mj');
  assert.equal(d.notes, '');
  assert.deepEqual(d.etiquettesPropres ?? [], Array.isArray(d.etiquettesPropres) ? [] : {});
  assert.equal(m.lignes('SELECT COUNT(*) n FROM sons_bibliotheques WHERE univers_id = ?', m.u), 1);
  // le joueur ne voit ni l'entrée ni le son dans la bibliothèque de l'univers
  assert.equal((await m.lire(m.lea, f)).sections[0]!.sons.length, 0);
  assert.equal((await m.appel(m.lea, 'GET', `/api/univers/${m.u}/sons/${g.cle}`)).statusCode, 404);
});

test('B-132 exclusion : une clé inconnue et un son invisible répondent exactement la même chose', async () => {
  const m = await monter();
  const f = await m.fiche('lieu', 'Introuvable', [{ titre: 'S', joueursLisent: true }]);
  const miraU = (m.app.db.prepare("SELECT m.univers_id id FROM membres m JOIN comptes c ON c.id = m.compte_id WHERE c.username = 'mira' AND m.role = 'mj' AND m.univers_id NOT IN (SELECT univers_id FROM membres x JOIN comptes d ON d.id = x.compte_id WHERE d.username = 'antor')").get() as { id: number }).id;
  const p = await m.depose('Prive', 7, { univers: miraU, h: m.mira });
  const pr = await m.appel(m.mira, 'PATCH', `/api/univers/${miraU}/sons/${p.cle}`, { version: p.version, prive: true });
  assert.equal(pr.statusCode, 200, pr.body);
  const invisible = await m.poser(m.antor, f, 0, [{ son: p.cle }]);
  const inconnue = await m.poser(m.antor, f, 0, [{ son: 'cle-inconnue-xyz' }]);
  assert.equal(invisible.statusCode, 404, invisible.body);
  assert.equal(inconnue.statusCode, 404, inconnue.body);
  assert.equal(invisible.body, inconnue.body);
  assert.equal(m.lignes('SELECT COUNT(*) n FROM sons_bibliotheques WHERE univers_id = ?', m.u), 0);
});

// ---------- B-133 : son:cle:K dans le texte ----------

test('B-133 son:cle:K rend un bouton de lecture à qui lit le son ; à qui ne le lit pas, ce que montre un lien de fichier caché, comme une clé inconnue', async () => {
  const m = await monter();
  const ouvert = await m.depose('Orage', 1);
  const ferme = await m.depose('Secret', 2, { visibilite: 'mj' });
  const f = await m.fiche('lieu', 'Texte', [{ titre: 'S', joueursLisent: true }]);
  const texte = `Écoute son:cle:${ouvert.cle} puis son:cle:${ferme.cle} puis son:cle:inconnue-xyz.`;
  const w = await m.appel(m.antor, 'PUT', `/api/univers/${m.u}/fiches/${f.id}/sections/${f.sections[0]}/contenu`, { contenu: texte, version: 1 });
  assert.equal(w.statusCode, 200, w.body);
  const lea = (await m.lire(m.lea, f)).sections[0]!.html;
  assert.equal(lea.split('<button').length - 1, 1, lea);
  assert.ok(lea.includes(`data-son="${ouvert.cle}"`), lea);
  assert.ok(!lea.includes(ferme.cle), 'la clé d’un son fermé ne sort pas');
  assert.equal(lea.split('Fichier réservé au MJ.').length - 1, 2, lea);
  const mj = (await m.lire(m.antor, f)).sections[0]!.html;
  assert.equal(mj.split('<button').length - 1, 2, mj);
});

test('B-133 bords : dans un bloc de code ou un lien, son:cle:K n’est pas un bouton', async () => {
  const m = await monter();
  const s = await m.depose('Orage', 1);
  const f = await m.fiche('lieu', 'Code', [{ titre: 'S', joueursLisent: true }]);
  const texte = `\`son:cle:${s.cle}\`\n\n[son:cle:${s.cle}](https://exemple.org)`;
  const w = await m.appel(m.antor, 'PUT', `/api/univers/${m.u}/fiches/${f.id}/sections/${f.sections[0]}/contenu`, { contenu: texte, version: 1 });
  assert.equal(w.statusCode, 200, w.body);
  const html = (await m.lire(m.antor, f)).sections[0]!.html;
  assert.equal(html.split('<button').length - 1, 0, html);
  assert.ok(html.includes(`son:cle:${s.cle}`));
});

// ---------- B-133 : « Utilisé dans » ----------

test('B-133 « Utilisé dans » ne liste que les sections que le lecteur lit, jamais le compte des autres', async () => {
  const m = await monter();
  const s = await m.depose('Foule', 1);
  const f = await m.fiche('lieu', 'Utilise', [{ titre: 'Visible', joueursLisent: true }, { titre: 'Interdite', joueursLisent: false }]);
  await m.poser(m.antor, f, 0, [{ son: s.cle }]);
  await m.poser(m.antor, f, 1, [{ son: s.cle }]);
  const lea = await m.appel(m.lea, 'GET', `/api/univers/${m.u}/sons/${s.cle}`);
  assert.equal(lea.statusCode, 200, lea.body);
  assert.deepEqual(lea.json().utilisations.map((x: { sectionTitre: string }) => x.sectionTitre), ['Visible']);
  assert.ok(!lea.body.includes('Interdite'));
  assert.ok(!/total|compte|nombre/i.test(Object.keys(lea.json()).join(',')), Object.keys(lea.json()).join(','));
  const mj = await m.appel(m.antor, 'GET', `/api/univers/${m.u}/sons/${s.cle}`);
  assert.deepEqual(mj.json().utilisations.map((x: { sectionTitre: string }) => x.sectionTitre).sort(), ['Interdite', 'Visible']);
});

test('B-133 bords : 50 utilisations par page, la 51e à la page suivante ; un son placé nulle part n’en a aucune', async () => {
  const m = await monter();
  const s = await m.depose('Foule', 1);
  const libre = await m.depose('Libre', 2);
  const fiches = [];
  for (let k = 0; k < 6; k++) fiches.push(await m.fiche('lieu', `Pages${k}`, Array.from({ length: k < 5 ? 10 : 1 }, (_, i) => ({ titre: `S${k}${i}`, joueursLisent: true }))));
  for (const f of fiches) for (let i = 0; i < f.sections.length; i++) assert.equal((await m.poser(m.antor, f, i, [{ son: s.cle }])).statusCode, 200);
  const p1 = (await m.appel(m.lea, 'GET', `/api/univers/${m.u}/sons/${s.cle}`)).json();
  const p2 = (await m.appel(m.lea, 'GET', `/api/univers/${m.u}/sons/${s.cle}?page=2`)).json();
  assert.equal(p1.utilisations.length, 50);
  assert.equal(p1.suivante, true);
  assert.equal(p2.utilisations.length, 1);
  assert.equal(p2.suivante, false);
  assert.equal((await m.appel(m.antor, 'GET', `/api/univers/${m.u}/sons/${libre.cle}`)).json().utilisations.length, 0);
});

// ---------- suppression : les lignes partent avec la section, la fiche, l'univers ----------

test('la suppression d’une fiche retire les lignes de ses sections', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  const f = await m.fiche('lieu', 'A supprimer', [{ titre: 'A', joueursLisent: true }, { titre: 'B', joueursLisent: true }]);
  await m.poser(m.antor, f, 0, [{ son: s.cle }, { manquant: { nom: 'X' } }]);
  await m.poser(m.antor, f, 1, [{ son: s.cle }]);
  assert.equal(m.lignes('SELECT COUNT(*) n FROM sections_sons'), 3);
  const r = await m.appel(m.antor, 'DELETE', `/api/univers/${m.u}/fiches/${f.id}`);
  assert.ok([200, 204].includes(r.statusCode), r.body);
  assert.equal(m.lignes('SELECT COUNT(*) n FROM sections_sons'), 0);
});
