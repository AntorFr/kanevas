import assert from 'node:assert/strict';
import { test } from 'node:test';

// Tests d'ensemble de kanevas-personnages-socle, écrits depuis la fiche (## Livre, critère de sortie), docs/parcours.md
// (B-175 à B-195, P-50 en lecture) et docs/donnees.md « Rights of a character » — pas depuis le code.
// Porte : les routes GET de /api/univers/:id/outils/swn/personnages, sur la graine du bouchon (Éneria d'essai : Mira et Antor MJ,
// Léa et Roxane joueuses ; Marta Venn liée à Léa, Orlan Pike sans joueur ; Teo non membre d'Éneria). Attendus calculés à la main :
// Marta FOR 14 DEX 12 CON 11 INT 10 SAG 9 CHA 7 → modificateurs +1 0 0 0 0 −1 ; sauvegarde = 16 − niveau − meilleur modificateur
// de la paire (physique FOR/CON, évasion DEX/INT, mentale SAG/CHA) ; Orlan niveau 3, mêmes caractéristiques sauf CHA 8 (mod 0).
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');
const P = await import('../../services/swn/personnages.js');

const one = (app: any, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const cid = (u: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', u).id as number;
  const cookie = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const B = `/api/univers/${E}/outils/swn/personnages`;
  const get = (u: string, url: string) => app.inject({ method: 'GET', url: B + url, headers: cookie(u) });
  const marta = one(app, "SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const orlan = one(app, "SELECT id FROM swn_personnages WHERE cle = 'orlan-pike'").id as number;
  return { app, cid, cookie, E, B, get, marta, orlan };
}

const mods = (f: any) => Object.fromEntries(f.fiche.attributs.map((a: any) => [a.id, a.mod]));

test('B-176 B-177 : Léa lit Marta calculée — modificateurs, sauvegardes, points de vie, classe d’armure', async () => {
  const w = await monde();
  const r = await w.get('lea', `/${w.marta}`);
  assert.equal(r.statusCode, 200);
  const v = r.json();
  assert.equal(v.nom, 'Marta Venn');
  assert.equal(v.fiche.niveau, 1);
  assert.equal(v.fiche.classe.nom, 'Lame');
  assert.deepEqual(mods(v), { FOR: 1, DEX: 0, CON: 0, INT: 0, SAG: 0, CHA: -1 });
  assert.deepEqual(v.fiche.sauvegardes, { physique: 14, evasion: 15, mentale: 15 });
  assert.equal(v.fiche.pv.max, 7);
  assert.equal(v.fiche.ca, 15);
  const niveaux = Object.fromEntries(v.fiche.competences.map((c: any) => [c.nom, c.niveau]));
  assert.deepEqual(niveaux, { Bricolage: 0, Conduite: 0, Furtivité: 0, Visée: 1 });
  assert.equal(v.perime, false);
  assert.deepEqual(v.erreurs, []);
});

test('B-176 : le MJ lit Orlan niveau 3 calculée, sans joueur', async () => {
  const w = await monde();
  const v = (await w.get('mira', `/${w.orlan}`)).json();
  assert.equal(v.joueur, null);
  assert.equal(v.fiche.niveau, 3);
  assert.deepEqual(mods(v), { FOR: 1, DEX: 0, CON: 0, INT: 0, SAG: 0, CHA: 0 });
  assert.deepEqual(v.fiche.sauvegardes, { physique: 12, evasion: 13, mentale: 13 });
});

test('B-195 : la liste — Léa lit Marta seule, le MJ lit les deux dont Orlan « sans joueur », Roxane rien', async () => {
  const w = await monde();
  const noms = async (u: string, q = '') => (await w.get(u, q)).json().personnages.map((p: any) => [p.nom, p.joueur]);
  assert.deepEqual(await noms('lea'), [['Marta Venn', { nom: 'lea' }]]);
  assert.deepEqual(await noms('mira'), [['Marta Venn', { nom: 'lea' }], ['Orlan Pike', null]]);
  assert.deepEqual(await noms('antor'), [['Marta Venn', { nom: 'lea' }], ['Orlan Pike', null]]);
  const roxane = await w.get('roxane', '');
  assert.equal(roxane.statusCode, 200);
  assert.equal(roxane.body, '{"personnages":[],"brouillon":false}');
  // exclusion : un MJ en mode Joueur non lié n'est pas le MJ ; rien de caché ni compté
  assert.equal((await w.get('mira', '?mode=joueur')).body, '{"personnages":[],"brouillon":false}');
  assert.ok(!(await w.get('lea', '')).body.includes('Orlan'));
});

test('B-195 : joueur non lié, MJ en mode Joueur, autre univers, non-membre, inconnu — tous le 404 d’une route inconnue', async () => {
  const w = await monde();
  const ref = await w.app.inject({ method: 'GET', url: `${w.B}/inconnue/route`, headers: w.cookie('lea') });
  assert.equal(ref.statusCode, 404);
  const voisin = one(w.app, "SELECT id FROM univers WHERE nom = 'Univers voisin'").id as number;
  const cas: [string, string, string?][] = [
    ['roxane', `/${w.marta}`], ['roxane', `/${w.marta}/journal`], ['roxane', `/${w.orlan}`],
    ['lea', `/${w.orlan}`], ['lea', `/${w.orlan}/journal`],
    ['mira', `/${w.marta}?mode=joueur`], ['mira', `/${w.orlan}?mode=joueur`], ['mira', `/${w.marta}/journal?mode=joueur`],
    ['teo', `/${w.marta}`], ['teo', ''], ['teo', '/catalogue'], ['teo', `/${w.marta}/journal`],
    ['lea', '/987654'], ['lea', '/987654/journal'], ['lea', '/0'], ['lea', '/-1'], ['lea', '/1.5'], ['lea', '/xyz'],
  ];
  for (const [u, url] of cas) {
    const r = await w.get(u, url);
    assert.equal(r.statusCode, 404, `${u} ${url}`);
    assert.equal(r.body, ref.body, `${u} ${url}`);
  }
  // un id d'Éneria lu par l'adresse d'un autre univers, par son MJ
  const r = await w.app.inject({ method: 'GET', url: `/api/univers/${voisin}/outils/swn/personnages/${w.marta}`, headers: w.cookie('antor') });
  assert.equal(r.statusCode, 404);
  assert.equal(r.body, ref.body);
  // et la liste d'un autre univers ne contient aucun personnage d'Éneria
  const l = await w.app.inject({ method: 'GET', url: `/api/univers/${voisin}/outils/swn/personnages`, headers: w.cookie('antor') });
  assert.ok(!l.body.includes('Marta') && !l.body.includes('Orlan'));
});

test('B-192 : journal — une ligne de création, lue par le joueur lié et par le MJ', async () => {
  const w = await monde();
  for (const u of ['lea', 'mira']) {
    const r = await w.get(u, `/${w.marta}/journal`);
    assert.equal(r.statusCode, 200);
    const l = r.json().lignes;
    assert.equal(l.length, 1);
    assert.equal(l[0].geste, 'creer');
  }
  assert.equal((await w.get('mira', `/${w.orlan}/journal`)).json().lignes.length, 1);
});

test('B-185 : le catalogue résolu — neuf natures, « Humaine » seule en espèce, lu par tout membre, 404 pour le non-membre', async () => {
  const w = await monde();
  for (const u of ['lea', 'roxane', 'mira']) {
    const r = await w.get(u, '/catalogue');
    assert.equal(r.statusCode, 200, u);
    const c = r.json();
    assert.deepEqual(Object.keys(c.natures).sort(),
      ['classes', 'competences', 'disciplines', 'equipement', 'especes', 'origines', 'progression', 'talents', 'techniques'], u);
    assert.deepEqual(c.natures.especes.map((e: any) => e.nom), ['Humaine'], u);
    assert.equal(c.natures.competences.length, 7, u);
    assert.equal(c.natures.classes.length, 7, u);
  }
});

test('B-195 : la table de droits de peut(...) jouée par geste, par rôle, par personnage lié ou sans joueur (attendus à la main)', async () => {
  const w = await monde();
  const gestes = ['lire', 'jouer', 'equiper', 'monter', 'modifier_creation', 'identite', 'supprimer', 'creer', 'xp', 'lier', 'libre', 'relancer', 'importer'];
  const mjSeul = new Set(['xp', 'lier', 'libre', 'relancer', 'importer']);
  const lui = (c: number | null) => ({ universId: w.E, compteId: c });
  const lea = w.cid('lea');
  // [acteur, lié à Marta ?, droit sur un personnage lié à Léa, droit sur un personnage sans joueur] ; « tous » = tout geste hors mjSeul
  const attendu = (qui: 'lie' | 'mj' | 'aucun', g: string) => qui === 'aucun' ? false : qui === 'mj' ? true : !mjSeul.has(g);
  const acteurs: [string, any, 'lie' | 'mj' | 'aucun', 'lie' | 'mj' | 'aucun'][] = [
    ['Léa liée', { compteId: lea }, 'lie', 'aucun'],
    ['Mira MJ', { compteId: w.cid('mira') }, 'mj', 'mj'],
    ['Mira MJ en mode Joueur non liée', { compteId: w.cid('mira'), modeJoueur: true }, 'aucun', 'aucun'],
    ['Roxane autre membre', { compteId: w.cid('roxane') }, 'aucun', 'aucun'],
    ['Teo non membre', { compteId: w.cid('teo') }, 'aucun', 'aucun'],
  ];
  for (const [nom, acteur, surLie, surSans] of acteurs) {
    for (const g of gestes) {
      assert.equal(P.peut(w.app.db, acteur, lui(lea), g as any), attendu(surLie, g), `${nom} × ${g} × lié`);
      assert.equal(P.peut(w.app.db, acteur, lui(null), g as any), attendu(surSans, g), `${nom} × ${g} × sans joueur`);
    }
  }
  // un MJ lié à un personnage, en mode Joueur : la réponse du joueur lié, jamais celle du MJ
  const mira = w.cid('mira');
  for (const g of gestes) {
    assert.equal(P.peut(w.app.db, { compteId: mira, modeJoueur: true } as any, lui(mira), g as any), !mjSeul.has(g), `MJ mode Joueur lié × ${g}`);
  }
  // un joueur lié à un personnage d'un autre univers ne l'est pas ici
  const voisin = one(w.app, "SELECT id FROM univers WHERE nom = 'Univers voisin'").id as number;
  for (const g of gestes) assert.equal(P.peut(w.app.db, { compteId: lea } as any, { universId: voisin, compteId: lea }, g as any), false, `Léa, autre univers × ${g}`);
});
