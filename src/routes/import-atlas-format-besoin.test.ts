import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// Review of kanevas-carte-rendu-atlas-format-import (B-122, P-30, AD-atlas-format-1, AD-104). Based on (AD-atlas-1, AD-atlas-3, B-95, P-25): one request, one
// transaction, the same twice, and an invalid atlas writes nothing.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApi } = await import('./monde-routes-api.js');
const { SEMIS_CARTE_SPATIALE, avecCarteSpatiale } = await import('../outils/swn/monde-carte-spatiale.js');
const { semerMondeApi } = await import('./monde-routes-api.js');
const { creerJeton } = await import('../services/jetons.js');
const { trouverCompte } = await import('../services/comptes.js');
const { creerGalaxie } = await import('../services/swn/galaxies.js');
const { lireInterieur } = await import('../services/swn/interieur.js');
const { creerFiche } = await import('../services/fiches.js');
const { modifierAstre } = await import('../services/swn/ecriture-systeme.js');
const { graineDe } = await import('../wasm/coeur.js');

const G = 'swn/galaxie';
const ESSAI = fileURLToPath(new URL('../outils/swn/exemples/atlas-essai.json', import.meta.url));
const atlas = () => JSON.parse(readFileSync(ESSAI, 'utf8'));

async function monde() {
  const app = await monterApi(avecCarteSpatiale());
  assert.equal(semerMondeApi(app.db, SEMIS_CARTE_SPATIALE), true);
  const id = (n: string) => trouverCompte(app.db, n)!.id;
  const un = (sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as any;
  const E = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const gal = creerGalaxie(app.db, id('antor'), E, { titre: 'Galaxie du bord' }).id;
  // The seed is drawn at random at creation: fix it, so that the window of drawn neighbours below is the same every run.
  app.db.prepare('UPDATE swn_galaxies SET graine = ? WHERE id = ?').run('kanevas-neutre-1', gal);
  const tok = (compte: string, outils?: string[]) => creerJeton(app.db, id(compte), E, { nom: 'T', dureeJours: 30, outils }, app.horloge());
  const req = (valeur: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: unknown) =>
    app.inject({ method, url: `/api/import/v1/univers/${E}${url}`, headers: { authorization: `Bearer ${valeur}` }, payload: payload as any });
  const t = tok('antor', [G]).valeur;
  const galaxie = await req(t, 'PUT', `/outils/swn/galaxie/galaxies/${gal}`, {
    systemes: [{ cle: 'vael', nom: 'Vael', q: 0, r: 0 }, { cle: 'oran', nom: 'Oran', q: 3, r: 0 }],
  });
  assert.equal(galaxie.statusCode, 200, galaxie.body);
  const put = (corps: unknown, cle = 'vael', lot?: number, valeur = t, g = gal) =>
    req(valeur, 'PUT', `/outils/swn/galaxie/galaxies/${g}/systemes/${cle}/atlas${lot ? `?lot=${lot}` : ''}`, corps);
  const ouvrir = async () => (await req(t, 'POST', `/lots?outil=${G}`)).json().lotId as number;
  const acteur = { compteId: id('antor') };
  const interieur = (q: number, r: number) => lireInterieur(app.db, acteur, E, gal, q, r);
  // Every row of the swn tables, to compare the base byte for byte.
  const dump = () => JSON.stringify(['swn_systemes', 'swn_astres', 'swn_formations', 'swn_galaxies', 'swn_routes', 'swn_zones']
    .map((tb) => app.db.prepare(`SELECT * FROM ${tb} ORDER BY 1`).all()));
  const astres = () => app.db.prepare('SELECT cle, genre, version, version_importee, fiche_id FROM swn_astres ORDER BY id').all() as any[];
  const fiche = (cle: string) => {
    const f = creerFiche(app.db, id('antor'), E, { type: 'lieu', titre: `Fiche ${cle}` });
    app.db.prepare('UPDATE fiches SET cle = ? WHERE id = ?').run(cle, f.id);
    return f.id as number;
  };
  return { app, id, E, gal, tok, req, put, ouvrir, un, t, interieur, dump, astres, fiche };
}

const lignes = (w: any) => JSON.stringify(['swn_systemes', 'swn_astres', 'swn_formations'].map((tb) => w.app.db.prepare(`SELECT * FROM ${tb} ORDER BY 1`).all()));
const total = (j: any, k: string) => Object.values(j.natures).reduce((a: number, c: any) => a + c[k], 0) as number;

const nouveau = () => ({
  transition: 14.5,
  voile: '#112233',
  etoiles: [
    { cle: 'soleil-essai', type: 'orange', nom: 'Soleil', taille: 1 },
    { cle: 'soleil-bis', type: 'naine_rouge', nom: 'Bis', rang: 1, orbite: 6, heure: 3, taille: 0.5, etat: 'disparue' },
  ],
  corps: [{
    cle: 'planete-un', type: 'tellurique', nom: 'Planète', orbite: 3.5, heure: 2.25, taille: 1, etoile: 'soleil-essai',
    lunes: [{ cle: 'lune-gaz', type: 'gazeuse', nom: 'Lune gaz', orbite: 0.4, heure: 6, taille: 0.3 }],
  }],
  zones: [
    { cle: 'ceinture', forme: 'anneau', nom: 'Ceinture', parametres: { de: 6, a: 7 }, etoile: 'soleil-bis' },
    { cle: 'nuage-un', forme: 'nuage', nom: 'Nuage', parametres: { orbite: 5, heure: 2, voile: { couleur: '#aabbcc', force: 0.5 }, lentille: { force: 1.5, couleur: '#ffffff' } } },
  ],
  points: [{ cle: 'comete-essai', type: 'comete', nom: 'Comète', orbite: 12, heure: 10, taille: 0.2, etoile: 'soleil-bis' }],
});

test("rejeu d'un atlas de l'ancien format : même rapport deux fois, tout inchangé, voile et étoiles par défaut", async () => {
  const w = await monde();
  w.fiche('fiche-essai');
  const r1 = await w.put(atlas());
  assert.equal(r1.statusCode, 200, r1.body);
  assert.equal(r1.json().appliquee, true);
  const base = lignes(w);
  const r2 = await w.put(atlas());
  const r3 = await w.put(atlas());
  assert.equal(r2.json().appliquee, true);
  assert.equal(total(r2.json(), 'inchangees'), 7);
  assert.equal(total(r2.json(), 'creees') + total(r2.json(), 'mises_a_jour') + total(r2.json(), 'refusees'), 0);
  assert.deepEqual(r3.json().natures, r2.json().natures);
  assert.equal(lignes(w), base);
  assert.equal(w.un("SELECT voile v FROM swn_systemes WHERE cle = 'vael' AND q = 0").v, null);
  assert.equal(w.un("SELECT etoile_rang e FROM swn_formations WHERE cle = 'ceinture-essai'").e, 0);
});

test('nouveau format : chaque champ dans sa colonne, rejeu tout inchangé', async () => {
  const w = await monde();
  const r = await w.put(nouveau());
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().appliquee, true, r.body);
assert.equal(w.un("SELECT voile v FROM swn_systemes WHERE cle = 'vael' AND q = 0").v, '#112233');
  assert.equal(w.un("SELECT etoile_rang e FROM swn_formations WHERE cle = 'ceinture'").e, 1);
  assert.equal(w.un("SELECT etoile_rang e FROM swn_astres WHERE cle = 'comete-essai'").e, 1);
  assert.equal(JSON.parse(w.un("SELECT aspect a FROM swn_astres WHERE cle = 'soleil-bis'").a).disparue, true);
  assert.equal(w.un("SELECT type t FROM swn_astres WHERE cle = 'lune-gaz'").t, 'gazeuse');
  const p = JSON.parse(w.un("SELECT parametres p FROM swn_formations WHERE cle = 'nuage-un'").p);
  assert.deepEqual([p.voile, p.lentille], [{ couleur: '#aabbcc', force: 0.5 }, { force: 1.5, couleur: '#ffffff' }]);
  const base = lignes(w);
  const r2 = await w.put(nouveau());
  assert.equal(r2.json().appliquee, true, r2.body);
  assert.equal(total(r2.json(), 'creees') + total(r2.json(), 'mises_a_jour') + total(r2.json(), 'refusees'), 0, r2.body);
  assert.equal(lignes(w), base);
});

