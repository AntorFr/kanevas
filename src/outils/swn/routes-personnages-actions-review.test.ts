import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Review of kanevas-personnages-monter-route, written from the exit criterion: POST …/personnages/:pid/actions on the seed
// (Marta Venn, level 1, 1 XP, linked to Léa; Mira is the GM; Roxane a player with no link). Expected values written by hand.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');
const { poserPersonnage } = await import('../../services/swn/personnages.js');
const { appliquerCatalogue } = await import('../../services/catalogues.js');

const INCONNU = "Ce choix n'existe pas dans le catalogue.";

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const one = (sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
  const cid = (u: string) => one('SELECT id FROM comptes WHERE username = ?', u).id as number;
  const E = one('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const B = `/api/univers/${E}/outils/swn/personnages`;
  const marta = one("SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const cookie = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const ligne = (pid: number) => one('SELECT histoire, etat_jeu, version, version_jeu, xp, libre, resultat FROM swn_personnages WHERE id = ?', pid);
  const post = (u: string, pid: number, payload: unknown, q = '') =>
    app.inject({ method: 'POST', url: `${B}/${pid}/actions${q}`, headers: cookie(u), payload: payload as any });
  /** The action at the current version. */
  const agir = (u: string, pid: number, action: unknown, q = '') => post(u, pid, { action, version: ligne(pid).version }, q);
  const ok = async (u: string, pid: number, action: unknown) => {
    const r = await agir(u, pid, action);
    assert.equal(r.statusCode, 200, `${JSON.stringify(action)} : ${r.body}`);
    return r.json() as any;
  };
  /** Refused by the module: 400 `action_refusee`, and the row is as before. */
  const refus = async (u: string, pid: number, action: unknown, message?: string, q = '') => {
    const avant = ligne(pid);
    const r = await agir(u, pid, action, q);
    assert.equal(r.statusCode, 400, `${JSON.stringify(action)} : ${r.body}`);
    assert.equal(r.json().code, 'action_refusee', r.body);
    if (message !== undefined) assert.equal(r.json().message, message);
    assert.deepEqual(ligne(pid), avant);
    return r;
  };
  const journal = async (pid: number) => ((await app.inject({ method: 'GET', url: `${B}/${pid}/journal`, headers: cookie('mira') })).json() as any).lignes as any[];
  const gestes = (pid: number) => (app.db.prepare('SELECT geste FROM historique WHERE personnage_id = ? ORDER BY id').all(pid) as any[]).map((l) => l.geste);
  const donner = async (xp: number) => {
    const r = await app.inject({ method: 'POST', url: `${B}/${marta}/xp`, headers: cookie('mira'), payload: { ajout: xp, version: ligne(marta).version } });
    assert.equal(r.statusCode, 200, r.body);
  };
  const masquer = (table: string, cle: string) =>
    assert.equal(app.db.prepare(`UPDATE ${table} SET masque = 1 WHERE univers_id = ? AND cle = ?`).run(E, cle).changes, 1);
  return { app, one, cid, E, B, marta, cookie, ligne, post, agir, ok, refus, journal, gestes, donner, masquer };
}

const PASSER = { geste: 'passer_niveau' };
const ANNULER = { geste: 'annuler_niveau' };

test('passer_niveau : refusé à 1 XP avec les mots du module, accepté après le don de Mira, etat_jeu et version_jeu intacts', async () => {
  const w = await monde();
  const depart = w.ligne(w.marta);
  const r = await w.refus('lea', w.marta, PASSER, 'Il manque 1 XP pour le niveau 2.');
  assert.equal(r.json().detail, 'xp_insuffisante');
  await w.donner(1);
  const avant = w.ligne(w.marta);
  const vue = await w.ok('lea', w.marta, PASSER);
  const apres = w.ligne(w.marta);
  assert.equal(vue.fiche.niveau, 2);
  assert.equal(vue.version, avant.version + 1);
  assert.equal(apres.version, avant.version + 1);
  assert.equal(apres.etat_jeu, depart.etat_jeu);
  assert.equal(apres.version_jeu, depart.version_jeu);
  assert.equal(JSON.parse(apres.resultat).fiche.niveau, 2, 'the cache follows');
  assert.ok(vue.fiche.etapes.some((e: any) => e.nom === 'Points de vie' && e.fait === false));
  assert.equal(w.gestes(w.marta).at(-1), 'passer_niveau');
});

test('passer_niveau : accepté à l’instant sous « libre », à 1 XP', async () => {
  const w = await monde();
  const r = await w.app.inject({ method: 'PUT', url: `${w.B}/${w.marta}/libre`, headers: w.cookie('mira'), payload: { libre: true, version: w.ligne(w.marta).version } });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal((await w.ok('lea', w.marta, PASSER)).fiche.niveau, 2);
});

test('un achat refusé par le module : 400 avec ses mots, rien d’écrit, aucune ligne de journal', async () => {
  const w = await monde();
  await w.donner(1);
  await w.ok('lea', w.marta, PASSER);
  const n = w.gestes(w.marta).length;
  // the fifth attribute improvement does not exist yet: an invented purchase the module refuses
  const r = await w.refus('lea', w.marta, { geste: 'annuler_achat', type: 'competence', id: 'conduite' }, 'Cet achat n\'a pas été fait à ce niveau.');
  assert.equal(r.json().detail, 'rien_a_annuler');
  await w.refus('lea', w.marta, { geste: 'poser_des_pv', niveau: 2, des: [7, 1] }, 'dés de PV : 2 dés de 1 à 6 attendus');
  assert.equal(w.gestes(w.marta).length, n);
});

test('PV et relance : Léa 403 et rien d’écrit, Mira acceptée, le journal dit relancer, même sur les mêmes dés', async () => {
  const w = await monde();
  await w.donner(1);
  await w.ok('lea', w.marta, PASSER);
  const pose = await w.ok('lea', w.marta, { geste: 'poser_des_pv', niveau: 2, des: [3, 4] });
  assert.deepEqual(pose.fiche.pv_niveau.des, [3, 4]);
  assert.equal(pose.droits.relancer, false);
  const avant = w.ligne(w.marta);
  const relance = { geste: 'relancer', jet: { type: 'pv_niveau', niveau: 2 }, des: [6, 6] };
  const refusee = await w.agir('lea', w.marta, relance);
  assert.equal(refusee.statusCode, 403, refusee.body);
  assert.equal(refusee.json().code, 'refuse');
  assert.deepEqual(w.ligne(w.marta), avant);
  // the GM in player mode is no GM
  assert.notEqual((await w.agir('mira', w.marta, relance, '?mode=joueur')).statusCode, 200);
  assert.deepEqual(w.ligne(w.marta), avant);
  for (let i = 0; i < 3; i++) assert.deepEqual((await w.ok('mira', w.marta, relance)).fiche.pv_niveau.des, [6, 6]);
  assert.equal(w.gestes(w.marta).filter((g) => g === 'relancer').length, 3);
  assert.match(JSON.stringify(await w.journal(w.marta)), /relanc/i);
});

test('version périmée : 409 personnage_modifie, rien d’écrit', async () => {
  const w = await monde();
  await w.donner(1);
  const v = w.ligne(w.marta).version;
  assert.equal((await w.post('lea', w.marta, { action: PASSER, version: v })).statusCode, 200);
  const avant = w.ligne(w.marta);
  const r = await w.post('lea', w.marta, { action: ANNULER, version: v });
  assert.equal(r.statusCode, 409);
  assert.equal(r.json().code, 'personnage_modifie');
  assert.deepEqual(w.ligne(w.marta), avant);
});

test('un non-lié et un non-membre : le 404 d’une route inconnue, même avec un corps faux ; rien d’écrit', async () => {
  const w = await monde();
  w.app.db.prepare("INSERT INTO comptes (username, cree_le) VALUES ('etranger', 'x')").run();
  const avant = w.ligne(w.marta);
  for (const u of ['roxane', 'etranger']) {
    const ref = await w.app.inject({ method: 'POST', url: `${w.B}/${w.marta}/inconnue`, headers: w.cookie(u), payload: {} });
    for (const corps of [{ action: PASSER, version: avant.version }, { action: { geste: 'relancer' }, version: 999 }, { action: 4 }]) {
      const r = await w.post(u, w.marta, corps);
      assert.equal(r.statusCode, 404, `${u} ${r.body}`);
      assert.equal(r.body, ref.body);
    }
  }
  assert.equal((await w.post('mira', 999999, { action: PASSER, version: 1 })).statusCode, 404);
  assert.deepEqual(w.ligne(w.marta), avant);
});

test('annuler_niveau recule niveau par niveau, puis il n’y a plus rien à annuler', async () => {
  const w = await monde();
  await w.donner(4); // 5 XP: level 3
  await w.ok('lea', w.marta, PASSER);
  await w.ok('lea', w.marta, PASSER);
  assert.equal((await w.ok('lea', w.marta, ANNULER)).fiche.niveau, 2);
  assert.equal((await w.ok('lea', w.marta, ANNULER)).fiche.niveau, 1);
  assert.equal((await w.refus('lea', w.marta, ANNULER, 'Aucun niveau à annuler.')).json().detail, 'rien_a_annuler');
});

test('hors de la liste : changer_creation et un geste d’équipement rendent action_inconnue ; les fautes de forme, invalide avec champ', async () => {
  const w = await monde();
  const avant = w.ligne(w.marta);
  for (const geste of ['changer_creation', 'ajouter_objet', 'toString', '__proto__']) {
    const r = await w.agir('mira', w.marta, { geste });
    assert.equal(r.statusCode, 400, geste);
    assert.equal(r.json().code, 'action_inconnue', geste);
  }
  const v = avant.version;
  const fautes: [unknown, string][] = [
    [{ version: v }, 'action'], [{ action: [], version: v }, 'action'], [{ action: {}, version: v }, 'action.geste'],
    [{ action: { geste: 'acheter', type: 'competence', id: 3 }, version: v }, 'action.id'],
    [{ action: { geste: 'poser_pv', niveau: 1.5, pv: 3 }, version: v }, 'action.niveau'],
    [{ action: PASSER }, 'version'], [{ action: PASSER, version: String(v) }, 'version'],
    [{ action: PASSER, version: v, xp: 100 }, 'xp'],
  ];
  for (const [corps, champ] of fautes) {
    const r = await w.post('mira', w.marta, corps);
    assert.equal(r.statusCode, 400, JSON.stringify(corps) + r.body);
    assert.equal(r.json().code, 'invalide', JSON.stringify(corps));
    assert.equal(r.json().champ, champ, JSON.stringify(corps));
  }
  assert.deepEqual(w.ligne(w.marta), avant);
});

test('talent masqué : Léa (et Mira en mode joueur liée) reçoivent les mots d’un inconnu, Mira hors mode joueur le prend', async () => {
  const w = await monde();
  await w.donner(1);
  await w.ok('lea', w.marta, PASSER);
  w.masquer('swn_catalogue_talents', 'sportif');
  const talent = (id: string) => ({ geste: 'choisir_talent', id, niveau: 1 });
  const masque = await w.refus('lea', w.marta, talent('sportif'), INCONNU);
  const inconnu = await w.refus('lea', w.marta, talent('talent-qui-nexiste-pas'), INCONNU);
  assert.equal(masque.body, inconnu.body);
  await w.refus('mira', w.marta, talent('talent-qui-nexiste-pas'), INCONNU);
  const vue = await w.ok('mira', w.marta, talent('sportif'));
  assert.equal(JSON.parse(w.ligne(w.marta).histoire).niveaux[0].talent.id, 'sportif');
  assert.ok(Object.values(vue.fiche.talents).some((t: any) => t.id === 'sportif' && t.pris_au === 2 && t.niveau === 1));
  w.app.db.prepare('UPDATE swn_personnages SET compte_id = ? WHERE id = ?').run(w.cid('mira'), w.marta);
  await w.refus('mira', w.marta, talent('sportif'), INCONNU, '?mode=joueur');
});

test('compétence masquée : achat et bonus de talent refusés à Léa comme un inconnu ; l’offre du talent ne la nomme plus', async () => {
  const w = await monde();
  await w.donner(1);
  await w.ok('lea', w.marta, PASSER);
  w.masquer('swn_catalogue_competences', 'conduite');
  const a = await w.refus('lea', w.marta, { geste: 'acheter', type: 'competence', id: 'conduite' }, INCONNU);
  const b = await w.refus('lea', w.marta, { geste: 'acheter', type: 'competence', id: 'nage' }, INCONNU);
  assert.equal(a.body, b.body);
  await w.refus('lea', w.marta, { geste: 'choisir_talent', id: 'sportif', niveau: 1, competence_bonus: 'conduite' }, INCONNU);
  w.masquer('swn_catalogue_competences', 'visee'); // the one bonus skill of « Tireur d'élite »: the talent goes with it
  await w.refus('lea', w.marta, { geste: 'choisir_talent', id: 'tireur-d-elite', niveau: 1 }, INCONNU);
});

test('personnage rompu de la conformité : l’achat est refusé avec la première rupture, annuler le niveau 3 la répare', async () => {
  const w = await monde();
  const marta = JSON.parse(w.ligne(w.marta).histoire);
  const { id } = poserPersonnage(w.app.db, { compteId: w.cid('antor') }, w.E, {
    nom: 'Sile Varo', xp: 7, compteId: w.cid('lea'),
    histoire: {
      ...marta,
      niveaux: [
        { niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'conduite' }], des: [3, 4] },
        { niveau: 3, achats: [{ type: 'competence', id: 'bagarre' }], des: [2, 5, 6] },
      ],
    },
  });
  const exemple = JSON.parse(readFileSync(new URL('./exemples/catalogue-essai-personnages.json', import.meta.url), 'utf8'));
  exemple.competences.find((c: any) => c.cle === 'bagarre').donnees.psychique = true;
  appliquerCatalogue(w.app.db, { compteId: w.cid('antor') }, { niveau: 'univers', id: w.E }, 'swn/personnages', exemple);
  await w.refus('lea', id, { geste: 'acheter', type: 'competence', id: 'conduite' }, "Le niveau 3 achète Bagarre-0, qui n'est plus possible.");
  const vue = await w.ok('lea', id, ANNULER);
  assert.equal(vue.fiche.niveau, 2);
  assert.deepEqual(vue.problemes, []);
});

