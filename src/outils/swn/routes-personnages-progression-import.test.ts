import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

// Exit criterion of kanevas-personnages-progression-nature, by the routes: the progression imported by a GM's token, each of its
// refusals with its field and reason, the universe's replacing the system's, and what a player reads when the GM hides it.
// Every figure is the invented one of the trial.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { creerJeton } = await import('../../services/jetons.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

/* eslint-disable @typescript-eslint/no-explicit-any */
const T = 'swn/personnages';
const FICHIER = () => JSON.parse(readFileSync(new URL('./exemples/catalogue-essai-personnages.json', import.meta.url), 'utf8'));

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const un = (sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as any;
  const cid = (u: string) => un('SELECT id FROM comptes WHERE username = ?', u).id as number;
  const E = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  // The stub world carries the trial catalogue at the universe's level: without its progression, as an instance just upgraded.
  app.db.prepare('DELETE FROM swn_catalogue_progression').run();
  const jeton = creerJeton(app.db, cid('antor'), E, { nom: 'T', dureeJours: 30, outils: [T] }, app.horloge()).valeur;
  const importer = async (corps: unknown, niveau: 'systeme' | 'univers' = 'univers') => {
    const r = await app.inject({ method: 'PUT', url: `/api/v1/univers/${E}/outils/${T}/catalogue?niveau=${niveau}`,
      headers: { authorization: `Bearer ${jeton}` }, payload: corps as any });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as any;
  };
  const session = async (u: string, method: 'GET' | 'PUT', url: string, payload?: unknown) => {
    const r = await app.inject({ method, url: `/api/univers/${E}/outils/${T}${url}`, payload: payload as any,
      headers: { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` } });
    assert.ok(r.statusCode < 300, `${r.statusCode} ${r.body}`);
    return r.body === '' ? undefined : (r.json() as any);
  };
  const nb = () => un('SELECT COUNT(*) n FROM swn_catalogue_progression').n as number;
  return { app, importer, session, nb };
}

describe('the progression through the routes', () => {
  test('a GM token adds one progression; sent again, nothing added nor modified', async () => {
    const w = await monde();
    const r = await w.importer(FICHIER());
    assert.deepEqual(r.refus, []);
    assert.deepEqual(r.natures.progression, { ajoutes: 1, modifies: 0, inchanges: 0, refuses: 0 });
    const bis = await w.importer(FICHIER());
    for (const n of Object.keys(bis.natures)) assert.deepEqual([bis.natures[n].ajoutes, bis.natures[n].modifies], [0, 0], n);
  });

  const refus: [string, (e: any) => void, string, string][] = [
    ['another key', (e) => { e.cle = 'autre'; }, 'cle', 'la clé attendue est « progression »'],
    ['no experience table', (e) => { delete e.donnees.table_xp; }, 'donnees.table_xp', 'liste attendue'],
    ['no step beyond the table', (e) => { delete e.donnees.xp_par_niveau_suivant; }, 'donnees.xp_par_niveau_suivant', 'nombre attendu'],
    ['no skill costs', (e) => { delete e.donnees.cout_competence; }, 'donnees.cout_competence', 'liste attendue'],
    ['no attribute costs', (e) => { delete e.donnees.cout_attribut_table; }, 'donnees.cout_attribut_table', 'liste attendue'],
    ['no talent levels', (e) => { delete e.donnees.niveaux_talents; }, 'donnees.niveaux_talents', 'liste attendue'],
    ['no data at all', (e) => { delete e.donnees; }, 'donnees', 'objet attendu'],
    ['an unknown field', (e) => { e.donnees.bonus = 1; }, 'donnees.bonus', 'champ inconnu'],
    ['a gap in the experience table', (e) => { e.donnees.table_xp.splice(3, 1); }, 'donnees.table_xp', 'les niveaux se suivent à partir de 1, sans trou'],
    ['experience that does not rise', (e) => { e.donnees.table_xp[2].xp = e.donnees.table_xp[1].xp; }, 'donnees.table_xp', "l'expérience part de 0 et monte à chaque niveau"],
    ['a gap in the skill costs', (e) => { e.donnees.cout_competence.splice(1, 1); }, 'donnees.cout_competence', 'les niveaux de compétence se suivent à partir de 0, sans trou'],
    ['a gap in the attribute costs', (e) => { e.donnees.cout_attribut_table.splice(1, 1); }, 'donnees.cout_attribut_table', 'les améliorations se suivent à partir de 1, sans trou'],
    ['talent levels out of order', (e) => { e.donnees.niveaux_talents = [4, 2]; }, 'donnees.niveaux_talents', "des niveaux de 2 à 20, dans l'ordre, sans doublon"],
  ];
  for (const [quoi, casser, champ, raison] of refus) {
    test(`refused with its field and reason, the rest of the file passing: ${quoi}`, async () => {
      const w = await monde();
      const f = FICHIER();
      casser(f.progression[0]);
      f.competences.push({ cle: 'ajout-d-essai', nom: 'Ajout', donnees: {} });
      const r = await w.importer(f);
      assert.deepEqual(r.refus.map((x: any) => [x.nature, x.champ, x.raison]), [['progression', champ, raison]]);
      assert.equal(r.natures.competences.ajoutes, 1);
      assert.equal(w.nb(), 0);
    });
  }

  // The bounds of AD-personnages-progression-1: what sits on each limit enters, one step beyond is refused.
  const rangs = (n: number) => Array.from({ length: n }, (_, i) => ({ niveau: i + 1, xp: i * 10 }));
  test('on the limits it enters: twenty levels, talents at 2 and 20', async () => {
    const w = await monde();
    const f = FICHIER();
    Object.assign(f.progression[0].donnees, { table_xp: rangs(20), niveaux_talents: [2, 20], xp_par_niveau_suivant: 1 });
    const r = await w.importer(f);
    assert.deepEqual(r.refus, []);
    assert.equal(w.nb(), 1);
  });
  const audela: [string, (d: any) => void, string, string][] = [
    ['twenty-one levels', (d) => { d.table_xp = rangs(21); }, 'donnees.table_xp', 'au plus 20'],
    ['a talent at level 21', (d) => { d.niveaux_talents = [2, 21]; }, 'donnees.niveaux_talents', "des niveaux de 2 à 20, dans l'ordre, sans doublon"],
    ['a talent at level 1', (d) => { d.niveaux_talents = [1, 3]; }, 'donnees.niveaux_talents', "des niveaux de 2 à 20, dans l'ordre, sans doublon"],
    ['a talent level twice', (d) => { d.niveaux_talents = [3, 3]; }, 'donnees.niveaux_talents', "des niveaux de 2 à 20, dans l'ordre, sans doublon"],
    ['a null step beyond the table', (d) => { d.xp_par_niveau_suivant = 0; }, 'donnees.xp_par_niveau_suivant', 'au moins 1'],
    ['a fault inside a row, its path in full', (d) => { d.table_xp[2].xp = 'x'; }, 'donnees.table_xp.2.xp', 'nombre attendu'],
  ];
  for (const [quoi, casser, champ, raison] of audela) {
    test(`beyond the limits it is refused: ${quoi}`, async () => {
      const w = await monde();
      const f = FICHIER();
      casser(f.progression[0].donnees);
      const r = await w.importer(f);
      assert.deepEqual(r.refus.map((x: any) => [x.nature, x.champ, x.raison]), [['progression', champ, raison]]);
      assert.equal(w.nb(), 0);
    });
  }

  test("the universe's replaces the system's entirely; hidden, a player still receives it, not a hidden talent", async () => {
    const w = await monde();
    const systeme = FICHIER();
    assert.deepEqual((await w.importer(systeme, 'systeme')).refus, []);
    const univers = FICHIER();
    Object.assign(univers.progression[0].donnees, { table_xp: [{ niveau: 1, xp: 0 }, { niveau: 2, xp: 7 }], niveaux_talents: [] });
    assert.deepEqual((await w.importer(univers)).refus, []);
    const lues = async () => (await w.session('lea', 'GET', '/catalogue')).natures;
    assert.deepEqual((await lues()).progression.map((e: any) => e.donnees), [univers.progression[0].donnees]);
    const talent = univers.talents[0].cle as string;
    await w.session('antor', 'PUT', '/catalogue/progression/progression/masque', { masque: true, version: 1 });
    await w.session('antor', 'PUT', `/catalogue/talents/${talent}/masque`, { masque: true, version: 1 });
    const apres = await lues();
    assert.deepEqual(apres.progression.map((e: any) => e.donnees), [univers.progression[0].donnees]);
    assert.ok(!apres.talents.some((e: any) => e.cle === talent));
  });
});