test('voile : null remet le ciel neutre, majuscules normalisées, forme fausse refusée avec son chemin', async () => {
  const w = await monde();
  const a: any = nouveau();
  a.voile = '#AABBCC';
  assert.equal((await w.put(a)).json().appliquee, true);
  assert.equal(w.un("SELECT voile v FROM swn_systemes WHERE cle = 'vael' AND q = 0").v, '#aabbcc');
  a.voile = null;
  const r = await w.put(a);
  assert.equal(r.json().appliquee, true, r.body);
  assert.equal(w.un("SELECT voile v FROM swn_systemes WHERE cle = 'vael' AND q = 0").v, null);
  for (const mauvais of ['rouge', '#abc', 12]) {
    const avant = lignes(w);
    a.voile = mauvais;
    const x = await w.put(a);
    assert.equal(x.json().appliquee, false);
    assert.deepEqual(x.json().refus.map((f: any) => f.chemin), ['voile']);
    assert.equal(lignes(w), avant);
  }
});

test('refus : étoile inconnue, etat inconnu, etat sur un corps, etat contradictoire ; rien écrit', async () => {
  const w = await monde();
  assert.equal((await w.put(nouveau())).json().appliquee, true);
  const base = lignes(w);
  const cas: Array<[(a: any) => void, string]> = [
    [(a) => { a.zones[0].etoile = 'inconnue'; }, 'zones[0].etoile'],
    [(a) => { a.points[0].etoile = 'inconnue'; }, 'points[0].etoile'],
    [(a) => { a.etoiles[1].etat = 'detruite'; }, 'etoiles[1].etat'],
    [(a) => { a.etoiles[1].aspect = { disparue: false }; }, 'etoiles[1].etat'],
    [(a) => { a.corps[0].etat = 'disparue'; }, 'corps[0].etat'],
    [(a) => { a.corps[0].lunes[0].etat = 'disparue'; }, 'corps[0].lunes[0].etat'],
    [(a) => { a.points[0].etat = 'disparue'; }, 'points[0].etat'],
    [(a) => { a.zones[1].parametres.lentille.force = 9; }, 'zones[1].parametres'],
    [(a) => { a.corps[0].lunes[0].type = 'inconnu'; }, 'corps[0].lunes[0].type'],
  ];
  for (const [mut, chemin] of cas) {
    const a = nouveau();
    mut(a);
    const r = await w.put(a);
    assert.equal(r.statusCode, 200, r.body);
    assert.equal(r.json().appliquee, false, chemin);
    assert.ok(r.json().refus.some((f: any) => f.chemin === chemin), `${chemin} : ${r.body}`);
    assert.equal(lignes(w), base, chemin);
  }
});