test('psychique importé (Résonance 0), niveau 2 : la dernière technique se prend gratuite, ne s’achète pas, et part avec la discipline', async () => {
  const w = await monde();
  const { id } = poserPersonnage(w.app.db, { compteId: w.cid('antor') }, w.E, {
    nom: 'Ise Daun', xp: 2, compteId: w.cid('lea'),
    histoire: {
      classe: 'medium', identite: { nom: 'Ise Daun' }, niveaux: [],
      creation: { methode: 'import', instantane: { niveau: 1, attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10 }, competences: { resonance: 0 }, talents: [], techniques: [], pv_max: 6 } },
    },
  });
  const version_jeu = w.ligne(id).version_jeu;
  const etat = w.ligne(id).etat_jeu;
  await w.ok('lea', id, PASSER);
  await w.ok('lea', id, { geste: 'acheter', type: 'competence', id: 'resonance' });
  const achat = await w.agir('lea', id, { geste: 'acheter', type: 'technique', id: 'lecture-de-surface' });
  assert.equal(achat.statusCode, 400, achat.body);
  assert.match(achat.json().message, /en prendre une gratuite au lieu de l'acheter/);
  const gratuites = () => JSON.parse(w.ligne(id).histoire).niveaux[0].techniques_gratuites ?? [];
  const prendre = { geste: 'prendre_technique_gratuite', id: 'lecture-de-surface' };
  await w.ok('lea', id, prendre);
  assert.deepEqual(gratuites(), ['lecture-de-surface']);
  await w.ok('lea', id, { geste: 'retirer_technique_gratuite', id: 'lecture-de-surface' });
  assert.deepEqual(gratuites(), []);
  assert.deepEqual(w.gestes(id).slice(-2), ['prendre_technique_gratuite', 'retirer_technique_gratuite']);
  await w.ok('lea', id, prendre);
  await w.ok('lea', id, { geste: 'annuler_achat', type: 'competence', id: 'resonance' });
  assert.deepEqual(gratuites(), []);
  assert.equal(w.ligne(id).version_jeu, version_jeu);
  assert.equal(w.ligne(id).etat_jeu, etat);
});
