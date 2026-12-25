import assert from 'node:assert/strict';
import { test } from 'node:test';

// Tests d'ensemble de kanevas-personnages-jouer, écrits depuis le critère de sortie de la fiche (B-178, B-189, B-192, R-7, AD-personnages-3, 8)
// — pas depuis le code. Porte : PUT /api/univers/:id/outils/swn/personnages/:pid/jeu et les GET qui le relisent, sur la graine du bouchon
// (Éneria d'essai : Mira et Antor MJ, Léa et Roxane joueuses ; Marta Venn liée à Léa, 7 PV au maximum ; Orlan Pike sans joueur ;
// Teo non membre). Attendus en dur.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { buildApp } = await import('../../app.js');
const { semerBouchon } = await import('../../bouchon/depart.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

const one = (app: any, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  const cid = (u: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', u).id as number;
  const cookie = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const B = `/api/univers/${E}/outils/swn/personnages`;
  const marta = one(app, "SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const orlan = one(app, "SELECT id FROM swn_personnages WHERE cle = 'orlan-pike'").id as number;
  const get = (u: string, url: string) => app.inject({ method: 'GET', url: B + url, headers: cookie(u) });
  const put = (u: string, id: number | string, payload: unknown) => app.inject({ method: 'PUT', url: `${B}/${id}/jeu`, headers: cookie(u), payload: payload as any });
  const etat = (id: number) => one(app, 'SELECT etat_jeu, version, version_jeu FROM swn_personnages WHERE id = ?', id);
  const nbLignes = (id: number) => (one(app, "SELECT COUNT(*) AS n FROM historique WHERE personnage_id = ?", id).n as number);
  return { app, cookie, B, marta, orlan, get, put, etat, nbLignes };
}

test('B-178 B-192 : Léa retire des PV à Marta ; la vue relue dit 3 PV, version_jeu +1, et son journal gagne une ligne lisible par elle et par le MJ', async () => {
  const w = await monde();
  const v = (await w.get('lea', `/${w.marta}`)).json();
  assert.equal(v.version_jeu, w.etat(w.marta).version_jeu);
  const avantLignes = (await w.get('lea', `/${w.marta}/journal`)).json().lignes.length;
  const r = await w.put('lea', w.marta, { version_jeu: v.version_jeu, etat_jeu: { pv_actuels: 3 } });
  assert.equal(r.statusCode, 200);
  assert.equal(r.json().version_jeu, v.version_jeu + 1);
  const relu = (await w.get('lea', `/${w.marta}`)).json();
  assert.equal(relu.etat_jeu.pv_actuels, 3);
  assert.equal(relu.fiche.pv.max, 7);
  for (const u of ['lea', 'mira']) {
    const j = (await w.get(u, `/${w.marta}/journal`)).json().lignes;
    assert.equal(j.length, avantLignes + 1, u);
  }
});

test('B-178 B-192 : deux écritures successives, chacune avec la version rendue, font deux lignes ; la version de l’histoire ne bouge jamais', async () => {
  const w = await monde();
  const a = w.etat(w.marta);
  const l0 = w.nbLignes(w.marta);
  const r1 = await w.put('lea', w.marta, { version_jeu: a.version_jeu, etat_jeu: { pv_actuels: 6 } });
  assert.equal(r1.statusCode, 200);
  const r2 = await w.put('lea', w.marta, { version_jeu: r1.json().version_jeu, etat_jeu: { pv_actuels: 6, tension: 2 } });
  assert.equal(r2.statusCode, 200);
  assert.equal(w.nbLignes(w.marta), l0 + 2);
  const b = w.etat(w.marta);
  assert.equal(b.version, a.version);
  assert.equal(b.version_jeu, a.version_jeu + 2);
  assert.deepEqual(JSON.parse(b.etat_jeu), { pv_actuels: 6, tension: 2 });
});

test('R-7 : l’écriture de Léa et celle de Mira sur la même version — la seconde est un conflit, rien n’est écrit, aucune ligne de plus', async () => {
  const w = await monde();
  const v = w.etat(w.marta).version_jeu;
  assert.equal((await w.put('lea', w.marta, { version_jeu: v, etat_jeu: { pv_actuels: 4 } })).statusCode, 200);
  const apres = w.etat(w.marta);
  const l = w.nbLignes(w.marta);
  const r = await w.put('mira', w.marta, { version_jeu: v, etat_jeu: { pv_actuels: 1 } });
  assert.equal(r.statusCode, 409);
  assert.equal(r.json().code, 'personnage_modifie');
  assert.deepEqual(w.etat(w.marta), apres);
  assert.equal(w.nbLignes(w.marta), l);
});

test('bords : une version d’avance sur la réelle est aussi refusée sans écriture', async () => {
  const w = await monde();
  const avant = w.etat(w.marta);
  const r = await w.put('lea', w.marta, { version_jeu: avant.version_jeu + 1, etat_jeu: { pv_actuels: 2 } });
  assert.equal(r.statusCode, 409);
  assert.deepEqual(w.etat(w.marta), avant);
});

test('bords : les PV tombent à 0, jamais en dessous ; au-dessus de 7 ils sont ramenés au maximum', async () => {
  const w = await monde();
  const v = w.etat(w.marta).version_jeu;
  const r0 = await w.put('lea', w.marta, { version_jeu: v, etat_jeu: { pv_actuels: 0 } });
  assert.equal(r0.statusCode, 200);
  assert.equal(JSON.parse(w.etat(w.marta).etat_jeu).pv_actuels, 0);
  const neg = await w.put('lea', w.marta, { version_jeu: v + 1, etat_jeu: { pv_actuels: -1 } });
  assert.ok(neg.statusCode === 400 || (neg.statusCode === 200 && JSON.parse(w.etat(w.marta).etat_jeu).pv_actuels === 0), String(neg.statusCode));
  const haut = await w.put('mira', w.marta, { version_jeu: w.etat(w.marta).version_jeu, etat_jeu: { pv_actuels: 8 } });
  assert.equal(haut.statusCode, 200);
  assert.equal(JSON.parse(w.etat(w.marta).etat_jeu).pv_actuels ?? 7, 7);
});

test('B-178 : une charge d’objet utilisée est gardée, puis « recharger » (état plein) la rend', async () => {
  const w = await monde();
  const vue = (await w.get('lea', `/${w.marta}`)).json();
  const arme = vue.fiche.equipement?.find?.((l: any) => /Pistolet d'essai/.test(l.nom)) ?? vue.fiche.armes?.find?.((l: any) => /Pistolet d'essai/.test(l.nom));
  assert.ok(arme, 'Pistolet d’essai dans la vue');
  const ligne = String(arme.ligne);
  const r = await w.put('lea', w.marta, { version_jeu: vue.version_jeu, etat_jeu: { lignes: { [ligne]: { charges_restantes: 9 } } } });
  assert.equal(r.statusCode, 200);
  assert.equal(JSON.parse(w.etat(w.marta).etat_jeu).lignes[ligne].charges_restantes, 9);
  const r2 = await w.put('lea', w.marta, { version_jeu: r.json().version_jeu, etat_jeu: {} });
  assert.equal(r2.statusCode, 200);
  assert.equal(JSON.parse(w.etat(w.marta).etat_jeu).lignes?.[ligne]?.charges_restantes, undefined);
});

test('R-10 : Roxane (autre membre), Teo (non membre) et Léa sur Orlan sont refusés comme une route inconnue, sans écriture', async () => {
  const w = await monde();
  for (const [u, id] of [['roxane', w.marta], ['teo', w.marta], ['lea', w.orlan], ['roxane', w.orlan]] as const) {
    const avant = w.etat(id);
    const l = w.nbLignes(id);
    const r = await w.put(u, id, { version_jeu: avant.version_jeu, etat_jeu: { pv_actuels: 1 } });
    assert.equal(r.statusCode, 404, `${u} ${id}`);
    assert.deepEqual(w.etat(id), avant);
    assert.equal(w.nbLignes(id), l);
  }
});

test('R-10 : un MJ qui joue en mode Joueur sans être lié est refusé sans écriture', async () => {
  const w = await monde();
  const avant = w.etat(w.orlan);
  const r = await w.app.inject({ method: 'PUT', url: `${w.B}/${w.orlan}/jeu?mode=joueur`, headers: w.cookie('mira'), payload: { version_jeu: avant.version_jeu, etat_jeu: { pv_actuels: 1 } } });
  assert.equal(r.statusCode, 404);
  assert.deepEqual(w.etat(w.orlan), avant);
});

test('R-10 : Léa dont le lien est défait entre sa lecture et son écriture est refusée, sans écriture', async () => {
  const w = await monde();
  const v = (await w.get('lea', `/${w.marta}`)).json().version_jeu;
  w.app.db.prepare('UPDATE swn_personnages SET compte_id = NULL WHERE id = ?').run(w.marta);
  const avant = w.etat(w.marta);
  const l = w.nbLignes(w.marta);
  const r = await w.put('lea', w.marta, { version_jeu: v, etat_jeu: { pv_actuels: 1 } });
  assert.equal(r.statusCode, 404);
  assert.deepEqual(w.etat(w.marta), avant);
  assert.equal(w.nbLignes(w.marta), l);
  assert.equal((await w.get('lea', `/${w.marta}`)).statusCode, 404);
});

test('AD-personnages-8 : un jet n’est ni reçu ni stocké — aucune route de jet ne répond, et un jet glissé dans l’état est refusé', async () => {
  const w = await monde();
  const avant = w.etat(w.marta);
  for (const [m, p] of [['POST', 'jets'], ['POST', 'jet'], ['PUT', 'jets'], ['POST', 'jeu/jets'], ['POST', 'lancer']] as const) {
    const r = await w.app.inject({ method: m, url: `${w.B}/${w.marta}/${p}`, headers: w.cookie('lea'), payload: { competence: 'pilotage', total: 12, des: [6, 6] } });
    assert.equal(r.statusCode, 404, `${m} ${p}`);
  }
  const r = await w.put('lea', w.marta, { version_jeu: avant.version_jeu, etat_jeu: { jets: [{ total: 12 }] } });
  assert.equal(r.statusCode, 400);
  assert.deepEqual(w.etat(w.marta), avant);
});

// Verification: E-45 « Charges » says the catalogue's `a_zero_charge` effects apply at zero. Invented armour: DEX tests −1,
// and −3 once its 3 charges are empty.
test('E-45 : la dernière charge d’une armure utilisée, la réponse porte le malus « sans charge » ; « recharger » le retire', async () => {
  const w = await monde();
  const { appliquerCatalogue } = await import('../../services/catalogues.js');
  const { poserPersonnage } = await import('../../services/swn/personnages.js');
  const antor = { compteId: one(w.app, "SELECT id FROM comptes WHERE username = 'antor'").id as number };
  const lea = one(w.app, "SELECT id FROM comptes WHERE username = 'lea'").id as number;
  const univers = one(w.app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  appliquerCatalogue(w.app.db, antor, { niveau: 'univers', id: univers }, 'swn/personnages', {
    catalogue: 'swn/personnages', version: '2026-12-essai-zero-charge',
    equipement: [{ cle: 'harnais-d-essai', nom: 'Harnais d’essai', donnees: { categorie: 'armure', ca: 15, enc: 2, charges: 3, effet_calc: { tests_attribut: { DEX: -1 }, a_zero_charge: { tests_attribut: { DEX: -3 } } } } }],
  });
  const { id } = poserPersonnage(w.app.db, antor, univers, {
    nom: 'Vel d’essai', xp: 0, credits: 0, compteId: lea,
    histoire: {
      classe: 'lame', identite: { nom: 'Vel d’essai' },
      creation: {
        methode: 'repartition', attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 }, espece: 'humain', historique: 'vagabond', mode_historique: 'rapide',
        gains_historique: [{ table: 'rapide', code: 'conduite' }, { table: 'rapide', code: 'bricolage' }],
        talents: [{ id: 'coriace' }, { id: 'tireur-d-elite', competence_bonus: 'visee', source: 'guerrier' }], loisir: 'visee', de_pv: 4,
      },
      equipement: [{ ligne: 1, id: 'harnais-d-essai' }],
    } as any,
  });
  const avant = (await w.get('lea', `/${id}`)).json();
  assert.equal(avant.fiche.malus_tests.DEX, -1);
  const vide = await w.put('lea', id, { version_jeu: avant.version_jeu, etat_jeu: { lignes: { 1: { charges_restantes: 0 } } } });
  assert.equal(vide.statusCode, 200);
  assert.equal(vide.json().fiche.malus_tests.DEX, -3);
  const pleine = await w.put('lea', id, { version_jeu: vide.json().version_jeu, etat_jeu: {} });
  assert.equal(pleine.statusCode, 200);
  assert.equal(pleine.json().fiche.malus_tests.DEX, -1);
});
