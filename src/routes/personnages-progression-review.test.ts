import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Review of kanevas-personnages-progression-calcul, by the routes: rights, version and form answer before the absence of a
// progression; the import of an existing character is refused too; a talent added to a level already passed is a step once the
// levels above are undone (AD-personnages-17).
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('../outils/swn/monde-personnages.js');
const { creerJeton } = await import('../services/jetons.js');
const { encoderSession, SESSION_COOKIE } = await import('../services/session.js');

/* eslint-disable @typescript-eslint/no-explicit-any */
const T = 'swn/personnages';
const PERSONNAGES = readFileSync(new URL('../outils/swn/exemples/personnages-essai.json', import.meta.url), 'utf8');
const CATALOGUE = readFileSync(new URL('../outils/swn/exemples/catalogue-essai-personnages.json', import.meta.url), 'utf8');

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const un = (sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as any;
  const cid = (u: string) => un('SELECT id FROM comptes WHERE username = ?', u).id as number;
  const E = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const jeton = creerJeton(app.db, cid('antor'), E, { nom: 'T', dureeJours: 30, outils: [T] }, app.horloge()).valeur;
  const porte = async (url: string, payload: unknown) => {
    const r = await app.inject({ method: 'PUT', url: `/api/v1/univers/${E}${url}`,
      headers: { authorization: `Bearer ${jeton}` }, payload: payload as any });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as any;
  };
  const session = async (qui: string, method: 'GET' | 'PUT' | 'POST' | 'PATCH', url: string, payload?: unknown) => {
    const r = await app.inject({ method, url: `/api/univers/${E}/outils/${T}${url}`, payload: payload as any,
      headers: { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(qui), groups: [] }))}` } });
    return [r.statusCode, (r.body === "" || r.body.startsWith("<") ? undefined : r.json()) as any] as const;
  };
  const ligne = (cle: string) => un('SELECT * FROM swn_personnages WHERE cle = ?', cle);
  const retirer = () => app.db.prepare('DELETE FROM swn_catalogue_progression').run();
  return { app, porte, session, ligne, retirer };
}

/** The five writes that recompute, each well formed, against the counters of `l` moved by `decalage`. */
const ecritures = (l: any, decalage = 0): [string, 'PUT' | 'POST' | 'PATCH', unknown][] => [
  ['jeu', 'PUT', { version_jeu: l.version_jeu + decalage, etat_jeu: { pv_actuels: 3 } }],
  ['actions', 'POST', { action: { geste: 'passer_niveau' }, version: l.version + decalage }],
  ['xp', 'POST', { ajout: 1, version: l.version + decalage }],
  ['libre', 'PUT', { libre: true, version: l.version + decalage }],
  ['identite', 'PATCH', { nom: 'Autre', version: l.version + decalage }],
];

test('without a progression: rights and version answer first, as they do with one; nothing is written', async () => {
  const w = await monde();
  w.retirer();
  const marta = w.ligne('marta-venn'), orlan = w.ligne('orlan-pike');   // Marta is Léa's, Orlan nobody's
  const reponses = async (qui: string, l: any, decalage = 0) => {
    const sorties: Record<string, unknown> = {};
    for (const [porte, methode, corps] of ecritures(l, decalage)) {
      const [s, v] = await w.session(qui, methode, `/${l.id}/${porte}`, corps);
      sorties[porte] = s === 404 ? 404 : [s, v?.code];
    }
    return sorties;
  };

  assert.deepEqual(await reponses('lea', orlan), { jeu: 404, actions: 404, xp: 404, libre: 404, identite: 404 });
  assert.deepEqual(await reponses('lea', marta), {
    jeu: [400, 'progression_absente'], actions: [400, 'progression_absente'], xp: [403, 'refuse'], libre: [403, 'refuse'],
    identite: [400, 'progression_absente'],
  });
  const perimee = [409, 'personnage_modifie'];
  assert.deepEqual(await reponses('antor', marta, 1), { jeu: perimee, actions: perimee, xp: perimee, libre: perimee, identite: perimee });
  // A 404 is the unregistered path’s, not JSON. A malformed body keeps its own refusal.
  const [s, v] = await w.session('antor', 'POST', `/${marta.id}/xp`, { ajout: 0, version: marta.version });
  assert.deepEqual([s, v.champ], [400, 'ajout']);
  assert.deepEqual([w.ligne('marta-venn'), w.ligne('orlan-pike')], [marta, orlan]);
});

test('without a progression: the import refuses a new and a changed character on `histoire`, and writes neither', async () => {
  const w = await monde();
  const connu = JSON.parse(PERSONNAGES).personnages[0];
  const envoyer = (...personnages: unknown[]) => w.porte(`/outils/${T}/personnages`, { personnages });
  assert.deepEqual((await envoyer(connu)).refus, []);
  const avant = w.ligne(connu.cle);
  w.retirer();
  const r = await envoyer({ ...connu, xp: connu.xp + 1 }, { ...connu, cle: 'nouveau' });
  const raison = "La progression n'est pas au catalogue.";
  assert.deepEqual(r.refus, [{ cle: connu.cle, champ: 'histoire', raison }, { cle: 'nouveau', champ: 'histoire', raison }]);
  assert.deepEqual(w.ligne(connu.cle), avant);
  assert.equal(w.ligne('nouveau'), undefined);
});

test('a talent added to a level already passed: no problem, and a step once the level above is undone', async () => {
  const w = await monde();
  const orlan = () => w.ligne('orlan-pike');   // levels 2 (talent) and 3 (none), on the trial
  const id = orlan().id;
  assert.equal((await w.session('antor', 'PUT', `/${id}/libre`, { libre: true, version: orlan().version }))[0], 200);
  const passer = await w.session('antor', 'POST', `/${id}/actions`, { action: { geste: 'passer_niveau' }, version: orlan().version });
  assert.equal(passer[0], 200);

  // Another table, at the universe's level, whose only difference is a talent at level 3.
  const f = JSON.parse(CATALOGUE);
  f.progression[0].donnees.niveaux_talents = [2, 3, 6, 9];
  assert.deepEqual((await w.porte(`/outils/${T}/catalogue?niveau=univers`, { version: 'autre', catalogue: f.catalogue, progression: f.progression })).refus, []);

  const [, avant] = await w.session('antor', 'GET', `/${id}`);
  assert.equal(avant.fiche.niveau, 4);
  assert.deepEqual(avant.problemes, []);
  assert.equal(avant.fiche.etapes.find((e: any) => e.nom === 'Un talent'), undefined);

  const [s, apres] = await w.session('antor', 'POST', `/${id}/actions`, { action: { geste: 'annuler_niveau' }, version: orlan().version });
  assert.equal(s, 200);
  assert.equal(apres.fiche.niveau, 3);
  assert.deepEqual(apres.problemes, []);
  assert.deepEqual(apres.fiche.etapes.find((e: any) => e.nom === 'Un talent'), { nom: 'Un talent', fait: false });
  assert.ok(apres.options.talents.permis.length > 0);
});
