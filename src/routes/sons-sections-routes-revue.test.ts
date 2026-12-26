// Review of kanevas-sons-sections-routes, written from the exit criterion: the sounds of a section through `inject`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-sections-routes-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');
const { creerFiche } = await import('../services/fiches.js');
const { rendreMarkdown } = await import('../services/markdown.js');

type H = Record<string, string>;
const audio = (n: number, graine = 1) => {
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
  const antor = await co('antor');
  const mira = await co('mira');
  const lea = await co('lea');
  const id = (nom: string) => (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get(nom) as { id: number }).id;
  const lame = id("Lame d'Ébène");
  const essai = id('Essai Kanka');
  const compte = (n: string) => (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get(n) as { id: number }).id;
  const role = app.db.prepare('SELECT role FROM membres WHERE univers_id = ? AND compte_id = ?').get(lame, compte('lea')) as { role: string } | undefined;
  assert.equal(role?.role, 'joueur', 'lea est joueuse de Lame d’Ébène');
  const fiche = creerFiche(app.db, compte('antor'), lame, {
    type: 'lieu',
    titre: 'Taverne revue',
    sections: [
      { titre: 'Ouverte', joueursLisent: true },
      { titre: 'Cachée', joueursLisent: false },
    ],
  });
  const ids = (app.db.prepare('SELECT id FROM sections WHERE fiche_id = ? ORDER BY ordre').all(fiche.id) as { id: number }[]).map((r) => r.id);
  const json = (h: H, method: 'PUT' | 'DELETE' | 'PATCH' | 'POST', url: string, payload?: object) => app.inject({ method, url, headers: h, payload: payload as never });
  const get = (h: H, url: string) => app.inject({ method: 'GET', url, headers: h });
  const deposer = async (univers: number, nom: string, graine = 1, visibilite = 'joueurs') => {
    const r = await app.inject({ method: 'POST', url: `/api/univers/${univers}/sons?nom=${encodeURIComponent(nom)}&type=fond&visibilite=${visibilite}`, headers: { ...antor, 'content-type': 'application/octet-stream' }, payload: audio(2000, graine) });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { cle: string; version: number };
  };
  const url = (s: number) => `/api/univers/${lame}/fiches/${fiche.id}/sections/${s}/sons`;
  return { app, antor, mira, lea, lame, essai, fiche, ids, json, get, deposer, url };
}

test('deux sections portant le même son, une cachée : le joueur lit la fiche et reçoit une seule entrée, sans trace de l’autre ; la version ne bouge pas', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Orage');
  const avant = m.app.db.prepare('SELECT id, version, modifie_le FROM sections WHERE fiche_id = ? ORDER BY ordre').all(m.fiche.id);
  for (const sec of m.ids) {
    const r = await m.json(m.antor, 'PUT', m.url(sec), { sons: [{ son: s.cle, libelle: 'Fond' }] });
    assert.equal(r.statusCode, 200, r.body);
    assert.equal(r.json().sons.length, 1);
  }
  assert.deepEqual(m.app.db.prepare('SELECT id, version, modifie_le FROM sections WHERE fiche_id = ? ORDER BY ordre').all(m.fiche.id), avant);
  const f = await m.get(m.lea, `/api/univers/${m.lame}/fiches/${m.fiche.id}`);
  assert.equal(f.statusCode, 200, f.body);
  const secs = f.json().sections as { id: number; titre: string; sons: { son: { cle: string } }[] }[];
  assert.deepEqual(secs.map((x) => x.titre), ['Ouverte']);
  assert.equal(secs[0]!.sons.length, 1);
  assert.equal(secs[0]!.sons[0]!.son.cle, s.cle);
  assert.ok(!f.body.includes('Cachée'));
  const mj = await m.get(m.antor, `/api/univers/${m.lame}/fiches/${m.fiche.id}`);
  assert.deepEqual((mj.json().sections as { sons: unknown[] }[]).map((x) => x.sons.length), [1, 1]);
});

