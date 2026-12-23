import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// Relecture serveur de la carte 0.65.0 (kanevas-carte-normes-serveur): the refusals of a field's aspect, the bounds of the
// rank round a body, and the size of a photograph — what the service and the import said but no test held.
process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { migrate, openDb } = await import('../../db/db.js');
const { semerBouchon } = await import('../../bouchon/depart.js');
const { viderCacheBlocs } = await import('./cache-blocs.js');
const { lireInterieur } = await import('./interieur.js');
const { tailleScene } = await import('./illustration.js');
const { materiauxValides } = await import('./elements-aspect.js');
const { plagesDe } = await import('../../outils/swn/regles/forme.js');
const E = await import('./ecriture-systeme.js');
const L = await import('./ecriture-elements.js');
const { photoValide } = L;

const lire = (n: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../../rust/modules/coeur/tests/fixtures/${n}`, import.meta.url)), 'utf8'));
const FS = lire('generation-systemes.json');
const FG = lire('generation-galaxie.json');
const cible = FS.systemes[0].entree as { q: number; r: number };

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  assert.equal(semerBouchon(db), true);
  viderCacheBlocs();
  const q = (sql: string, ...a: unknown[]) => db.prepare(sql).all(...a) as any[];
  const univers = q('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai")[0].id as number;
  const g = q('SELECT id FROM swn_galaxies WHERE univers_id = ?', univers)[0].id as number;
  for (const t of ['swn_routes', 'swn_zones', 'swn_systemes']) db.prepare(`DELETE FROM ${t} WHERE galaxie_id=?`).run(g);
  db.prepare('UPDATE swn_galaxies SET graine=?, densite_defaut=?, visible=1 WHERE id=?').run(FS.graine, FG.densites.defaut, g);
  for (const z of FG.densites.zones) {
    db.prepare("INSERT INTO swn_zones (galaxie_id, univers_id, cle, nom, contour, couleur, densite, secret, plages) VALUES (?,?,?,?, '[]', 'rouge', ?, 0, ?)")
      .run(g, univers, z.nom, z.nom, z.densite, JSON.stringify(plagesDe(z.hexagones)));
  }
  const mj = { compteId: q('SELECT id FROM comptes WHERE username=?', 'antor')[0].id as number };
  const ver = () => q('SELECT version FROM swn_galaxies WHERE id=?', g)[0].version as number;
  const AS = [db, mj, univers, g, cible.q, cible.r] as const;
  E.ancrer(db, mj, univers, g, cible.q, cible.r, { versionSysteme: ver() });
  const p = E.ajouterAstre(...AS, { genre: 'planete', nom: 'Mère', orbite: 2, heure: 3 }).cle!;
  const nb = () => q('SELECT count(*) AS n FROM swn_elements')[0].n as number;
  return { db, mj, univers, g, AS, p, nb, lire: () => lireInterieur(db, mj, univers, g, cible.q, cible.r) };
}
const erreur = (f: () => unknown): any => { try { f(); } catch (e) { return e; } assert.fail('aucune erreur'); };

test('matières d’un champ : 1 à 16 paires, nom de 1 à 32 caractères, poids dans ]0 ; 100]', () => {
  const paire = (n: string, p: number): [string, number] => [n, p];
  assert.deepEqual(materiauxValides([paire('a', 100), paire('x'.repeat(32), 0.5)]), [['a', 100], ['x'.repeat(32), 0.5]]);
  assert.equal(materiauxValides(Array.from({ length: 16 }, (_, i) => paire(`m${i}`, 1)))?.length, 16);
  for (const mauvais of [
    [], Array.from({ length: 17 }, (_, i) => paire(`m${i}`, 1)), 'glace', [['a']], [['a', 1, 2]], [['', 1]], [['x'.repeat(33), 1]],
    [['a', 0]], [['a', 100.5]], [['a', -1]], [['a', Number.NaN]], [['a', '1']], [[1, 1]], null,
  ]) assert.equal(materiauxValides(mauvais), null, JSON.stringify(mauvais));
});

test('aspect d’un champ au service : matières et photo ne s’écrivent que sur un champ, la photo hors des bornes du cœur est refusée sans rien écrire', () => {
  const w = monde();
  const bonne = { genre: 'asteroides', mode: 'amas', nombre: 40, eclat: 1.5, couleurs: ['#aa8866', '#554433'] };
  const ok = L.ajouterElement(...w.AS, { genre: 'amas', nom: 'Champ', sur: w.p, aspect: { materiaux: [['glace', 1]], photo: bonne } });
  assert.equal(w.nb(), 1);
  const lu = w.lire().elements.find((e: any) => e.cle === ok.cle);
  assert.deepEqual(lu.aspect.materiaux, [['glace', 1]]);
  assert.deepEqual(lu.aspect.photo, photoValide(bonne));

  const photoAutre = erreur(() => L.ajouterElement(...w.AS, { genre: 'vaisseau', nom: 'Nef', aspect: { photo: bonne } }));
  assert.deepEqual([photoAutre.code, photoAutre.champ], ['invalide', 'aspect']);
  assert.match(photoAutre.message, /champ d'astéroïdes/);
  const photoFausse = erreur(() => L.ajouterElement(...w.AS, { genre: 'amas', nom: 'Faux', aspect: { photo: { ...bonne, nombre: 1e9 } } }));
  assert.deepEqual([photoFausse.code, photoFausse.champ], ['invalide', 'aspect']);
  assert.match(photoFausse.message, /^Valeur refusée/);
  const matieresVides = erreur(() => L.ajouterElement(...w.AS, { genre: 'amas', nom: 'Vide', aspect: { materiaux: [] } }));
  assert.match(matieresVides.message, /1 à 16 paires/);
  const cleInconnue = erreur(() => L.ajouterElement(...w.AS, { genre: 'amas', nom: 'Autre', aspect: { rayon: 3 } }));
  assert.equal(cleInconnue.code, 'invalide');
  assert.equal(w.nb(), 1, 'aucun refus n’écrit une ligne');
});

test('rang autour d’un corps : au-dessus de 0 et au plus 1000, heure de 0 à moins de 12, l’un sans l’autre refusé', () => {
  const w = monde();
  const pose = (o: Record<string, unknown>) => L.ajouterElement(...w.AS, { genre: 'amas', nom: `N${w.nb()}`, sur: w.p, ...o });
  pose({ orbite: 1000, heure: 11.99 });
  pose({ orbite: 0.5, heure: 0 });
  for (const mauvais of [
    { orbite: 1000.5, heure: 1 }, { orbite: 0, heure: 1 }, { orbite: -1, heure: 1 }, { orbite: 1, heure: 12 }, { orbite: 1, heure: -0.1 },
    { orbite: 1 }, { heure: 1 }, { orbite: Number.NaN, heure: 1 }, { orbite: '2', heure: 1 },
  ]) {
    const e = erreur(() => pose(mauvais));
    assert.equal(e.code, 'invalide', JSON.stringify(mauvais));
    assert.equal(e.detail, 'orbite_invalide', JSON.stringify(mauvais));
  }
  assert.equal(w.nb(), 2);
  const plan = erreur(() => pose({ plan: { x: 1, y: 1 } }));
  assert.equal(plan.champ, 'sur', 'un corps et un point du plan à la fois');
});

test('photographie d’un corps : 4 de large pour 3 de haut, la largeur au plus 2048', () => {
  assert.deepEqual(tailleScene(64), { largeur: 85, hauteur: 64 });
  assert.deepEqual(tailleScene(768), { largeur: 1024, hauteur: 768 });
  assert.deepEqual(tailleScene(1536), { largeur: 2048, hauteur: 1536 });
  assert.deepEqual(tailleScene(2048), { largeur: 2048, hauteur: 1536 });
});
