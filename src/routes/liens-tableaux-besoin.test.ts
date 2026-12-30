// Tests of kanevas-tableau-liens-moteur, written from the exit criterion (AD-tableau-liens-1, B-32, B-33, B-36, AD-100,
// AD-116). By the routes: one form per section, in the first cell of a Nom / Rôle / Lieu table. Literal expectations.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterInstance, semerMondeApi, JETON_BOUCHON } = await import('./monde-routes-instance.js');
const { creerFiche } = await import('../services/fiches.js');
const { ajouterSection, changerAudience } = await import('../services/sections.js');
const { creerJeton } = await import('../services/jetons.js');
const { catalogueDe } = await import('../services/assistant/catalogue.js');

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const connecter = async (compte: string) => {
    const res = await app.inject({
      method: 'POST', url: '/connexion-bouchon',
      headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}`,
    });
    const c = res.cookies.find((x) => x.name === 'kanevas_session');
    assert.ok(c);
    return { cookie: `kanevas_session=${c.value}` };
  };
  const antor = await connecter('antor');
  const lea = await connecter('lea');
  const idDe = (u: string) => (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get(u) as { id: number }).id;
  const u = (app.db.prepare("SELECT id FROM univers WHERE nom = 'Essai Kanka'").get() as { id: number }).id;

  // The target: a sheet of the GM only (Léa has no right on it), with an origin key.
  const cible = (cle: string, titre: string) => {
    const f = creerFiche(app.db, idDe('antor'), u, { type: 'faction', titre });
    ajouterSection(app.db, idDe('antor'), u, f.id, { titre: 'Secret' });
    app.db.prepare('UPDATE fiches SET cle = ? WHERE id = ?').run(cle, f.id);
    return f.id;
  };
  const source = () => {
    const f = creerFiche(app.db, idDe('antor'), u, { type: 'lieu', titre: 'Equipage' });
    const s = ajouterSection(app.db, idDe('antor'), u, f.id, { titre: 'Table' });
    changerAudience(app.db, idDe('antor'), u, f.id, s.id, { joueursLisent: true });
    return { fiche: f.id, section: s.id };
  };
  const ligne = (sid: number) =>
    app.db.prepare('SELECT contenu, version, modifie_le FROM sections WHERE id = ?').get(sid) as
      { contenu: string; version: number; modifie_le: string };
  const ecrire = async (s: { fiche: number; section: number }, contenu: string) => {
    const r = await app.inject({
      method: 'PUT', url: `/api/univers/${u}/fiches/${s.fiche}/sections/${s.section}/contenu`, headers: antor,
      payload: { contenu, version: ligne(s.section).version },
    });
    assert.equal(r.statusCode, 200, r.body);
  };
  const lire = async (h: Record<string, string>, fid: number) => {
    const r = await app.inject({ method: 'GET', url: `/api/univers/${u}/fiches/${fid}`, headers: h });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { sections: { titre: string; html: string }[]; mentions: { titre: string }[] };
  };
  const html = async (h: Record<string, string>, fid: number, titre = 'Table') =>
    (await lire(h, fid)).sections.find((s) => s.titre === titre)!.html;
  const api = async (compte: string, fid: number) => {
    const jeton = creerJeton(app.db, idDe(compte), { nom: 'L', dureeJours: 30, acces: { tous: true, niveauTous: 'lecture' } } as never, app.horloge());
    const r = await app.inject({ method: 'GET', url: `/api/v1/univers/${u}/fiches/id/${fid}`, headers: { authorization: `Bearer ${jeton.valeur}` } });
    assert.equal(r.statusCode, 200, r.body);
    return (r.json().sections as { titre: string; contenu: string; empreinte: string }[]).find((s) => s.titre === 'Table')!;
  };
  const assistant = async (compte: string, fid: number) => {
    const cat = catalogueDe(app.db, idDe(compte), u) as unknown as { outils?: unknown };
    const o = ((cat.outils ?? cat) as { nom: string; executer: (a: unknown) => unknown }[]).find((x) => x.nom === 'lire_fiche')!;
    return JSON.stringify(await o.executer({ fiche: fid }));
  };
  const importer = async (cle: string, contenu: string) => {
    const r = await app.inject({
      method: 'PUT', url: `/api/import/v1/univers/${u}/fiches/${cle}`, headers: { authorization: `Bearer ${JETON_BOUCHON}` },
      payload: { type: 'lieu', titre: 'Equipage importé', sections: [{ cle: 'table', titre: 'Table', contenu, joueursLisent: true }] },
    });
    assert.equal(r.statusCode, 200, r.body);
    const j = r.json() as { id: number; etat: string };
    const section = (app.db.prepare('SELECT id FROM sections WHERE fiche_id = ?').get(j.id) as { id: number }).id;
    return { fiche: j.id, section, etat: j.etat };
  };
  return { app, antor, lea, u, cible, source, ligne, ecrire, lire, html, api, assistant, importer };
}

type Monde = Awaited<ReturnType<typeof monter>>;

const table = (premiere: string) => `| Nom | Rôle | Lieu |\n|---|---|---|\n| ${premiere} | Pilote | Pont |`;
const tableEntete = (lien: string) => `| ${lien} | Rôle | Lieu |\n|---|---|---|\n| Mira | Pilote | Pont |`;

/** Three cells a row, a link to the target for its reader, a mention, and only the text for a player with no right. */
async function verifier(m: Monde, s: { fiche: number; section: number }, id: number, cle: string, titreSource: string, texte = 'Jonas') {
  const mj = await m.html(m.antor, s.fiche);
  const rangees = mj.match(/<tr>[\s\S]*?<\/tr>/g) ?? [];
  assert.equal(rangees.length, 2, mj);
  for (const r of rangees) assert.equal((r.match(/<t[hd]>/g) ?? []).length, 3, mj);
  assert.match(mj, /<td>Pilote<\/td>\s*<td>Pont<\/td>/);
  assert.match(mj, new RegExp(`<a class="lien-fiche" href="/univers/${m.u}/fiche/${id}"[^>]*>${texte}</a>`));
  assert.ok((await m.lire(m.antor, id)).mentions.some((x) => x.titre === titreSource), 'mention absente');

  const joueuse = await m.html(m.lea, s.fiche);
  assert.ok(joueuse.includes(texte), joueuse);
  for (const [porte, sortie] of [
    ['html', joueuse],
    ['assistant', await m.assistant('lea', s.fiche)],
    ['api', (await m.api('lea', s.fiche)).contenu],
  ] as const) {
    assert.ok(sortie.includes(texte), `${porte}: ${sortie}`);
    assert.ok(!sortie.includes('[['), `${porte}: ${sortie}`);
    assert.ok(!sortie.includes(`fiche/${id}`) && !sortie.includes(`fiche:${id}`), `${porte}: ${sortie}`);
    assert.ok(!sortie.includes(cle), `${porte}: ${sortie}`);
  }
}

async function forme(ecrit: (id: number) => string, stocke: (id: number) => string) {
  const m = await monter();
  const id = m.cible('cible-jonas', 'Jonas');
  const s = m.source();
  await m.ecrire(s, table(ecrit(id)));
  assert.equal(m.ligne(s.section).contenu, table(stocke(id)));
  await verifier(m, s, id, 'cible-jonas', 'Equipage');
}

async function formeImportee(ecrit: (id: number) => string, stocke: (id: number) => string) {
  const m = await monter();
  const id = m.cible('cible-jonas', 'Jonas');
  const s = await m.importer('lieu:equipage', table(ecrit(id)));
  assert.equal(m.ligne(s.section).contenu, table(stocke(id)));
  await verifier(m, s, id, 'cible-jonas', 'Equipage importé');
  assert.equal((await m.importer('lieu:equipage', table(ecrit(id)))).etat, 'inchangee');
}

const tapee = (id: number) => `[[${id}|Jonas]]`;
const nue = (id: number) => `[[${id}]]`;
const parCle = () => '[[cle:cible-jonas|Jonas]]';
const echappee = (id: number) => `[[${id}\\|Jonas]]`;
const echappeeCle = () => '[[cle:cible-jonas\\|Jonas]]';

test('tableau, saisie : lien tapé [[id|texte]]', () => forme(tapee, tapee));
test('tableau, saisie : lien nu [[id]] complété', () => forme(nue, tapee));
test('tableau, saisie : clé connue remplacée par l’id', () => forme(parCle, tapee));
test('tableau, saisie : barre échappée par id', () => forme(echappee, echappee));
test('tableau, saisie : barre échappée par clé connue, réécrite barre simple', () => forme(echappeeCle, tapee));

test('tableau, import : lien tapé, rejoué inchangée', () => formeImportee(tapee, tapee));
test('tableau, import : lien nu complété, rejoué inchangée', () => formeImportee(nue, tapee));
test('tableau, import : clé connue, rejoué inchangée', () => formeImportee(parCle, tapee));
test('tableau, import : barre échappée par id, rejoué inchangée', () => formeImportee(echappee, echappee));
test('tableau, import : barre échappée par clé, rejoué inchangée', () => formeImportee(echappeeCle, tapee));

async function attente(ecrit: string, importe: boolean) {
  const m = await monter();
  let s: { fiche: number; section: number };
  if (importe) s = await m.importer('lieu:equipage', table(ecrit));
  else {
    s = m.source();
    await m.ecrire(s, table(ecrit));
  }
  assert.match(await m.html(m.antor, s.fiche), /<span class="lien-attente"[^>]*>Jonas<\/span><\/td>\s*<td>Pilote<\/td>\s*<td>Pont<\/td>/);
  const creation = await m.importer('faction:attendue', 'x');
  assert.equal(m.ligne(s.section).contenu, table(`[[${creation.fiche}|Jonas]]`));
  assert.match(await m.html(m.antor, s.fiche), new RegExp(`fiche/${creation.fiche}"[^>]*>Jonas</a></td>`));
  assert.ok((await m.lire(m.antor, creation.fiche)).mentions.length === 1, 'mention absente');
}

test('tableau, saisie : clé en attente résolue à la création', () => attente('[[cle:faction:attendue|Jonas]]', false));
test('tableau, import : clé en attente résolue à la création', () => attente('[[cle:faction:attendue|Jonas]]', true));
test('tableau, saisie : clé en attente à barre échappée résolue à la création', () => attente('[[cle:faction:attendue\\|Jonas]]', false));

// The fingerprint is computed on the import form (AD-139): key and plain bar, whatever the stored form of the same link.
// The content the read gives a GM stays the stored one, as for a paragraph.
test('tableau : l’empreinte lue par l’API est calculée sur la forme d’import, avec la clé', async () => {
  const m = await monter();
  const id = m.cible('cible-jonas', 'Jonas');
  const s = m.source();
  const lue = async (brut: string) => {
    m.app.db.prepare('UPDATE sections SET contenu = ?, contenu_public = ? WHERE id = ?').run(brut, brut, s.section);
    return m.api('antor', s.fiche);
  };
  await m.ecrire(s, table(`[[${id}|Jonas]]`));
  const parId = await m.api('antor', s.fiche);
  assert.equal(parId.contenu, table(`[[${id}|Jonas]]`));
  assert.equal((await lue(table('[[cle:cible-jonas|Jonas]]'))).empreinte, parId.empreinte);
  assert.equal((await lue(table(`[[${id}\\|Jonas]]`))).empreinte, parId.empreinte);
  assert.notEqual((await lue(table(`[[${id}|Jonah]]`))).empreinte, parId.empreinte);
});

test('tableau : un lien dans l’en-tête', async () => {
  const m = await monter();
  const id = m.cible('cible-jonas', 'Jonas');
  const s = m.source();
  await m.ecrire(s, tableEntete(`[[${id}|Jonas]]`));
  await verifierEntete(m, s, id);
});

test('tableau : un lien à barre échappée dans l’en-tête', async () => {
  const m = await monter();
  const id = m.cible('cible-jonas', 'Jonas');
  const s = m.source();
  await m.ecrire(s, tableEntete(`[[${id}\\|Jonas]]`));
  await verifierEntete(m, s, id);
});

async function verifierEntete(m: Monde, s: { fiche: number }, id: number) {
  const mj = await m.html(m.antor, s.fiche);
  assert.match(mj, new RegExp(`<th><a class="lien-fiche" href="/univers/${m.u}/fiche/${id}"[^>]*>Jonas</a></th>\\s*<th>Rôle</th>\\s*<th>Lieu</th>`));
  assert.ok((await m.lire(m.antor, id)).mentions.some((x) => x.titre === 'Equipage'), 'mention absente');
  const joueuse = await m.html(m.lea, s.fiche);
  assert.match(joueuse, /<th>Jonas<\/th>/);
  assert.ok(!joueuse.includes('[['), joueuse);
}

test('tableau : un texte posé en base se rend juste sans que contenu, version ni modifie_le bougent', async () => {
  const m = await monter();
  const id = m.cible('cible-jonas', 'Jonas');
  const s = m.source();
  const brut = table(`[[${id}\\|Jonas]]`);
  m.app.db.prepare('UPDATE sections SET contenu = ?, contenu_public = ? WHERE id = ?').run(brut, brut, s.section);
  const avant = m.ligne(s.section);
  assert.match(await m.html(m.antor, s.fiche), new RegExp(`fiche/${id}"[^>]*>Jonas</a></td>\\s*<td>Pilote</td>\\s*<td>Pont</td>`));
  const joueuse = await m.html(m.lea, s.fiche);
  assert.ok(!joueuse.includes('[['), joueuse);
  assert.deepEqual(m.ligne(s.section), avant);
});
