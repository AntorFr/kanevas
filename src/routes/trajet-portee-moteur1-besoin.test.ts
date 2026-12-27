// kanevas-carte-rendu-modes (critère amendé) : la route de calcul de trajet, à moteur 1 et portée par défaut (5 + 5 × moteur = 10),
// accepte un saut de 10 cases et refuse un saut de 11 ; elle refuse toujours un moteur sous 1. Attendus littéraux.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lire, type Monde, monde, sql } from './monde-lot-cartes.js';

const api = (m: Monde, suite = '') => `/api/univers/${m.uid}/outils/swn/galaxie/galaxies/${m.gid}${suite}`;
const trajet = (m: Monde, compte: string, de: string, vers: string, moteur: number) =>
  lire(m, compte, api(m, `/trajet?depart=${de}&arrivee=${vers}&moteur=${moteur}&routes=publiques`));

/** Deux paires de systèmes isolées : a-b relié sur 10 cases, c-d sur 11 cases, routes publiques. */
function poser(m: Monde): void {
  const sys = (cle: string, q: number) =>
    `INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (${m.gid}, ${m.uid}, '${cle}', '${cle}', ${q}, 90, 0.75, '#8b9bf0', '', 0, 0);`;
  sql(m, sys('zz-a', 1) + sys('zz-b', 2) + sys('zz-c', 3) + sys('zz-d', 4));
  const id = (cle: string) => (m.app.db.prepare('SELECT id FROM swn_systemes WHERE galaxie_id = ? AND cle = ?').get(m.gid, cle) as { id: number }).id;
  const route = (x: string, y: string, longueur: number) =>
    m.app.db.prepare('INSERT INTO swn_routes (galaxie_id, univers_id, depuis_id, vers_id, publique, longueur) VALUES (?,?,?,?,1,?)')
      .run(m.gid, m.uid, id(x), id(y), longueur);
  route('zz-a', 'zz-b', 10);
  route('zz-c', 'zz-d', 11);
}

test('moteur 1 : la route de trajet accepte un saut de 10 cases', async () => {
  const m = await monde();
  poser(m);
  const r = await trajet(m, 'lea', 'zz-a', 'zz-b', 1);
  assert.equal(r.status, 200);
  assert.equal(r.json.trouve, true);
  assert.equal(r.json.cases, 10);
});

test('moteur 1 : la route de trajet refuse un saut de 11 cases', async () => {
  const m = await monde();
  poser(m);
  const r = await trajet(m, 'lea', 'zz-c', 'zz-d', 1);
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { trouve: false, libelle: 'Aucun trajet avec ce moteur.' });
});

test('moteur 2 : le même saut de 11 cases passe (portée 15), pour un MJ comme pour une joueuse', async () => {
  const m = await monde();
  poser(m);
  for (const compte of ['antor', 'lea']) assert.equal((await trajet(m, compte, 'zz-c', 'zz-d', 2)).json.trouve, true, compte);
});

test('la route refuse un moteur sous 1 (0) : 400, aucun trajet', async () => {
  const m = await monde();
  poser(m);
  const r = await trajet(m, 'lea', 'zz-a', 'zz-b', 0);
  assert.equal(r.status, 400);
});
