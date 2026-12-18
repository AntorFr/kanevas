import assert from 'node:assert/strict';
import { test } from 'node:test';

// Besoin (re-verification): the options of a character sheet (talents, techniques, free-technique choices) never carry the
// name, summary or description of an element the GM hid, for the linked player or for a GM in player mode; the GM outside
// player mode still sees them. Read at the door: GET /api/univers/:id/outils/swn/personnages/:pid.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { buildApp } = await import('../../app.js');
const { semerBouchon } = await import('../../bouchon/depart.js');
const { poserPersonnage } = await import('../../services/swn/personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

const one = (app: any, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
const ATTR = { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 };

async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  const cid = (u: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', u).id as number;
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const talent = (cle: string, nom: string) => app.db.prepare(
    `INSERT INTO swn_catalogue_talents (proprietaire, univers_id, cle, nom, resume, description, donnees, version_catalogue)
     VALUES ('univers', ?, ?, ?, ?, ?, '{"type":"non_combat"}', 'x')`).run(E, cle, nom, `Resume ${nom}`, `Description ${nom}`);
  const technique = (cle: string, nom: string) => app.db.prepare(
    `INSERT INTO swn_catalogue_techniques (proprietaire, univers_id, cle, nom, resume, description, donnees, version_catalogue)
     VALUES ('univers', ?, ?, ?, ?, ?, '{"discipline":"resonance","niveau":1}', 'x')`).run(E, cle, nom, `Resume ${nom}`, `Description ${nom}`);
  talent('talent-ouvert', 'Talent Ouvert');
  talent('talent-cache', 'Talent Cache');
  technique('technique-choisie', 'Technique Choisie');
  technique('technique-ouverte', 'Technique Ouverte');
  technique('technique-cachee', 'Technique Cachee');
  const creation = {
    methode: 'repartition', attributs: ATTR, espece: 'humain', historique: 'vagabond', mode_historique: 'rapide',
    gains_historique: [{ table: 'rapide', code: 'conduite' }, { table: 'rapide', code: 'bricolage' }],
    competences_psy: ['resonance', 'resonance'], techniques: ['lecture-de-surface'],
    talents: [{ id: 'coriace' }], loisir: 'visee', de_pv: 4, pv: 5,
  };
  const antor = { compteId: cid('antor') };
  // level 2: a talent level, the talent chosen is « sportif »
  const n2 = poserPersonnage(app.db, antor, E, {
    nom: 'Lune Deux', xp: 3, credits: 0, compteId: cid('lea'),
    histoire: { classe: 'medium', identite: { nom: 'Lune Deux' }, creation, niveaux: [{ niveau: 2, des: [3, 2], talent: { id: 'sportif' } }] },
  }).id;
  // level 3: Resonance 2 bought, one free technique due and chosen
  const n3 = poserPersonnage(app.db, antor, E, {
    nom: 'Lune Trois', xp: 7, credits: 0, compteId: cid('lea'),
    histoire: {
      classe: 'medium', identite: { nom: 'Lune Trois' }, creation,
      niveaux: [{ niveau: 2, des: [3, 2], talent: { id: 'sportif' } },
        { niveau: 3, des: [3, 2, 1], achats: [{ type: 'competence', id: 'resonance' }], techniques_gratuites: ['technique-choisie'] }],
    },
  }).id;
  const get = (u: string, pid: number, q = '') => app.inject({ method: 'GET', url: `/api/univers/${E}/outils/swn/personnages/${pid}${q}`,
    headers: { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` } });
  const masquer = (table: string, cle: string) => app.db.prepare(`UPDATE ${table} SET masque = 1 WHERE univers_id = ? AND cle = ?`).run(E, cle);
  const lier = (pid: number, u: string) => app.db.prepare('UPDATE swn_personnages SET compte_id = ? WHERE id = ?').run(cid(u), pid);
  return { app, get, masquer, lier, n2, n3 };
}
const ids = (l: any[]) => l.map((x) => x.id);

test('talent masque : absent des options du joueur lie, nom resume description compris ; les autres restent', async () => {
  const w = await monde();
  const avant = (await w.get('lea', w.n2)).json();
  assert.ok(ids(avant.options.talents.permis).includes('talent-cache'), 'sans masque, propose');
  assert.ok(ids(avant.options.talents.permis).includes('talent-ouvert'));
  w.masquer('swn_catalogue_talents', 'talent-cache');
  const lea = await w.get('lea', w.n2);
  assert.equal(lea.statusCode, 200);
  const t = lea.json().options.talents;
  assert.ok(!ids(t.permis).includes('talent-cache'), 'permis');
  assert.ok(!ids(t.exclus).includes('talent-cache'), 'exclus');
  assert.ok(ids(t.permis).includes('talent-ouvert'), 'le talent non masque reste');
  assert.ok(!/Talent Cache|Resume Talent Cache|Description Talent Cache/.test(lea.body), 'aucun texte du talent masque');
});

test('talent masque : le MJ hors mode joueur le voit, le MJ en mode joueur ne le voit pas', async () => {
  const w = await monde();
  w.masquer('swn_catalogue_talents', 'talent-cache');
  assert.ok(ids((await w.get('antor', w.n2)).json().options.talents.permis).includes('talent-cache'), 'MJ');
  w.lier(w.n2, 'mira');
  assert.ok(ids((await w.get('mira', w.n2)).json().options.talents.permis).includes('talent-cache'), 'MJ lie, hors mode joueur');
  const modeJ = await w.get('mira', w.n2, '?mode=joueur');
  assert.equal(modeJ.statusCode, 200);
  assert.ok(!ids(modeJ.json().options.talents.permis).includes('talent-cache'), 'MJ en mode joueur');
  assert.ok(!/Talent Cache|Description Talent Cache/.test(modeJ.body));
});

test('technique masquee : absente des techniques a acheter et des choix de techniques gratuites du joueur lie', async () => {
  const w = await monde();
  const avant = (await w.get('lea', w.n3)).json().options;
  assert.ok(ids(avant.techniques).includes('technique-cachee'), 'sans masque, achetable');
  assert.ok(ids(avant.gratuites.choix).includes('technique-cachee'), 'sans masque, choix');
  w.masquer('swn_catalogue_techniques', 'technique-cachee');
  const lea = await w.get('lea', w.n3);
  assert.equal(lea.statusCode, 200);
  const o = lea.json().options;
  assert.ok(!ids(o.techniques).includes('technique-cachee'), 'techniques');
  assert.ok(!ids(o.gratuites.choix).includes('technique-cachee'), 'gratuites.choix');
  assert.ok(ids(o.techniques).includes('technique-ouverte'), 'technique non masquee, achetable');
  assert.ok(ids(o.gratuites.choix).includes('technique-ouverte'), 'technique non masquee, choix');
  assert.ok(!/Technique Cachee|Resume Technique Cachee|Description Technique Cachee/.test(lea.body), 'aucun texte de la technique masquee');
});

test('technique masquee : le MJ la voit, le MJ en mode joueur non', async () => {
  const w = await monde();
  w.masquer('swn_catalogue_techniques', 'technique-cachee');
  const mj = (await w.get('antor', w.n3)).json().options;
  assert.ok(ids(mj.techniques).includes('technique-cachee'));
  assert.ok(ids(mj.gratuites.choix).includes('technique-cachee'));
  w.lier(w.n3, 'mira');
  const modeJ = await w.get('mira', w.n3, '?mode=joueur');
  assert.equal(modeJ.statusCode, 200);
  assert.ok(!ids(modeJ.json().options.techniques).includes('technique-cachee'));
  assert.ok(!ids(modeJ.json().options.gratuites.choix).includes('technique-cachee'));
  assert.ok(!/Technique Cachee/.test(modeJ.body));
});