test('un son de la globale posé par le MJ : import « MJ seul » et liste dans une seule réponse ; clé inconnue et son invisible : même 404', async () => {
  const m = await monter();
  const g = await m.deposer(m.essai, 'Globale');
  const avant = (m.app.db.prepare('SELECT COUNT(*) n FROM sons_bibliotheques WHERE univers_id = ?').get(m.lame) as { n: number }).n;
  const r = await m.json(m.antor, 'PUT', m.url(m.ids[0]!), { sons: [{ son: g.cle }] });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().sons[0].son.cle, g.cle);
  const ligne = m.app.db.prepare('SELECT visibilite FROM sons_bibliotheques WHERE univers_id = ?  ORDER BY rowid DESC').get(m.lame) as { visibilite: string };
  assert.equal(ligne.visibilite, 'mj');
  assert.equal((m.app.db.prepare('SELECT COUNT(*) n FROM sons_bibliotheques WHERE univers_id = ?').get(m.lame) as { n: number }).n, avant + 1);
  // a sound mira's universe holds privately: invisible to antor
  const mi = (m.app.db.prepare('SELECT id FROM univers WHERE nom = ?').get('Les Landes grises') as { id: number }).id;
  const p = await m.app.inject({ method: 'POST', url: `/api/univers/${mi}/sons?nom=Prive&type=fond`, headers: { ...m.mira, 'content-type': 'application/octet-stream' }, payload: audio(2000, 7) });
  assert.equal(p.statusCode, 200, p.body);
  const priv = p.json().cle as string;
  const pr = await m.json(m.mira, 'PATCH', `/api/univers/${mi}/sons/${priv}`, { version: p.json().version, prive: true });
  assert.equal(pr.statusCode, 200, pr.body);
  const a = await m.json(m.antor, 'PUT', m.url(m.ids[1]!), { sons: [{ son: priv }] });
  const b = await m.json(m.antor, 'PUT', m.url(m.ids[1]!), { sons: [{ son: 'cle-inconnue-xyz' }] });
  assert.equal(a.statusCode, 404, a.body);
  assert.equal(b.statusCode, 404, b.body);
  assert.equal(a.body, b.body);
});

test('un joueur qui envoie une liste est refusé comme pour un texte ; entrée mal formée : invalide avec champ', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Vent');
  const texte = await m.json(m.lea, 'PUT', `/api/univers/${m.lame}/fiches/${m.fiche.id}/sections/${m.ids[0]}/contenu`, { contenu: 'x', version: 1 });
  const liste = await m.json(m.lea, 'PUT', m.url(m.ids[0]!), { sons: [{ son: s.cle }] });
  assert.ok([403, 404].includes(texte.statusCode));
  assert.equal(liste.statusCode, texte.statusCode, liste.body);
  const cachee = await m.json(m.lea, 'PUT', m.url(m.ids[1]!), { sons: [{ son: s.cle }] });
  assert.equal(cachee.statusCode, 404, cachee.body);
  assert.equal((m.app.db.prepare('SELECT COUNT(*) n FROM sections_sons').get() as { n: number }).n, 0);
  const sans = await m.json(m.antor, 'PUT', m.url(m.ids[0]!), {});
  assert.equal(sans.statusCode, 400, sans.body);
  assert.equal(sans.json().champ, 'sons');
  const deux = await m.json(m.antor, 'PUT', m.url(m.ids[0]!), { sons: [{ son: s.cle, manquant: { nom: 'x' } }] });
  assert.equal(deux.statusCode, 400, deux.body);
  const autre = await m.json(m.antor, 'PUT', `/api/univers/${m.lame}/fiches/${m.fiche.id + 999}/sections/${m.ids[0]}/sons`, { sons: [] });
  assert.equal(autre.statusCode, 404);
});

test('DELETE d’un son placé : 409 son_utilise avec les sections, puis succès avec un vu complet ; vu mal formé : invalide', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Pluie');
  for (const sec of m.ids) await m.json(m.antor, 'PUT', m.url(sec), { sons: [{ son: s.cle }] });
  const u = `/api/univers/${m.lame}/sons/${s.cle}`;
  const r1 = await m.json(m.antor, 'DELETE', u);
  assert.equal(r1.statusCode, 409, r1.body);
  assert.equal(r1.json().code ?? r1.json().detail, 'son_utilise');
  assert.deepEqual((r1.json().sections as { sectionId: number }[]).map((x) => x.sectionId).sort(), [...m.ids].sort());
  const part = await m.json(m.antor, 'DELETE', u, { vu: [m.ids[0]] });
  assert.equal(part.statusCode, 409, part.body);
  const mauvais = await m.json(m.antor, 'DELETE', u, { vu: 'x' });
  assert.equal(mauvais.statusCode, 400, mauvais.body);
  assert.equal(mauvais.json().champ, 'vu');
  const ok = await m.json(m.antor, 'DELETE', u, { vu: m.ids });
  assert.equal(ok.statusCode, 204, ok.body);
  assert.equal((await m.get(m.antor, u)).statusCode, 404);
  const mj = await m.get(m.antor, `/api/univers/${m.lame}/fiches/${m.fiche.id}`);
  const e = mj.json().sections[0].sons[0];
  assert.equal(e.son, null);
  assert.equal(e.manquant.nom, 'Pluie');
});

