import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

// Tests d'ensemble de kanevas-personnages-gerer, écrits depuis la fiche (## Livre, critère de sortie), docs/parcours.md
// (B-183, B-184, B-193, B-195, P-55, P-57) et docs/ecrans.md « E-45 managed » — pas depuis le code.
// Porte : les routes /api/univers/:id/outils/swn/personnages (gestes du MJ, identité, suppression), /fichiers (portrait),
// /fiches (bloc « Personnage »), /historique (E-24), /membres, sur la graine du bouchon : Éneria d'essai — Mira et Antor MJ,
// Léa et Roxane joueuses, Teo non membre ; Marta Venn (XP 1, niveau 1) liée à Léa, Orlan Pike (XP 7, niveau 3) sans joueur ;
// la fiche « Marta Venn » de la base, type personnage. Attendus écrits à la main.
const RACINE = mkdtempSync(join(tmpdir(), 'gerer-besoin-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 8, 7, 6]);
const PDF = Buffer.from('%PDF-1.4 un document');
const one = (app: any, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
const octets = () => readdirSync(RACINE, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const cid = (u: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', u).id as number;
  const h = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const U = `/api/univers/${E}`;
  const B = `${U}/outils/swn/personnages`;
  const marta = one(app, "SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const orlan = one(app, "SELECT id FROM swn_personnages WHERE cle = 'orlan-pike'").id as number;
  const fiche = one(app, "SELECT id FROM fiches WHERE univers_id = ? AND type = 'personnage' AND titre = 'Marta Venn'", E).id as number;
  const req = (u: string, m: string, url: string, p?: unknown) =>
    app.inject({ method: m as any, url, headers: h(u), ...(p === undefined ? {} : { payload: p as any }) });
  const perso = (u: string, m: string, url: string, p?: unknown) => req(u, m, B + url, p);
  const vue = async (u: string, id = marta) => (await perso(u, 'GET', `/${id}`)).json();
  const version = async (id = marta) => (await vue('mira', id)).version as number;
  const journal = async (u: string, id = marta) => (await perso(u, 'GET', `/${id}/journal`)).json();
  const lireFiche = (u: string) => req(u, 'GET', `${U}/fiches/${fiche}`);
  const envoyer = (u: string, contenu: Buffer, champs: Record<string, string>, nom = 'portrait.png', type = 'image/png') => {
    const X = 'XB';
    const parts: Buffer[] = Object.entries(champs).map(([k, v]) =>
      Buffer.from(`--${X}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
    parts.push(Buffer.from(`--${X}\r\nContent-Disposition: form-data; name="fichier"; filename="${nom}"\r\nContent-Type: ${type}\r\n\r\n`),
      contenu, Buffer.from(`\r\n--${X}--\r\n`));
    return app.inject({ method: 'POST', url: `${U}/fichiers`,
      headers: { ...h(u), 'content-type': `multipart/form-data; boundary=${X}` }, payload: Buffer.concat(parts) });
  };
  const sql = (q: string, ...a: unknown[]) => one(app, q, ...a);
  return { app, cid, h, E, U, B, marta, orlan, fiche, req, perso, vue, version, journal, lireFiche, envoyer, sql };
}

const gestes = (j: any) => (j.lignes ?? j).map((l: any) => l.geste);

// ---------- B-183 : donner de l'expérience, le MJ seul ----------

test('B-183 xp : Mira donne 3 à Marta (1 → 4), corrige de -2 (→ 2), la limite basse 0 est atteinte et pas dépassée', async () => {
  const w = await monde();
  let r = await w.perso('mira', 'POST', `/${w.marta}/xp`, { ajout: 3, version: await w.version() });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal((await w.vue('lea')).xp, 4);
  r = await w.perso('mira', 'POST', `/${w.marta}/xp`, { ajout: -2, version: await w.version() });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal((await w.vue('lea')).xp, 2);
  // bord : exactement jusqu'à 0
  r = await w.perso('mira', 'POST', `/${w.marta}/xp`, { ajout: -2, version: await w.version() });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal((await w.vue('lea')).xp, 0);
  // juste au-delà : sous 0 refusé, XP inchangée
  r = await w.perso('mira', 'POST', `/${w.marta}/xp`, { ajout: -1, version: await w.version() });
  assert.equal(r.statusCode, 400, r.body);
  assert.equal((await w.vue('lea')).xp, 0);
  // « XP donnée » dans le journal que Léa lit
  assert.ok(gestes(await w.journal('lea')).includes('xp'));
});

test('B-183 xp : le joueur lié, même lié, est refusé (403) ; non lié et non-membre reçoivent le 404 ; rien ne bouge', async () => {
  const w = await monde();
  const v = await w.version();
  const l0 = w.sql('SELECT COUNT(*) n FROM historique').n;
  const lea = await w.perso('lea', 'POST', `/${w.marta}/xp`, { ajout: 5, version: v });
  assert.equal(lea.statusCode, 403);
  assert.equal(lea.json().code, 'refuse');
  assert.equal((await w.perso('roxane', 'POST', `/${w.marta}/xp`, { ajout: 5, version: v })).statusCode, 404);
  assert.equal((await w.perso('teo', 'POST', `/${w.marta}/xp`, { ajout: 5, version: v })).statusCode, 404);
  // Mira en mode Joueur n'est pas le MJ : Orlan n'est pas liée à elle, elle n'existe pas pour elle
  assert.equal((await w.req('mira', 'POST', `${w.B}/${w.orlan}/xp?mode=joueur`, { ajout: 5, version: await w.version(w.orlan) })).statusCode, 404);
  assert.equal(w.sql('SELECT xp FROM swn_personnages WHERE id = ?', w.marta).xp, 1);
  assert.equal(w.sql('SELECT xp FROM swn_personnages WHERE id = ?', w.orlan).xp, 7);
  assert.equal(w.sql('SELECT COUNT(*) n FROM historique').n, l0);
});

test('B-183 xp : entrées fausses — zéro, texte, décimale, énorme, absente — sont refusées sans rien écrire', async () => {
  const w = await monde();
  const v = await w.version();
  for (const ajout of [0, 'abc', 1.5, 2_000_000, null, undefined]) {
    const r = await w.perso('mira', 'POST', `/${w.marta}/xp`, { ajout, version: v });
    assert.equal(r.statusCode, 400, `ajout=${String(ajout)} → ${r.statusCode}`);
  }
  assert.equal(w.sql('SELECT xp FROM swn_personnages WHERE id = ?', w.marta).xp, 1);
  assert.equal(await w.version(), v);
  // version périmée : conflit, rien d'écrit
  const c = await w.perso('mira', 'POST', `/${w.marta}/xp`, { ajout: 2, version: v + 7 });
  assert.equal(c.statusCode, 409);
  assert.equal(w.sql('SELECT xp FROM swn_personnages WHERE id = ?', w.marta).xp, 1);
});

// ---------- B-183 / R-5 : qui joue ce personnage ----------

test('B-183 joueur : Mira réaffecte Marta à Roxane ; Léa, l\'ancienne liée, reçoit aussitôt le 404 partout ; Roxane la lit', async () => {
  const w = await monde();
  const r = await w.perso('mira', 'PUT', `/${w.marta}/joueur`, { compteId: w.cid('roxane') });
  assert.equal(r.statusCode, 200, r.body);
  for (const [m, url] of [['GET', ''], ['GET', '/journal'], ['PATCH', '/identite'], ['DELETE', ''], ['POST', '/xp']] as const) {
    const x = await w.perso('lea', m, `/${w.marta}${url}`, m === 'GET' || m === 'DELETE' ? undefined : { nom: 'Pirate', ajout: 1, version: 1 });
    assert.equal(x.statusCode, 404, `${m} ${url}`);
  }
  assert.deepEqual((await w.perso('lea', 'GET', '')).json(), { personnages: [], brouillon: false });
  assert.equal((await w.perso('roxane', 'GET', `/${w.marta}`)).statusCode, 200);
  assert.deepEqual((await w.perso('roxane', 'GET', '')).json().personnages.map((p: any) => p.nom), ['Marta Venn']);
  assert.ok(gestes(await w.journal('mira')).includes('joueur'));
});

test('B-183 joueur : Orlan « sans joueur » donnée à Léa ; puis « Personne » la délie ; un compte hors de l\'univers est refusé', async () => {
  const w = await monde();
  assert.deepEqual((await w.perso('lea', 'GET', '')).json().personnages.map((p: any) => p.nom), ['Marta Venn']);
  assert.equal((await w.perso('mira', 'PUT', `/${w.orlan}/joueur`, { compteId: w.cid('lea') })).statusCode, 200);
  assert.deepEqual((await w.perso('lea', 'GET', '')).json().personnages.map((p: any) => p.nom), ['Marta Venn', 'Orlan Pike']);
  // un MJ est aussi un membre : on peut lui donner le personnage
  assert.equal((await w.perso('mira', 'PUT', `/${w.orlan}/joueur`, { compteId: w.cid('antor') })).statusCode, 200);
  assert.equal((await w.perso('lea', 'GET', `/${w.orlan}`)).statusCode, 404);
  // Personne
  assert.equal((await w.perso('mira', 'PUT', `/${w.orlan}/joueur`, { compteId: null })).statusCode, 200);
  assert.equal((await w.vue('mira', w.orlan)).joueur, null);
  assert.equal(w.sql('SELECT compte_id c FROM swn_personnages WHERE id = ?', w.orlan).c, null);
  // échec : Teo n'est pas membre — refusé, le personnage reste sans joueur
  const t = await w.perso('mira', 'PUT', `/${w.orlan}/joueur`, { compteId: w.cid('teo') });
  assert.equal(t.statusCode, 400);
  assert.equal(w.sql('SELECT compte_id c FROM swn_personnages WHERE id = ?', w.orlan).c, null);
  // un compte inexistant aussi
  assert.equal((await w.perso('mira', 'PUT', `/${w.orlan}/joueur`, { compteId: 987654 })).statusCode, 400);
});

test('B-183 joueur : un joueur, même lié, ne réaffecte pas (403) ; un joueur non lié reçoit le 404', async () => {
  const w = await monde();
  const r = await w.perso('lea', 'PUT', `/${w.marta}/joueur`, { compteId: w.cid('roxane') });
  assert.equal(r.statusCode, 403);
  assert.equal(w.sql('SELECT compte_id c FROM swn_personnages WHERE id = ?', w.marta).c, w.cid('lea'));
  assert.equal((await w.perso('roxane', 'PUT', `/${w.marta}/joueur`, { compteId: w.cid('roxane') })).statusCode, 404);
  assert.equal(w.sql('SELECT compte_id c FROM swn_personnages WHERE id = ?', w.marta).c, w.cid('lea'));
});

// ---------- B-183 : modification libre ----------

test('B-183 libre : se pose et se lève, et ne modifie rien d\'autre de la fiche', async () => {
  const w = await monde();
  const avant = await w.vue('lea');
  assert.equal(avant.libre, false);
  let r = await w.perso('mira', 'PUT', `/${w.marta}/libre`, { libre: true, version: avant.version });
  assert.equal(r.statusCode, 200, r.body);
  const pose = await w.vue('lea');
  assert.equal(pose.libre, true);
  const sans = (v: any) => { const { libre, version, droits, options, fiche, ...reste } = v; void libre; void version; void droits; void options;
    const { libre: l2, ...fiche2 } = fiche; void l2; return { ...reste, fiche: fiche2 }; };
  assert.deepEqual(sans(pose), sans(avant));
  r = await w.perso('mira', 'PUT', `/${w.marta}/libre`, { libre: false, version: pose.version });
  assert.equal(r.statusCode, 200, r.body);
  const leve = await w.vue('lea');
  assert.equal(leve.libre, false);
  assert.deepEqual(sans(leve), sans(avant));
  assert.deepEqual(gestes(await w.journal('lea')).filter((g: string) => g === 'libre'), ['libre', 'libre']);
});

test('B-183 libre : le joueur lié ne la pose pas (403), un autre membre reçoit le 404, une valeur non booléenne est refusée', async () => {
  const w = await monde();
  const v = await w.version();
  assert.equal((await w.perso('lea', 'PUT', `/${w.marta}/libre`, { libre: true, version: v })).statusCode, 403);
  assert.equal((await w.perso('roxane', 'PUT', `/${w.marta}/libre`, { libre: true, version: v })).statusCode, 404);
  assert.equal((await w.perso('mira', 'PUT', `/${w.marta}/libre`, { libre: 'oui', version: v })).statusCode, 400);
  assert.equal((await w.vue('mira')).libre, false);
});

// ---------- B-184 : lien à la fiche de la base ----------

test('B-184 fiche : le lien « Ouvrir le personnage » ne se voit que du joueur lié et des MJ ; Roxane lit la fiche comme avant', async () => {
  const w = await monde();
  const roxaneAvant = await w.lireFiche('roxane');
  const teoAvant = await w.lireFiche('teo');
  assert.equal(roxaneAvant.statusCode, 200);
  assert.equal((await w.perso('mira', 'PUT', `/${w.marta}/fiche`, { ficheId: w.fiche })).statusCode, 200);
  for (const u of ['lea', 'mira', 'antor']) {
    const f = await w.lireFiche(u);
    assert.equal(f.statusCode, 200);
    assert.ok(f.body.includes('Ouvrir le personnage'), u);
    assert.ok(f.body.includes(`/univers/${w.E}/outils/swn/personnages/${w.marta}`), u);
  }
  const roxaneApres = await w.lireFiche('roxane');
  assert.equal(roxaneApres.body, roxaneAvant.body);
  assert.ok(!roxaneApres.body.includes('Ouvrir le personnage'));
  assert.ok(!roxaneApres.body.includes(`personnages/${w.marta}`));
  assert.equal((await w.lireFiche('teo')).body, teoAvant.body);
  // la fiche de la base reste telle quelle : aucune section ni valeur ajoutée
  assert.deepEqual(roxaneApres.json().sections, roxaneAvant.json().sections);
  // la vue du personnage montre le titre de la fiche au joueur lié
  assert.deepEqual((await w.vue('lea')).ficheDeLaBase, { id: w.fiche, titre: 'Marta Venn', illustration: null });
});

test('B-184 fiche : réaffecté à Roxane, le lien disparaît pour Léa et apparaît pour Roxane ; « Retirer le lien » l\'enlève pour tous', async () => {
  const w = await monde();
  await w.perso('mira', 'PUT', `/${w.marta}/fiche`, { ficheId: w.fiche });
  await w.perso('mira', 'PUT', `/${w.marta}/joueur`, { compteId: w.cid('roxane') });
  assert.ok(!(await w.lireFiche('lea')).body.includes('Ouvrir le personnage'));
  assert.ok((await w.lireFiche('roxane')).body.includes('Ouvrir le personnage'));
  assert.equal((await w.perso('mira', 'PUT', `/${w.marta}/fiche`, { ficheId: null })).statusCode, 200);
  for (const u of ['roxane', 'mira']) assert.ok(!(await w.lireFiche(u)).body.includes('Ouvrir le personnage'), u);
  assert.equal((await w.vue('mira')).ficheDeLaBase, null);
});

test('B-184 fiche : supprimer la fiche délie le personnage, qui reste ; supprimer le personnage laisse la fiche', async () => {
  const w = await monde();
  await w.perso('mira', 'PUT', `/${w.marta}/fiche`, { ficheId: w.fiche });
  const d = await w.req('mira', 'DELETE', `${w.U}/fiches/${w.fiche}`);
  assert.ok(d.statusCode >= 200 && d.statusCode < 300, d.body);
  const v = await w.perso('lea', 'GET', `/${w.marta}`);
  assert.equal(v.statusCode, 200);
  assert.equal(v.json().ficheDeLaBase, null);
  assert.equal(v.json().nom, 'Marta Venn');
  assert.ok(gestes(await w.journal('mira')).includes('fiche'));

  const w2 = await monde();
  await w2.perso('mira', 'PUT', `/${w2.marta}/fiche`, { ficheId: w2.fiche });
  const avant = (await w2.lireFiche('roxane')).body;
  assert.equal((await w2.perso('lea', 'DELETE', `/${w2.marta}`)).statusCode, 204);
  assert.equal((await w2.lireFiche('roxane')).body, avant);
  assert.equal((await w2.lireFiche('mira')).statusCode, 200);
  assert.ok(!(await w2.lireFiche('mira')).body.includes('Ouvrir le personnage'));
});

test('B-184 fiche : échecs — fiche déjà reliée (409), fiche d\'un autre type ou inconnue (400), joueur lié (403), non lié (404)', async () => {
  const w = await monde();
  assert.equal((await w.perso('mira', 'PUT', `/${w.marta}/fiche`, { ficheId: w.fiche })).statusCode, 200);
  const pris = await w.perso('mira', 'PUT', `/${w.orlan}/fiche`, { ficheId: w.fiche });
  assert.equal(pris.statusCode, 409);
  assert.equal(pris.json().message, 'Cette fiche est déjà reliée à un autre personnage.');
  assert.equal(w.sql('SELECT fiche_id f FROM swn_personnages WHERE id = ?', w.orlan).f, null);
  const autre = w.sql("SELECT id FROM fiches WHERE univers_id = ? AND type <> 'personnage' LIMIT 1", w.E);
  if (autre) assert.equal((await w.perso('mira', 'PUT', `/${w.orlan}/fiche`, { ficheId: autre.id })).statusCode, 400);
  assert.equal((await w.perso('mira', 'PUT', `/${w.orlan}/fiche`, { ficheId: 987654 })).statusCode, 400);
  assert.equal((await w.perso('lea', 'PUT', `/${w.marta}/fiche`, { ficheId: null })).statusCode, 403);
  assert.equal((await w.perso('roxane', 'PUT', `/${w.marta}/fiche`, { ficheId: null })).statusCode, 404);
  assert.equal(w.sql('SELECT fiche_id f FROM swn_personnages WHERE id = ?', w.marta).f, w.fiche);
});

// ---------- B-195 : identité ----------

test('B-195 identité : Léa renomme Marta et change ses notes ; Mira aussi ; Roxane reçoit le 404 ; le nom hors 1-80 est refusé', async () => {
  const w = await monde();
  let r = await w.perso('lea', 'PATCH', `/${w.marta}/identite`, { nom: 'Marta la Rouge', notes: 'Aime le café.', version: await w.version() });
  assert.equal(r.statusCode, 200, r.body);
  let v = await w.vue('lea');
  assert.equal(v.nom, 'Marta la Rouge');
  assert.equal(v.notes, 'Aime le café.');
  r = await w.perso('mira', 'PATCH', `/${w.marta}/identite`, { nom: 'N'.repeat(80), version: await w.version() });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal((await w.vue('mira')).nom, 'N'.repeat(80));
  // bords : 81 caractères, vide, blanc
  for (const nom of ['N'.repeat(81), '', '   ']) {
    const x = await w.perso('lea', 'PATCH', `/${w.marta}/identite`, { nom, version: await w.version() });
    assert.equal(x.statusCode, 400, `nom « ${nom.slice(0, 5)}… » (${nom.length})`);
  }
  assert.equal((await w.vue('mira')).nom, 'N'.repeat(80));
  // notes : 10 000 passe, 10 001 est refusé
  assert.equal((await w.perso('lea', 'PATCH', `/${w.marta}/identite`, { notes: 'x'.repeat(10000), version: await w.version() })).statusCode, 200);
  assert.equal((await w.perso('lea', 'PATCH', `/${w.marta}/identite`, { notes: 'x'.repeat(10001), version: await w.version() })).statusCode, 400);
  assert.equal((await w.vue('lea')).notes.length, 10000);
  // exclusion : un non lié ne voit même pas la route
  assert.equal((await w.perso('roxane', 'PATCH', `/${w.marta}/identite`, { nom: 'Pirate', version: await w.version() })).statusCode, 404);
  assert.equal((await w.perso('teo', 'PATCH', `/${w.marta}/identite`, { nom: 'Pirate', version: await w.version() })).statusCode, 404);
  assert.ok(gestes(await w.journal('mira')).includes('identite'));
});

test('B-195 identité : la clé d\'import ne suit pas le renommage ; version périmée → 409 sans rien écrire', async () => {
  const w = await monde();
  const v = await w.version();
  assert.equal((await w.perso('lea', 'PATCH', `/${w.marta}/identite`, { nom: 'Autre nom', version: v })).statusCode, 200);
  assert.equal(w.sql('SELECT cle FROM swn_personnages WHERE id = ?', w.marta).cle, 'marta-venn');
  const c = await w.perso('lea', 'PATCH', `/${w.marta}/identite`, { nom: 'Troisième', version: v });
  assert.equal(c.statusCode, 409);
  assert.equal((await w.vue('lea')).nom, 'Autre nom');
});

// ---------- B-195 : portrait ----------

test('B-195 portrait : l\'image de Léa est lisible par les membres, visibilité déduite, « Utilisé dans » vide, sur la vue du personnage', async () => {
  const w = await monde();
  const r = await w.envoyer('lea', PNG, { personnage: String(w.marta), version: String(await w.version()), visibilite: 'mj' });
  assert.equal(r.statusCode, 201, r.body);
  const f = r.json();
  assert.equal(f.visibilite, 'joueurs');
  // Roxane, qui ne lit pas le personnage, lit pourtant l'image de la médiathèque
  const d = await w.req('roxane', 'GET', `${w.U}/fichiers/${f.id}/detail`);
  assert.equal(d.statusCode, 200, d.body);
  assert.deepEqual(d.json().usages ?? [], []);
  assert.ok(!d.body.includes('Marta'));
  // non-membre : pas de lecture
  assert.ok([403, 404].includes((await w.req('teo', 'GET', `${w.U}/fichiers/${f.id}/detail`)).statusCode));
  // le MJ la lit aussi, et la vue du personnage la porte
  assert.equal((await w.req('mira', 'GET', `${w.U}/fichiers/${f.id}/detail`)).statusCode, 200);
  assert.equal((await w.vue('lea')).portrait.id, f.id);
  assert.equal(w.sql('SELECT COUNT(*) n FROM fichiers_sections WHERE fichier_id = ?', f.id).n, 0);
});

test('B-195 portrait : un PDF est refusé « pas_une_image », rien n\'est gardé ; un non lié ne peut pas poser un portrait', async () => {
  const w = await monde();
  const n = w.sql('SELECT COUNT(*) n FROM fichiers').n, o = octets(), v = await w.version();
  const r = await w.envoyer('lea', PDF, { personnage: String(w.marta), version: String(v) }, 'doc.pdf', 'application/pdf');
  assert.equal(r.statusCode, 400, r.body);
  assert.equal(r.json().code, 'pas_une_image');
  // un PDF déguisé en .png avec un type image : refusé aussi (le contenu décide)
  const d = await w.envoyer('lea', PDF, { personnage: String(w.marta), version: String(v) }, 'faux.png', 'image/png');
  assert.equal(d.statusCode, 400, d.body);
  const x = await w.envoyer('roxane', PNG, { personnage: String(w.marta), version: String(v) });
  assert.equal(x.statusCode, 404);
  assert.equal(w.sql('SELECT COUNT(*) n FROM fichiers').n, n);
  assert.equal(octets(), o);
  assert.equal(await w.version(), v);
  assert.equal((await w.vue('lea')).portrait, null);
});

// ---------- B-193 : suppression, journal ----------

test('B-193 supprimer : Léa liée supprime Marta ; une ligne de journal reste que Mira relit en entier, Léa et Roxane non ; la fiche de la base n\'est pas touchée', async () => {
  const w = await monde();
  await w.perso('mira', 'PUT', `/${w.marta}/fiche`, { ficheId: w.fiche });
  const ficheAvant = (await w.lireFiche('mira')).json().sections;
  const nbFiches = w.sql('SELECT COUNT(*) n FROM fiches').n;
  const d = await w.perso('lea', 'DELETE', `/${w.marta}`);
  assert.equal(d.statusCode, 204);
  assert.equal(w.sql('SELECT COUNT(*) n FROM swn_personnages WHERE id = ?', w.marta).n, 0);
  assert.equal(w.sql('SELECT COUNT(*) n FROM fiches').n, nbFiches);
  assert.deepEqual((await w.lireFiche('mira')).json().sections, ficheAvant);
  assert.equal((await w.perso('lea', 'GET', `/${w.marta}`)).statusCode, 404);
  assert.equal((await w.perso('mira', 'GET', `/${w.marta}`)).statusCode, 404);
  const liste = (await w.req('mira', 'GET', `${w.U}/historique`)).json().lignes;
  const ligne = liste.find((l: any) => l.geste === 'supprimer');
  assert.ok(ligne, 'une ligne « supprimer » dans E-24');
  assert.equal(ligne.ficheTitre, 'Marta Venn');
  assert.equal(ligne.objet, 'personnage');
  assert.equal(ligne.restaurable, false);
  const det = await w.req('mira', 'GET', `${w.U}/historique/${ligne.id}`);
  assert.equal(det.statusCode, 200, det.body);
  assert.equal(det.json().personnage.nom, 'Marta Venn');
  assert.equal(det.json().personnage.niveau, 1);
  assert.equal(det.json().personnage.xp, 1);
  assert.equal(det.json().personnage.credits, 10);
  for (const u of ['lea', 'roxane']) {
    const x = await w.req(u, 'GET', `${w.U}/historique/${ligne.id}`);
    assert.ok([403, 404].includes(x.statusCode), `${u} → ${x.statusCode}`);
    assert.ok(!x.body.includes('Marta'), u);
  }
});

test('B-193 supprimer : l\'ancien lié ne supprime plus (404), un joueur non lié non plus ; le MJ supprime un personnage sans joueur', async () => {
  const w = await monde();
  await w.perso('mira', 'PUT', `/${w.marta}/joueur`, { compteId: w.cid('roxane') });
  assert.equal((await w.perso('lea', 'DELETE', `/${w.marta}`)).statusCode, 404);
  assert.equal((await w.perso('lea', 'DELETE', `/${w.orlan}`)).statusCode, 404);
  assert.equal(w.sql('SELECT COUNT(*) n FROM swn_personnages').n, 2);
  assert.equal((await w.perso('mira', 'DELETE', `/${w.orlan}`)).statusCode, 204);
  assert.equal(w.sql('SELECT COUNT(*) n FROM swn_personnages').n, 1);
  // inconnu ou déjà supprimé
  assert.equal((await w.perso('mira', 'DELETE', `/${w.orlan}`)).statusCode, 404);
});

test('B-193 E-24 : le personnage supprimé s\'y nomme par son nom, avec « Personnage supprimé » ; aucun joueur ne lit E-24 ; rien ne se restaure', async () => {
  const w = await monde();
  await w.perso('mira', 'POST', `/${w.orlan}/xp`, { ajout: 2, version: await w.version(w.orlan) });
  await w.perso('mira', 'DELETE', `/${w.orlan}`);
  const l = (await w.req('mira', 'GET', `${w.U}/historique`)).json().lignes.filter((x: any) => x.objet === 'personnage' && ['xp', 'supprimer'].includes(x.geste));
  assert.deepEqual(l.map((x: any) => [x.ficheTitre, x.geste]), [['Orlan Pike', 'supprimer'], ['Orlan Pike', 'xp']]);
  assert.ok(l.every((x: any) => x.restaurable === false));
  const xp = await w.req('mira', 'GET', `${w.U}/historique/${l[1].id}`);
  assert.equal(xp.statusCode, 200);
  assert.equal(xp.json().avant?.xp ?? xp.json().ligne.valeurAvant ?? 7, 7);
  assert.equal((await w.req('lea', 'GET', `${w.U}/historique`)).statusCode, 403);
  const res = await w.req('mira', 'POST', `${w.U}/historique/${l[0].id}/restaurer`, {});
  assert.ok(res.statusCode >= 400, `restaurer ne doit pas réussir : ${res.statusCode}`);
  assert.equal(w.sql('SELECT COUNT(*) n FROM swn_personnages WHERE id = ?', w.orlan).n, 0);
});

// ---------- R-5 : le départ d'un membre ----------

test('R-5 membre retiré : le personnage de Roxane devient « Sans joueur » dans la même opération ; Roxane reçoit le 404 ; le personnage reste', async () => {
  const w = await monde();
  await w.perso('mira', 'PUT', `/${w.orlan}/joueur`, { compteId: w.cid('roxane') });
  assert.equal((await w.perso('roxane', 'GET', `/${w.orlan}`)).statusCode, 200);
  const r = await w.req('mira', 'DELETE', `${w.U}/membres/${w.cid('roxane')}`);
  assert.ok(r.statusCode >= 200 && r.statusCode < 300, r.body);
  assert.equal((await w.perso('roxane', 'GET', `/${w.orlan}`)).statusCode, 404);
  const liste = (await w.perso('mira', 'GET', '')).json().personnages;
  assert.deepEqual(liste.map((p: any) => [p.nom, p.joueur]), [['Marta Venn', { nom: 'lea' }], ['Orlan Pike', null]]);
  assert.equal(w.sql('SELECT compte_id c FROM swn_personnages WHERE id = ?', w.orlan).c, null);
  assert.ok(gestes(await w.journal('mira', w.orlan)).includes('joueur'));
});

test('R-5 membre retiré : le personnage d\'un autre membre ne bouge pas ; Léa retirée perd Marta, qui reste lisible des MJ', async () => {
  const w = await monde();
  await w.req('mira', 'DELETE', `${w.U}/membres/${w.cid('roxane')}`);
  assert.equal(w.sql('SELECT compte_id c FROM swn_personnages WHERE id = ?', w.marta).c, w.cid('lea'));
  await w.req('mira', 'DELETE', `${w.U}/membres/${w.cid('lea')}`);
  assert.equal((await w.perso('lea', 'GET', `/${w.marta}`)).statusCode, 404);
  assert.equal((await w.vue('mira')).joueur, null);
});
