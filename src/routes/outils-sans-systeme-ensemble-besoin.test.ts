// kanevas-outils-sans-systeme, from the need alone (verification): the exit criterion through the doors — B-sans-systeme-1 (a tool
// valid for every game in a universe without a game system), B-sans-systeme-2 (what a token may carry, the refusal that names),
// B-sans-systeme-3 (a system created on its own, read by its owner and nothing more). The screens are proved in
// src/e2e/outils-sans-systeme-ensemble-besoin-ecran.test.ts.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterOutils, semerBattlemap, semerMondeOutils } = await import('../outils/monde-outils.js');
const { swn } = await import('../outils/swn/index.js');
const { ajouterMembre } = await import('../services/membres.js');

type Any = any;
type M = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

async function monde() {
  const app = await monterOutils('battlemap', { modules: [swn] });
  assert.equal(semerMondeOutils(app.db, 'battlemap'), true);
  await semerBattlemap(app.db, mkdtempSync(join(tmpdir(), 'sans-systeme-')));
  const h: Record<string, { cookie: string }> = {};
  for (const c of ['antor', 'mira', 'lea']) {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
      headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${c}` });
    h[c] = { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  }
  const un = (sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as Any;
  const ses = (qui: string, method: M, url: string, payload?: object) => app.inject({ method, url, headers: h[qui], payload });
  const tok = (valeur: string, method: M, url: string, payload?: object) =>
    app.inject({ method, url, headers: { authorization: `Bearer ${valeur}` }, payload });
  const cree = await ses('antor', 'POST', '/api/univers', { nom: 'Brume' });
  assert.equal(cree.statusCode, 201, cree.body);
  const brume = cree.json().id as number;
  const eneria = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const outils = `/api/univers/${brume}/outils`;
  const activer = (cle: string, active: boolean | null = true) => ses('antor', 'PUT', `${outils}/${cle}/activation`, { active });
  const troisOutils = async () => {
    for (const cle of ['battlemap/assets', 'battlemap/generation', 'battlemap/cartes']) {
      const r = await activer(cle);
      assert.ok(r.statusCode < 300, `${cle} ${r.statusCode} ${r.body}`);
    }
  };
  const acces = (...ids: number[]) => ({ tous: false, univers: ids.map((universId) => ({ universId, niveau: 'ecriture' })) });
  const jeton = (qui: string, choisis: number[], o: string[]) =>
    ses(qui, 'POST', '/api/compte/jetons', { nom: 'Script battle map', dureeJours: 30, acces: acces(...choisis), contenu: false, outils: o });
  const etat = async (cle: string) =>
    ((await ses('antor', 'GET', outils)).json().outils as Any[]).find((o) => o.cle === cle);
  const entrees = async (qui = 'antor') => ((await ses(qui, 'GET', `${outils}/entrees`)).json() as Any[]).map((e) => e.cle).sort();
  return { app, un, ses, tok, brume, eneria, outils, activer, troisOutils, jeton, etat, entrees };
}

describe('B-sans-systeme-1 : un outil valable pour tous les jeux sert dans un univers sans système', () => {
  test('nominal : les outils de battle map sont proposés sans rien de système, aucun outil de SWN ; activés, ils entrent dans la barre', async () => {
    const w = await monde();
    const r = await w.ses('antor', 'GET', w.outils);
    assert.equal(r.statusCode, 200, r.body);
    const liste = r.json().outils as Any[];
    const cles = liste.map((o) => o.cle as string);
    for (const cle of ['battlemap/assets', 'battlemap/cartes', 'battlemap/generation']) assert.ok(cles.includes(cle), `${cle} absent de ${cles}`);
    assert.deepEqual(cles.filter((c) => c.startsWith('swn/')), []);
    for (const o of liste) assert.equal(o.systeme, null, o.cle);
    assert.deepEqual(await w.entrees(), []);
    await w.troisOutils();
    const barre = await w.entrees();
    for (const cle of ['battlemap/assets', 'battlemap/cartes', 'battlemap/generation']) assert.ok(barre.includes(cle), `${cle} absent de ${barre}`);
  });

  test('échec : Génération avant Bibliothèque est refusé avec les mots de la dépendance, rien n’est activé', async () => {
    const w = await monde();
    const r = await w.activer('battlemap/generation');
    assert.ok(r.statusCode >= 400 && r.statusCode < 500, r.body);
    assert.equal(r.json().message, "Génération demande Bibliothèque : activez-le d'abord.");
    assert.deepEqual(await w.entrees(), []);
  });

  test('exclusion : un outil de SWN ne s’active ni ne sert sans système', async () => {
    const w = await monde();
    for (const cle of ['swn/galaxie', 'swn/vaisseaux']) {
      const r = await w.activer(cle);
      assert.equal(r.statusCode, 404, `${cle} ${r.body}`);
    }
    assert.deepEqual(await w.entrees(), []);
  });

  test('bords : joueuse et étranger ne gèrent pas les outils ; la joueuse voit l’outil ouvert aux joueurs seulement', async () => {
    const w = await monde();
    await w.troisOutils();
    assert.equal((await w.ses('lea', 'GET', w.outils)).statusCode, 404, 'étrangère');
    assert.equal((await w.ses('lea', 'PUT', `${w.outils}/battlemap/cartes/activation`, { active: false })).statusCode, 404);
    const m = await w.ses('antor', 'PUT', `${w.outils}/battlemap/cartes/visibilite`, { joueur: true });
    assert.ok(m.statusCode < 300, m.body);
    const g = await w.ses('antor', 'PUT', `${w.outils}/battlemap/assets/visibilite`, { joueur: false });
    assert.ok(g.statusCode < 300, g.body);
    ajouterMembre(w.app.db, w.un('SELECT id FROM comptes WHERE username = ?', 'antor').id, w.brume, 'lea', 'joueur');
    assert.equal((await w.ses('lea', 'GET', w.outils)).statusCode, 404, 'joueuse');
    const barre = await w.entrees('lea');
    assert.ok(barre.includes('battlemap/cartes'), String(barre));
    assert.ok(!barre.includes('battlemap/assets'), String(barre));
  });

  test('rattacher un système garde les choix de l’univers ; détacher ne laisse que ce que l’univers a activé, sans rien perdre', async () => {
    const w = await monde();
    await w.troisOutils();
    const S = w.un('SELECT id FROM systemes_jeu WHERE nom = ?', "Système d'essai").id as number;
    assert.ok((await w.ses('antor', 'PUT', `/api/univers/${w.brume}/systeme`, { systemeId: S })).statusCode < 300);
    assert.ok((await w.etat('battlemap/cartes')).systeme, 'le niveau système revient');
    assert.ok(await w.etat('swn/galaxie'), 'SWN offert avec un système');
    assert.ok((await w.entrees()).includes('battlemap/cartes'), 'choix gardé');
    const sys = await w.ses('antor', 'PUT', `/api/systemes/${S}/outils/swn/galaxie/activation`, { active: true });
    assert.ok(sys.statusCode < 300, sys.body);
    assert.ok((await w.entrees()).includes('swn/galaxie'), 'activé par le système seul');
    assert.ok((await w.ses('antor', 'PUT', `/api/univers/${w.brume}/systeme`, { systemeId: null })).statusCode < 300);
    const barre = await w.entrees();
    assert.ok(!barre.includes('swn/galaxie'), String(barre));
    for (const cle of ['battlemap/assets', 'battlemap/cartes', 'battlemap/generation']) assert.ok(barre.includes(cle), String(barre));
  });

  test('exclusion : l’espace d’un système n’est pas un univers sans système', async () => {
    const w = await monde();
    const espace = w.un('SELECT id FROM univers WHERE espace_systeme_id IS NOT NULL').id as number;
    // even for a GM of that system, whose `membres` row is on the space
    const antor = w.un('SELECT id FROM comptes WHERE username = ?', 'antor').id as number;
    w.app.db.prepare("INSERT OR IGNORE INTO membres (compte_id, univers_id, role) VALUES (?, ?, 'mj')").run(antor, espace);
    assert.equal((await w.ses('antor', 'GET', `/api/univers/${espace}/outils`)).statusCode, 404);
    assert.equal((await w.ses('antor', 'PUT', `/api/univers/${espace}/outils/battlemap/cartes/activation`, { active: true })).statusCode, 404);
  });
});

describe('B-sans-systeme-2 : le jeton ne porte que ce que les univers choisis admettent', () => {
  test('nominal : un jeton limité à « Brume » avec Génération et Cartes est créé et s’en sert', async () => {
    const w = await monde();
    await w.troisOutils();
    const r = await w.jeton('antor', [w.brume], ['battlemap/generation', 'battlemap/cartes']);
    assert.equal(r.statusCode, 201, r.body);
    const { valeur } = r.json();
    const R = `/api/v1/univers/${w.brume}/outils/battlemap`;
    const carte = await w.tok(valeur, 'POST', `${R}/cartes`, { titre: 'Pont de Brume', largeur: 12, hauteur: 8 });
    assert.equal(carte.statusCode, 201, carte.body);
    const vues = (await w.ses('antor', 'GET', `${w.outils}/battlemap/cartes`)).json();
    assert.ok(JSON.stringify(vues).includes('Pont de Brume'));
    const lot = await w.tok(valeur, 'GET', `${R}/lots`);
    assert.equal(lot.statusCode, 200, lot.body);
    // nothing beyond its two tools, nothing beyond its universe
    assert.equal((await w.tok(valeur, 'GET', `${R}/assets`)).statusCode, 401);
    assert.equal((await w.tok(valeur, 'GET', `/api/v1/univers/${w.eneria}/outils/battlemap/cartes`)).statusCode, 404);
  });

  test('échec : un outil de SWN pour « Brume » seule est refusé en le nommant, aucun jeton n’est créé', async () => {
    const w = await monde();
    const r = await w.jeton('antor', [w.brume], ['battlemap/cartes', 'swn/galaxie']);
    assert.equal(r.statusCode, 400, r.body);
    assert.equal(r.json().champ, 'outils');
    assert.equal(r.json().message, 'Indisponible dans les univers choisis : Galaxie.');
    assert.deepEqual((await w.ses('antor', 'GET', '/api/compte/jetons')).json().jetons.filter((j: Any) => j.nom === 'Script battle map'), []);
  });

  test('bords : disponible dans un seul des univers atteints suffit ; être joueur de tous les univers choisis ne suffit pas', async () => {
    const w = await monde();
    const deux = await w.jeton('antor', [w.brume, w.eneria], ['swn/galaxie', 'battlemap/cartes']);
    assert.equal(deux.statusCode, 201, deux.body);
    const joue = w.un('SELECT id FROM univers WHERE nom = ?', 'Les Cendres de Vaëlis').id as number;
    const r = await w.jeton('antor', [joue], ['battlemap/cartes']);
    assert.equal(r.statusCode, 400, r.body);
    assert.equal(r.json().message, 'Indisponible dans les univers choisis : Cartes.');
  });

  test('la liste des outils d’un jeton dit où chacun est disponible et ce qu’il demande ; une joueuse partout n’en a aucun', async () => {
    const w = await monde();
    const o = (await w.ses('antor', 'GET', '/api/compte/jetons')).json().outilsOffrables as Any[];
    const galaxie = o.find((x) => x.cle === 'swn/galaxie');
    const cartes = o.find((x) => x.cle === 'battlemap/cartes');
    assert.deepEqual(galaxie.demande, []);
    assert.ok(!galaxie.univers.includes(w.brume));
    assert.ok(galaxie.univers.includes(w.eneria));
    assert.equal(cartes.demande, null);
    assert.ok(cartes.univers.includes(w.brume));
    assert.deepEqual((await w.ses('lea', 'GET', '/api/compte/jetons')).json().outilsOffrables, []);
  });

  test('en modification, un outil déjà porté devenu indisponible reste ; un autre indisponible est refusé en le nommant', async () => {
    const w = await monde();
    const r = await w.jeton('antor', [w.eneria], ['swn/galaxie']);
    assert.equal(r.statusCode, 201, r.body);
    const jid = r.json().jeton.id;
    const modifier = (outils: string[]) => w.ses('antor', 'PATCH', `/api/compte/jetons/${jid}`,
      { acces: { tous: false, univers: [{ universId: w.brume, niveau: 'ecriture' }] }, contenu: false, outils });
    const garde = await modifier(['swn/galaxie', 'battlemap/cartes']);
    assert.equal(garde.statusCode, 200, garde.body);
    assert.deepEqual([...garde.json().jeton.outils].sort(), ['battlemap/cartes', 'swn/galaxie']);
    const refus = await modifier(['swn/galaxie', 'swn/vaisseaux']);
    assert.equal(refus.statusCode, 400, refus.body);
    assert.equal(refus.json().message, 'Indisponible dans les univers choisis : Concepteur de vaisseaux.');
  });
});

describe('B-sans-systeme-3 : un système créé depuis sa page, rattaché à aucun univers', () => {
  const creer = async (w: Awaited<ReturnType<typeof monde>>, nom: string, qui = 'antor') => w.ses(qui, 'POST', '/api/systemes', { nom });

  test('nominal : le créateur le retrouve dans sa liste et le lit ; aucun univers n’a changé de système', async () => {
    const w = await monde();
    const avant = w.app.db.prepare('SELECT id, systeme_id FROM univers WHERE espace_systeme_id IS NULL ORDER BY id').all();
    const r = await creer(w, 'Dés & Dragons');
    assert.equal(r.statusCode, 201, r.body);
    const sid = r.json().id as number;
    const ligne = ((await w.ses('antor', 'GET', '/api/systemes')).json() as Any[]).find((s) => s.id === sid);
    assert.ok(ligne, 'absent de la liste');
    assert.equal(ligne.nom, 'Dés & Dragons');
    assert.equal(ligne.nbUnivers, 0);
    assert.equal(ligne.peutEcrire, false);
    assert.equal((await w.ses('antor', 'GET', `/api/systemes/${sid}`)).statusCode, 200);
    assert.equal((await w.ses('antor', 'GET', `/api/systemes/${sid}/fiches`)).statusCode, 200);
    assert.ok(((await w.ses('antor', 'GET', '/api/systemes/catalogue')).json() as Any[]).some((s) => s.id === sid));
    assert.deepEqual(w.app.db.prepare('SELECT id, systeme_id FROM univers WHERE espace_systeme_id IS NULL ORDER BY id').all(), avant);
  });

  test('échec : nom vide, trop long ou pris ; une joueuse est refusée ; rien n’est créé', async () => {
    const w = await monde();
    const nombre = () => (w.un('SELECT COUNT(*) n FROM systemes_jeu').n as number);
    assert.equal((await creer(w, 'x'.repeat(80))).statusCode, 201, '80 caractères : le maximum');
    const n = nombre();
    for (const nom of ['', '   ', 'x'.repeat(81)]) assert.equal((await creer(w, nom)).statusCode, 400, JSON.stringify(nom));
    const pris = await creer(w, 'CoF Mini');
    assert.equal(pris.statusCode, 409, pris.body);
    assert.equal(pris.json().message, 'Un système porte déjà ce nom.');
    assert.equal((await creer(w, 'Interdit', 'lea')).statusCode, 403);
    assert.equal(nombre(), n);
  });

  test('exclusions : le créateur n’y écrit pas, ne change aucun type, n’y nomme personne ; un autre MJ ne le voit pas', async () => {
    const w = await monde();
    const sid = (await creer(w, 'Dés & Dragons')).json().id as number;
    const fiche = await w.ses('antor', 'POST', `/api/systemes/${sid}/fiches`, { titre: 'Épée', type: 'objet' });
    assert.equal(fiche.statusCode, 403, fiche.body);
    const type = await w.ses('antor', 'PUT', `/api/systemes/${sid}/types/objet`, { active: false });
    assert.equal(type.statusCode, 403, type.body);
    assert.equal(w.un('SELECT COUNT(*) n FROM membres m JOIN univers u ON u.id = m.univers_id WHERE u.espace_systeme_id = ?', sid).n, 0, 'aucun MJ donné au créateur');
    assert.equal((await w.ses('mira', 'GET', `/api/systemes/${sid}`)).statusCode, 404);
    assert.ok(!((await w.ses('mira', 'GET', '/api/systemes')).json() as Any[]).some((s) => s.id === sid));
  });

  test('rattaché à un univers dont le créateur n’est pas membre, il ne le voit plus ; détaché, il le lit de nouveau', async () => {
    const w = await monde();
    const sid = (await creer(w, 'Dés & Dragons')).json().id as number;
    const autre = (await w.ses('mira', 'POST', '/api/univers', { nom: 'Marais de Mira' })).json().id as number;
    assert.ok((await w.ses('mira', 'PUT', `/api/univers/${autre}/systeme`, { systemeId: sid })).statusCode < 300);
    assert.equal((await w.ses('antor', 'GET', `/api/systemes/${sid}`)).statusCode, 404);
    assert.ok(!((await w.ses('antor', 'GET', '/api/systemes')).json() as Any[]).some((s) => s.id === sid));
    assert.ok((await w.ses('mira', 'PUT', `/api/univers/${autre}/systeme`, { systemeId: null })).statusCode < 300);
    assert.equal((await w.ses('antor', 'GET', `/api/systemes/${sid}`)).statusCode, 200);
    assert.ok(((await w.ses('antor', 'GET', '/api/systemes')).json() as Any[]).some((s) => s.id === sid));
  });
});