test('GET …/sons/:cle : utilisations des seules sections lues, 50 par page, jamais un total', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Foule');
  await m.json(m.antor, 'PUT', m.url(m.ids[0]!), { sons: [{ son: s.cle }] });
  await m.json(m.antor, 'PUT', m.url(m.ids[1]!), { sons: [{ son: s.cle }] });
  const j = await m.get(m.lea, `/api/univers/${m.lame}/sons/${s.cle}`);
  assert.equal(j.statusCode, 200, j.body);
  assert.deepEqual(j.json().utilisations.map((x: { sectionTitre: string }) => x.sectionTitre), ['Ouverte']);
  assert.ok(!j.body.includes('Cachée'));
  assert.equal(j.json().suivante, false);
  // 60 sections used by the same sound, six sheets of ten
  const antorId = (m.app.db.prepare('SELECT id FROM comptes WHERE username = ?').get('antor') as { id: number }).id;
  for (let k = 0; k < 6; k++) {
    const f2 = creerFiche(m.app.db, antorId, m.lame, {
      type: 'lieu',
      titre: `Grande ${k}`,
      sections: Array.from({ length: 10 }, (_, i) => ({ titre: `S${k}${i}`, joueursLisent: true })),
    });
    const sids = (m.app.db.prepare('SELECT id FROM sections WHERE fiche_id = ? ORDER BY ordre').all(f2.id) as { id: number }[]).map((r) => r.id);
    for (const sid of sids) assert.equal((await m.json(m.antor, 'PUT', `/api/univers/${m.lame}/fiches/${f2.id}/sections/${sid}/sons`, { sons: [{ son: s.cle }] })).statusCode, 200);
  }
  const p1 = (await m.get(m.antor, `/api/univers/${m.lame}/sons/${s.cle}`)).json();
  const p2 = (await m.get(m.antor, `/api/univers/${m.lame}/sons/${s.cle}?page=2`)).json();
  assert.equal(p1.utilisations.length, 50);
  assert.equal(p1.suivante, true);
  assert.equal(p2.utilisations.length, 12);
  assert.equal(p2.suivante, false);
  assert.equal(p2.page, 2);
  const ids = new Set([...p1.utilisations, ...p2.utilisations].map((x: { sectionId: number }) => x.sectionId));
  assert.equal(ids.size, 62);
  assert.ok(!('total' in p1) && !('total' in j.json()));
  const bad = await m.get(m.antor, `/api/univers/${m.lame}/sons/${s.cle}?page=abc`);
  assert.equal(bad.statusCode, 200, bad.body);
  assert.equal(bad.json().page, 1);
});

test('son:cle:K rend le bouton à qui lit le son, le rendu d’un fichier caché sinon ; code, lien et sans résolveur : inchangés', async () => {
  const m = await monter();
  const ouvert = await m.deposer(m.lame, 'Orage <b>', 1);
  const mjseul = await m.deposer(m.lame, 'Secret', 2, 'mj');
  const texte = `Écoute son:cle:${ouvert.cle} et son:cle:${mjseul.cle} et son:cle:inconnu-xyz.\n\n\`son:cle:${ouvert.cle}\`\n\n[son:cle:${ouvert.cle}](https://exemple.org)\n\n    son:cle:${ouvert.cle}`;
  const ecrit = await m.json(m.antor, 'PUT', `/api/univers/${m.lame}/fiches/${m.fiche.id}/sections/${m.ids[0]}/contenu`, { contenu: texte, version: (m.app.db.prepare('SELECT version FROM sections WHERE id = ?').get(m.ids[0]) as { version: number }).version });
  assert.equal(ecrit.statusCode, 200, ecrit.body);
  const bouton = `<button type="button" class="son-lecture" data-son="${ouvert.cle}" data-nom="Orage &lt;b&gt;" aria-pressed="false">Orage &lt;b&gt;</button>`;
  const lire = async (h: H) => ((await m.get(h, `/api/univers/${m.lame}/fiches/${m.fiche.id}`)).json().sections[0] as { html: string; contenu?: string });
  const joueur = await lire(m.lea);
  assert.ok(joueur.html.includes(bouton), joueur.html);
  assert.ok(!joueur.html.includes('Secret'));
  assert.ok(!joueur.html.includes(mjseul.cle), 'la clé du son MJ seul ne sort pas');
  assert.equal(joueur.contenu, undefined);
  assert.ok(joueur.html.includes(`<code>son:cle:${ouvert.cle}</code>`), 'dans un code : inchangé');
  assert.equal(joueur.html.split('class="son-lecture"').length - 1, 1, 'ni dans le code, ni dans le lien');
  const reserves = joueur.html.split('Fichier réservé au MJ.').length - 1;
  assert.equal(reserves, 2, 'son MJ seul et clé inconnue : même rendu');
  const mj = await lire(m.antor);
  assert.ok(mj.html.includes(bouton));
  assert.equal(mj.html.split('class="son-lecture"').length - 1, 2, 'le MJ lit les deux sons');
  // sans résolveur : tel quel
  assert.ok(rendreMarkdown(`son:cle:${ouvert.cle}`, { nature: 'section' }).includes(`son:cle:${ouvert.cle}`));
});