test("hors_synchro : voile et étoile d'une zone changés dans Kanevas puis changés par le fichier, tout annulé", async () => {
  const w = await monde();
  assert.equal((await w.put(nouveau())).json().appliquee, true);
  // The GM edits the system in Kanevas: its version moves past the import's.
  w.app.db.prepare('UPDATE swn_systemes SET version = version + 1 WHERE cle = ? AND q = 0').run('vael');
  const avant = lignes(w);
  const a: any = nouveau();
  a.voile = '#445566';
  a.corps[0].orbite = 4;
  const r = await w.put(a);
  assert.equal(r.json().appliquee, false);
  assert.ok(r.json().refus.some((f: any) => f.code === 'hors_synchro' && f.chemin === 'voile'), r.body);
  assert.equal(lignes(w), avant);
  // Same voile as the row: no conflict even though the row was edited.
  const b: any = nouveau();
  assert.equal((await w.put(b)).json().appliquee, true);
  // A zone's star is not changed by the file once the row exists.
  const c: any = nouveau();
  c.zones[0].etoile = 'soleil-essai';
  const x = await w.put(c);
  assert.equal(x.json().appliquee, false);
  assert.ok(x.json().refus.some((f: any) => f.chemin === 'zones[0]' || f.chemin === 'zones[0].etoile'), x.body);
  assert.equal(lignes(w), avant);
});

// Reopening (option A): voile and lentille may be said on the zone or in parametres, same result written in parametres.
const VOILE = { couleur: '#aabbcc', force: 0.5 };
const LENTILLE = { force: 1.5, couleur: '#ffffff' };
const parametresDe = (w: any, cle: string) => JSON.parse(w.un('SELECT parametres p FROM swn_formations WHERE cle = ?', cle).p);

