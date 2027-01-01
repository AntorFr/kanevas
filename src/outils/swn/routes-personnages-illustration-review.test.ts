import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

// Review of kanevas-personnage-import-portrait-illustration, written from the exit criterion, B-import-portrait-1, AD-import-portrait-2
// and 3. Through the routes, on the stub's session universe (« Les Confins d'essai »: Antor GM, Léa a player linked to a character).
const RACINE = mkdtempSync(join(tmpdir(), 'illustration-review-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterApi, semerMondeApi } = await import('../../routes/monde-routes-api.js');
const { avecCarteSpatiale, SEMIS_CARTE_SPATIALE } = await import('./monde-carte-spatiale.js');
const { table } = await import('../table/index.js');
const { semerSeance, SEANCE_PRETE, UNIVERS_SEANCE_ESSAI } = await import('../../bouchon/semis/seance.js');
const { ajouterMembre } = await import('../../services/membres.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 8, 7, 6]);

async function monde() {
  const app = await monterApi(avecCarteSpatiale({ modules: [table] }));
  semerMondeApi(app.db, SEMIS_CARTE_SPATIALE);
  await semerSeance(app.db, RACINE);
  const un = (q: string, ...a: unknown[]) => app.db.prepare(q).get(...a) as any;
  const cid = (u: string) => un('SELECT id FROM comptes WHERE username = ?', u).id as number;
  const h = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const E = un('SELECT id FROM univers WHERE nom = ?', UNIVERS_SEANCE_ESSAI).id as number;
  const U = `/api/univers/${E}`;
  const P = `${U}/outils/swn/personnages`;
  const S = `${U}/outils/table/seance/seances/${SEANCE_PRETE}`;
  const req = (u: string, m: string, url: string, p?: unknown) =>
    app.inject({ method: m as any, url, headers: h(u), ...(p === undefined ? {} : { payload: p as any }) });
  const ok = async (u: string, m: string, url: string, p?: unknown) => {
    const r = await req(u, m, url, p);
    assert.ok(r.statusCode < 300, `${u} ${m} ${url} -> ${r.statusCode} ${r.body}`);
    return r.statusCode === 204 ? null : r.json();
  };
  // Léa's character, and another one with no player.
  const lie = un('SELECT id, cle, fiche_id FROM swn_personnages WHERE univers_id = ? AND compte_id = ? ORDER BY id LIMIT 1', E, cid('lea'));
  const pid = lie.id as number;
  const cle = lie.cle as string;
  const vue = (u: string, q = '') => ok(u, 'GET', `${P}/${pid}${q}`);
  const ligne = async (u: string, q = '') => (await ok(u, 'GET', `${P}${q}`)).personnages.find((p: any) => p.id === pid);
  const identite = async (portrait: number | null) => ok('antor', 'PATCH', `${P}/${pid}/identite`, { portrait, version: (await vue('antor')).version });
  const televerser = async (fiche: number) => {
    const X = 'XB';
    const corps = Buffer.concat([
      Buffer.from(`--${X}\r\nContent-Disposition: form-data; name="fichier"; filename="illu.png"\r\nContent-Type: image/png\r\n\r\n`),
      PNG, Buffer.from(`\r\n--${X}--\r\n`),
    ]);
    const r = await app.inject({ method: 'PUT', url: `${U}/fiches/${fiche}/illustration`,
      headers: { ...h('antor'), 'content-type': `multipart/form-data; boundary=${X}` }, payload: corps });
    assert.equal(r.statusCode, 200, r.body);
    return r.json().illustration.id as number;
  };
  /** An illustrated character sheet, its section open to the players or not, its file visible to them or not. */
  const illustree = async (o: { lue?: boolean; visibilite?: 'joueurs' | 'mj' } = {}) => {
    const { lue = true, visibilite = 'joueurs' } = o;
    const fiche = (await ok('antor', 'POST', `${U}/fiches`, { type: 'personnage', titre: 'Fiche illustrée', charge: { pj: false }, sections: [{ titre: 'Description', joueursLisent: lue }] })).id as number;
    const fichier = await televerser(fiche);
    await ok('antor', 'PATCH', `${U}/fichiers/${fichier}`, { visibilite });
    return { fiche, fichier };
  };
  const lier = (ficheId: number | null) => ok('antor', 'PUT', `${P}/${pid}/fiche`, { ficheId });
  const url = (f: number) => `${U}/fichiers/${f}`;
  return { app, E, U, P, S, un, cid, req, ok, pid, cle, vue, ligne, identite, illustree, lier, url, televerser };
}

test('liste et fiche : sans portrait, le MJ et le joueur lié reçoivent l’illustration ; avec son portrait, le sien', async () => {
  const w = await monde();
  const { fiche, fichier } = await w.illustree();
  await w.lier(fiche);
  const propre = (await w.vue('antor')).portrait;
  assert.ok(propre && propre.id !== fichier);
  assert.equal(propre.deLaFiche, undefined);
  assert.deepEqual((await w.ligne('lea')).portrait, propre);

  await w.identite(null);
  const attendu = { id: fichier, url: w.url(fichier), deLaFiche: true };
  for (const u of ['antor', 'lea']) {
    assert.deepEqual((await w.ligne(u)).portrait, attendu, `liste ${u}`);
    const v = await w.vue(u);
    assert.deepEqual(v.portrait, attendu, `fiche ${u}`);
    assert.deepEqual(v.ficheDeLaBase.illustration, { id: fichier, url: w.url(fichier) }, `aperçu ${u}`);
    assert.equal((await w.req(u, 'GET', attendu.url)).statusCode, 200, `octets ${u}`);
  }
});

for (const [nom, options] of [['fiche sans section lue des joueurs', { lue: false }], ['fichier réservé au MJ', { visibilite: 'mj' as const }]] as const) {
  test(`${nom} : ni le joueur lié ni le MJ en mode joueur ne reçoivent l’illustration, le MJ si`, async () => {
    const w = await monde();
    const { fiche, fichier } = await w.illustree(options);
    await w.lier(fiche);
    await w.identite(null);

    // The player's preview and list: nothing, and the file's id does not leak.
    assert.equal((await w.ligne('lea')).portrait, null);
    const v = await w.vue('lea');
    assert.equal(v.portrait, null);
    assert.equal(v.ficheDeLaBase?.illustration ?? null, null);
    assert.ok(!JSON.stringify(v).includes(w.url(fichier)));

    assert.equal((await w.vue('antor')).portrait.id, fichier, 'le MJ la voit');

    // Mira, a second GM: she did not add the file (whoever added a file always opens it, AD-117). In player mode
    // she only reads the characters linked to her account.
    ajouterMembre(w.app.db, w.cid('antor'), w.E, 'mira', 'mj');
    await w.ok('antor', 'PUT', `${w.P}/${w.pid}/joueur`, { compteId: w.cid('mira') });
    assert.equal((await w.vue('mira')).portrait.id, fichier, 'MJ hors mode joueur');
    assert.equal((await w.ligne('mira', '?mode=joueur')).portrait, null);
    const j = await w.vue('mira', '?mode=joueur');
    assert.equal(j.portrait, null);
    assert.equal(j.ficheDeLaBase?.illustration ?? null, null);
  });
}

test('un portrait propre réservé au MJ reste le seul candidat : null pour le joueur, jamais l’illustration', async () => {
  const w = await monde();
  const { fiche } = await w.illustree();
  await w.lier(fiche);
  const propre = (await w.vue('antor')).portrait.id as number;
  await w.ok('antor', 'PATCH', `${w.U}/fichiers/${propre}`, { visibilite: 'mj' });
  assert.equal((await w.ligne('lea')).portrait, null);
  assert.equal((await w.vue('lea')).portrait, null);
  assert.equal((await w.vue('antor')).portrait.id, propre);
});

test('portrait dont le fichier a disparu : l’illustration ; sans fiche liée ou fiche sans illustration : rien', async () => {
  const w = await monde();
  const propre = (await w.vue('antor')).portrait.id as number;
  await w.ok('antor', 'DELETE', `${w.U}/fichiers/${propre}`);
  assert.equal((await w.vue('lea')).portrait, null, 'sans fiche liée');
  const nue = (await w.ok('antor', 'POST', `${w.U}/fiches`, { type: 'personnage', titre: 'Sans image', charge: { pj: false }, sections: [{ titre: 'Description', joueursLisent: true }] })).id as number;
  await w.lier(nue);
  const v = await w.vue('lea');
  assert.equal(v.portrait, null);
  assert.equal(v.ficheDeLaBase.illustration, null);
  await w.lier(null);
  const { fiche, fichier } = await w.illustree();
  await w.lier(fiche);
  assert.deepEqual((await w.ligne('lea')).portrait, { id: fichier, url: w.url(fichier), deLaFiche: true });
});

/** What the table's three outputs give for the character: preparation, players' screen, offline bundle. */
async function table_(w: Awaited<ReturnType<typeof monde>>) {
  const prep = await w.ok('antor', 'GET', `${w.S}/preparation`);
  const participant = prep.participants.find((p: any) => p.source === w.cle);
  assert.ok(participant, `participant introuvable : ${JSON.stringify(prep.participants[0])}`);
  const paquet = await w.ok('antor', 'GET', `${w.S}/paquet`);
  return { participant, paquet, prep };
}

/** What the preparation and the bundle give for the participant: the file's id, or null. */
async function images(w: Awaited<ReturnType<typeof monde>>) {
  const { participant, paquet } = await table_(w);
  const enPreparation = /\/fichiers\/(\d+)/.exec(participant.portrait ?? '')?.[1];
  const enPaquet = paquet.portraits?.[participant.cle];
  return { preparation: enPreparation === undefined ? null : Number(enPreparation), paquet: enPaquet === undefined ? null : Number(enPaquet) };
}

test('table : préparation et paquet montrent l’illustration que les joueurs voient ; le portrait propre la précède', async () => {
  const w = await monde();
  const { fiche, fichier } = await w.illustree();
  await w.lier(fiche);
  const propre = (await w.vue('antor')).portrait.id as number;
  assert.deepEqual(await images(w), { preparation: propre, paquet: propre });
  await w.identite(null);
  assert.deepEqual(await images(w), { preparation: fichier, paquet: fichier });
  const { paquet } = await table_(w);
  assert.ok(paquet.fichiers.some((f: any) => JSON.stringify(f).includes(String(fichier))), 'le paquet emporte le fichier');
});

for (const [nom, options] of [['fiche sans section lue des joueurs', { lue: false }], ['fichier réservé au MJ', { visibilite: 'mj' as const }]] as const) {
  test(`table, ${nom} : aucune image, même pour le MJ`, async () => {
    const w = await monde();
    const { fiche, fichier } = await w.illustree(options);
    await w.lier(fiche);
    await w.identite(null);
    assert.deepEqual(await images(w), { preparation: null, paquet: null });
    const { paquet, prep } = await table_(w);
    assert.ok(!JSON.stringify(prep.participants).includes(`/fichiers/${fichier}?`));
    assert.ok(!Object.values(paquet.portraits ?? {}).includes(String(fichier)));
  });
}

/** Opens the seeded session, then puts the character's portrait on the players' screen; returns its bytes, or null without a picture. */
function ecran(w: Awaited<ReturnType<typeof monde>>) {
  let n = 0;
  const jouer = (sorte: string, donnees: object = {}) =>
    w.ok('antor', 'POST', `${w.S}/commandes`, { geste: `geste-${String(n += 1).padStart(6, '0')}`, commandes: [{ sorte, forme: 1, donnees }] });
  const vu = async () => {
    const prep = await w.ok('antor', 'GET', `${w.S}/preparation`);
    const participant = prep.participants.find((p: any) => p.source === w.cle).cle;
    await jouer('table/fil:montrer', { vue: { genre: 'portrait', participant } });
    const { vue } = (await w.ok('antor', 'GET', `${w.S}/vue?role=affichage`)).vue;
    if (vue.genre !== 'portrait') return null;
    const r = await w.req('antor', 'GET', `${w.S}/vue/medias/${vue.media}`);
    assert.equal(r.statusCode, 200);
    return r.rawPayload;
  };
  return { ouvrir: () => jouer('table/socle:ouvrir'), vu };
}

for (const [nom, options, visible] of [
  ['illustration vue des joueurs', {}, true],
  ['fiche sans section lue des joueurs', { lue: false }, false],
  ['fichier réservé au MJ', { visibilite: 'mj' as const }, false],
] as const) {
  test(`écran des joueurs, séance ouverte avant le lien, ${nom}`, async () => {
    const w = await monde();
    await w.identite(null);
    const e = ecran(w);
    await e.ouvrir();
    // Never hand image bytes to assert: a failing diff of a large buffer runs the process out of memory.
    assert.ok((await e.vu()) === null, 'avant le lien : pas d’image');
    const { fiche } = await w.illustree(options);
    await w.lier(fiche);
    const apres = await e.vu();
    assert.ok(visible ? apres?.equals(PNG) === true : apres === null, visible ? 'the illustration is shown' : 'no picture is shown');
  });
}

// The other direction of the namesake: the character has no picture to give (its illustration is reserved), and a profile or a
// combat sheet of the same key has one. The criterion says « no image » for the character.
for (const [genre, source] of [['profile', 'rhea-maddox'], ['ship', 'le-butor']] as const) {
  test(`table: a character with a reserved illustration does not borrow the picture of a namesake ${genre}`, async () => {
    const w = await monde();
    const { fiche } = await w.illustree({ visibilite: 'mj' });
    await w.lier(fiche);
    await w.identite(null);
    assert.deepEqual(await images(w), { preparation: null, paquet: null }, 'before the namesake');
    w.app.db.prepare('UPDATE swn_personnages SET cle = ? WHERE univers_id = ? AND cle = ?').run(source, w.E, w.cle);
    w.app.db.prepare("UPDATE seance_participants SET source_cle = ? WHERE source_cle = ? AND genre = 'swn/pj'").run(source, w.cle);
    const renamed = { ...w, cle: source };
    const { participant, paquet } = await table_(renamed);
    assert.equal(participant.genre, 'swn/pj');
    const e = ecran(renamed);
    await e.ouvrir();
    assert.deepEqual(
      { preparation: participant.portrait ?? null, paquet: paquet.portraits?.[participant.cle] ?? null, screenEmpty: (await e.vu()) === null },
      { preparation: null, paquet: null, screenEmpty: true });
  });
}

// « The character keeps its own »: the same file, not merely some picture, even when the namesake has one of its own.
for (const [genre, source] of [['profile', 'rhea-maddox'], ['ship', 'le-butor']] as const) {
  test(`table: a character with a visible illustration keeps that file beside a namesake ${genre}`, async () => {
    const w = await monde();
    const { fiche, fichier } = await w.illustree();
    await w.lier(fiche);
    await w.identite(null);
    w.app.db.prepare('UPDATE swn_personnages SET cle = ? WHERE univers_id = ? AND cle = ?').run(source, w.E, w.cle);
    w.app.db.prepare("UPDATE seance_participants SET source_cle = ? WHERE source_cle = ? AND genre = 'swn/pj'").run(source, w.cle);
    assert.deepEqual(await images({ ...w, cle: source }), { preparation: fichier, paquet: fichier });
  });
}

// The session share files the characters' pictures under `pj`, by source key: a character whose key is that very word
// (a character named « PJ ») must not be handed the whole field, hence another character's picture.
test('table: a character keyed « pj » with a reserved illustration gets no picture of another character', async () => {
  const w = await monde();
  const { fiche } = await w.illustree({ visibilite: 'mj' });
  await w.lier(fiche);
  await w.identite(null);
  w.app.db.prepare('UPDATE swn_personnages SET cle = ? WHERE univers_id = ? AND cle = ?').run('pj', w.E, w.cle);
  w.app.db.prepare("UPDATE seance_participants SET source_cle = ? WHERE source_cle = ? AND genre = 'swn/pj'").run('pj', w.cle);
  const renamed = { ...w, cle: 'pj' };
  const { participant, paquet, prep } = await table_(renamed);
  assert.ok(prep.participants.some((p: any) => p.genre === 'swn/pj' && p.cle !== participant.cle && p.portrait), 'another character has a picture');
  const e = ecran(renamed);
  await e.ouvrir();
  assert.deepEqual(
    { preparation: participant.portrait ?? null, paquet: paquet.portraits?.[participant.cle] ?? null, screenEmpty: (await e.vu()) === null },
    { preparation: null, paquet: null, screenEmpty: true });
});

// The same key with a picture to give: the character still gets its own file, not the first one filed in the field.
test('table: a character keyed « pj » with a visible illustration keeps that file', async () => {
  const w = await monde();
  const { fiche, fichier } = await w.illustree();
  await w.lier(fiche);
  await w.identite(null);
  w.app.db.prepare('UPDATE swn_personnages SET cle = ? WHERE univers_id = ? AND cle = ?').run('pj', w.E, w.cle);
  w.app.db.prepare("UPDATE seance_participants SET source_cle = ? WHERE source_cle = ? AND genre = 'swn/pj'").run('pj', w.cle);
  assert.deepEqual(await images({ ...w, cle: 'pj' }), { preparation: fichier, paquet: fichier });
});

// Keys that are also field names inside the share's entries, or on the document they sit in: nothing is borrowed through them.
for (const cle of ['portrait', 'fiche', 'cle']) {
  test(`table: a character keyed « ${cle} » with a reserved illustration gets no picture`, async () => {
    const w = await monde();
    const { fiche } = await w.illustree({ visibilite: 'mj' });
    await w.lier(fiche);
    await w.identite(null);
    w.app.db.prepare('UPDATE swn_personnages SET cle = ? WHERE univers_id = ? AND cle = ?').run(cle, w.E, w.cle);
    w.app.db.prepare("UPDATE seance_participants SET source_cle = ? WHERE source_cle = ? AND genre = 'swn/pj'").run(cle, w.cle);
    assert.deepEqual(await images({ ...w, cle }), { preparation: null, paquet: null });
  });
}
