// Vérification indépendante de kanevas-carte-rendu-modes (B-121), écrite depuis le critère de sortie, à la porte :
// le calcul de trajet (portée 5 + 5 × moteur) et la garde des écritures que le serveur garde quel que soit le mode.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lire, type Monde, monde, appel, sql } from './monde-lot-cartes.js';

const api = (m: Monde, suite = '') => `/api/univers/${m.uid}/outils/swn/galaxie/galaxies/${m.gid}${suite}`;
const trajet = (m: Monde, compte: string, de: string, vers: string, moteur: number) =>
  lire(m, compte, api(m, `/trajet?depart=${de}&arrivee=${vers}&moteur=${moteur}&routes=publiques`));

/** Un saut isolé de `longueur` cases entre deux systèmes neufs, route publique. */
function saut(m: Monde, nom: string, q: number, longueur: number): [string, string] {
  const a = `${nom}-a`;
  const b = `${nom}-b`;
  for (const [i, cle] of [a, b].entries()) {
    sql(m, `INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (${m.gid}, ${m.uid}, '${cle}', '${cle}', ${q + i}, 120, 0.75, '#8b9bf0', '', 0, 0);`);
  }
  const id = (cle: string) => (m.app.db.prepare('SELECT id FROM swn_systemes WHERE galaxie_id = ? AND cle = ?').get(m.gid, cle) as { id: number }).id;
  m.app.db.prepare('INSERT INTO swn_routes (galaxie_id, univers_id, depuis_id, vers_id, publique, longueur) VALUES (?,?,?,?,1,?)').run(m.gid, m.uid, id(a), id(b), longueur);
  return [a, b];
}

test('moteur 1 : un saut de 10 cases passe, un de 11 est refusé avec les mots du serveur', async () => {
  const m = await monde();
  const [a, b] = saut(m, 'v10', 10, 10);
  const [c, d] = saut(m, 'v11', 20, 11);
  const ok = await trajet(m, 'antor', a, b, 1);
  assert.equal(ok.status, 200);
  assert.equal(ok.json.trouve, true);
  const non = await trajet(m, 'antor', c, d, 1);
  assert.equal(non.status, 200);
  assert.equal(non.json.trouve, false);
  assert.equal(non.json.libelle, 'Aucun trajet avec ce moteur.');
});

test('moteur 6 : portée 35, un saut de 35 passe, un de 36 est refusé', async () => {
  const m = await monde();
  const [a, b] = saut(m, 'v35', 10, 35);
  const [c, d] = saut(m, 'v36', 20, 36);
  assert.equal((await trajet(m, 'lea', a, b, 6)).json.trouve, true);
  assert.equal((await trajet(m, 'lea', c, d, 6)).json.trouve, false);
});

test('moteur 0 et moteur 7 : la route refuse (400), moteur absent de la plage', async () => {
  const m = await monde();
  const [a, b] = saut(m, 'vb', 10, 5);
  assert.equal((await trajet(m, 'lea', a, b, 0)).status, 400);
  assert.equal((await trajet(m, 'lea', a, b, 7)).status, 400);
});

test('deux systèmes identiques : aucun trajet ne sort de la route sans erreur 5xx', async () => {
  const m = await monde();
  const [a] = saut(m, 'vi', 10, 5);
  const r = await trajet(m, 'lea', a, a, 2);
  assert.ok(r.status < 500, `statut ${r.status}`);
});

test('la joueuse qui force une écriture (placer, route, zone) reçoit 403 et rien n\'est écrit', async () => {
  const m = await monde();
  const compte = () => ({
    s: (m.app.db.prepare('SELECT COUNT(*) n FROM swn_systemes WHERE galaxie_id = ?').get(m.gid) as { n: number }).n,
    z: (m.app.db.prepare('SELECT COUNT(*) n FROM swn_zones WHERE galaxie_id = ?').get(m.gid) as { n: number }).n,
  });
  const avant = compte();
  for (const [methode, suite, corps] of [
    ['POST', '/systemes', { nom: 'Intrus', q: 95, r: 95 }],
    ['POST', '/zones', { nom: 'Intruse', couleur: 'danger', secret: false, contour: [[3, -4], [6, -4], [6, -2], [3, -2]] }],
  ] as const) {
    for (const suffixe of ['', '?mode=joueur']) {
      const r = await appel(m, 'lea', methode, api(m, suite) + suffixe, corps);
      assert.equal(r.status, 403, `${suite}${suffixe}`);
    }
  }
  assert.deepEqual(compte(), avant);
});

test('la joueuse qui force le déplacement d\'un astre reçoit 403 et la position ne change pas', async () => {
  const m = await monde();
  sql(m, `INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (${m.gid}, ${m.uid}, 'vp-ouvert', 'Ouvert', 130, 131, 0.75, '#8b9bf0', '', 0, 0);`);
  const sid = (m.app.db.prepare("SELECT id FROM swn_systemes WHERE cle = 'vp-ouvert'").get() as { id: number }).id;
  m.app.db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille) VALUES (?,?,?,?,?,?,?)').run(sid, 'etoile', 'etoile', 'naine_jaune', 0, 0, 1);
  m.app.db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille) VALUES (?,?,?,?,?,?,?)').run(sid, 'mere', 'planete', 'rocheux', 2, 4, 1);
  const ast = m.app.db.prepare("SELECT version FROM swn_astres WHERE systeme_id = ? AND cle = 'mere'").get(sid) as { version: number };
  const url = api(m, '/interieur/130/131/astres/mere');
  const r = await appel(m, 'lea', 'PATCH', url, { orbite: 5, heure: 9, version: ast.version });
  assert.equal(r.status, 403, r.texte);
  const apres = m.app.db.prepare("SELECT orbite, heure FROM swn_astres WHERE systeme_id = ? AND cle = 'mere'").get(sid) as { orbite: number; heure: number };
  assert.deepEqual(apres, { orbite: 2, heure: 4 });
  // le MJ, lui, écrit par la même route : le refus tient au rôle
  const mj = await appel(m, 'antor', 'PATCH', url, { orbite: 5, heure: 9, version: ast.version });
  assert.equal(mj.status, 200, mj.texte);
});