test('voile et lentille sur la zone : écrits dans parametres, même résultat que la forme parametres, rejeu inchangé', async () => {
  const sur = await monde();
  const a: any = nouveau();
  a.zones[1].parametres = { orbite: 5, heure: 2 };
  a.zones[1].voile = VOILE;
  a.zones[1].lentille = LENTILLE;
  const r = await sur.put(a);
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().appliquee, true, r.body);
  const p = parametresDe(sur, 'nuage-un');
  assert.deepEqual([p.voile, p.lentille], [VOILE, LENTILLE]);
  const base = lignes(sur);
  const r2 = await sur.put(a);
  assert.equal(r2.json().appliquee, true, r2.body);
  assert.equal(total(r2.json(), 'creees') + total(r2.json(), 'mises_a_jour') + total(r2.json(), 'refusees'), 0, r2.body);
  assert.equal(lignes(sur), base);
  // The parametres form, replayed over the rows written by the zone form: unchanged too.
  const r3 = await sur.put(nouveau());
  assert.equal(r3.json().appliquee, true, r3.body);
  assert.equal(total(r3.json(), 'mises_a_jour') + total(r3.json(), 'refusees'), 0, r3.body);
  assert.equal(lignes(sur), base);
  // And the same bytes as the parametres form on a fresh base.
  const dans = await monde();
  assert.equal((await dans.put(nouveau())).json().appliquee, true);
  assert.deepEqual(parametresDe(dans, 'nuage-un'), p);
});

test('voile de zone : force absente non écrite, valeur invalide refusée au chemin de la zone, rien écrit', async () => {
  const w = await monde();
  const a: any = nouveau();
  a.zones[1].parametres = { orbite: 5, heure: 2 };
  a.zones[1].voile = { couleur: '#112233' };
  assert.equal((await w.put(a)).json().appliquee, true);
  assert.equal(parametresDe(w, 'nuage-un').voile.couleur, '#112233');
  // The default force is applied by the core on reading, never written.
  assert.equal(parametresDe(w, 'nuage-un').voile.force, undefined);
  const base = lignes(w);
  const cas: Array<[(z: any) => void, string]> = [
    [(z) => { z.voile = { couleur: '#112233', force: 1.1 }; }, 'zones[1].voile'],
    [(z) => { z.voile = { couleur: '#12', force: 0.5 }; }, 'zones[1].voile'],
    [(z) => { z.voile = 'rouge'; }, 'zones[1].voile'],
    [(z) => { z.lentille = { force: 2.1 }; }, 'zones[1].lentille'],
    [(z) => { z.voile = { couleur: '#112233', force: 0.5 }; z.parametres.voile = { couleur: '#445566', force: 0.5 }; }, 'zones[1].voile'],
  ];
  for (const [mut, chemin] of cas) {
    const b: any = nouveau();
    b.zones[1].parametres = { orbite: 5, heure: 2 };
    mut(b.zones[1]);
    const r = await w.put(b);
    assert.equal(r.statusCode, 200, r.body);
    assert.equal(r.json().appliquee, false, chemin);
    assert.ok(r.json().refus.some((f: any) => f.chemin === chemin), `${chemin} : ${r.body}`);
    assert.equal(lignes(w), base, chemin);
  }
});

test('voile ou lentille sur un anneau : refusés au chemin de la clé, rien écrit', async () => {
  const w = await monde();
  assert.equal((await w.put(nouveau())).json().appliquee, true);
  const base = lignes(w);
  for (const cle of ['voile', 'lentille']) {
    const a: any = nouveau();
    a.zones[0][cle] = cle === 'voile' ? VOILE : LENTILLE;
    const r = await w.put(a);
    assert.equal(r.json().appliquee, false, cle);
    assert.ok(r.json().refus.some((f: any) => f.chemin === `zones[0].${cle}`), `${cle} : ${r.body}`);
    assert.equal(lignes(w), base, cle);
  }
});

test('voile de zone changé après modification du MJ : hors_synchro, tout annulé', async () => {
  const w = await monde();
  const a: any = nouveau();
  a.zones[1].parametres = { orbite: 5, heure: 2 };
  a.zones[1].voile = VOILE;
  assert.equal((await w.put(a)).json().appliquee, true);
  w.app.db.prepare('UPDATE swn_formations SET version = version + 1 WHERE cle = ?').run('nuage-un');
  const avant = lignes(w);
  a.zones[1].voile = { couleur: '#445566', force: 0.2 };
  const r = await w.put(a);
  assert.equal(r.json().appliquee, false, r.body);
  assert.ok(r.json().refus.some((f: any) => f.code === 'hors_synchro'), r.body);
  assert.equal(lignes(w), avant);
});
