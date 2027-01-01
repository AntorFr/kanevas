import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { migrate, openDb } from './db.js';
import { versionsSource } from '../services/swn/calcul-vaisseau.js';
import { calculer } from '../outils/swn/regles/vaisseau.js';
import type { CoqueResolue, ElementResolu, LigneResolue } from '../outils/swn/regles/vaisseau.js';

// 0059 (AD-blindage-1 (3)): the cost of the reinforced plating is the effect's own; stored `blindage_renforce` rows go to 0 / 0.
const SRC = new URL('./migrations/', import.meta.url).pathname;
function dossierJusqua(max: number): string {
  const dir = join(mkdtempSync(join(tmpdir(), 'mig-')), 'm') + '/';
  mkdirSync(dir);
  for (const f of readdirSync(SRC)) if (/^\d{4}-.+\.sql$/.test(f) && Number(f.slice(0, 4)) <= max) copyFileSync(SRC + f, dir + f);
  return dir;
}

const base: ElementResolu = { cout: 0, puissance: 0, masse: 0, x_cout: false, x_puissance: false, x_masse: false, pv: 0, ca: 0, limite: 0 };
const coque = { cle: 'c2', nom: 'C2', classe: 2, cout: 300000, pv: 5, ca: 10, puissance: 20, masse: 20, emports: 3, facteur_cout: 5, facteur_puissance: 2, facteur_masse: 3, vitesse: 3, armure: 5 } as CoqueResolue;
const ligne = (r: { puissance: number; masse: number }): LigneResolue =>
  ({ nature: 'modifications', cle: 'blindage', nom: 'blindage', quantite: 1, element: { ...base, effet: 'blindage_renforce', valeur: 0, limite: 1, puissance: r.puissance, masse: r.masse } });

test('0059 : montée depuis 0058, les lignes blindage_renforce (système et univers) passent à 0 / 0, rien d’autre ne bouge', () => {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(58));
  db.prepare("INSERT INTO systemes_jeu (id, nom, cree_le) VALUES (1, 'S', '2026-11-01T00:00:00.000Z')").run();
  db.prepare("INSERT INTO univers (id, nom, cle, cree_le, systeme_id) VALUES (1, 'U', 'univ-essai', '2026-11-01T00:00:00.000Z', 1)").run();
  db.prepare("INSERT INTO outils_systeme (systeme_id, outil, version_catalogue) VALUES (1, 'swn/vaisseaux', '4')").run();
  db.prepare("INSERT INTO outils_univers (univers_id, outil, version_catalogue) VALUES (1, 'swn/vaisseaux', '7')").run();
  const ins = (niveau: 'systeme' | 'univers', cle: string, extra: Record<string, unknown> = {}) => {
    const cols: Record<string, unknown> = { proprietaire: niveau, ...(niveau === 'systeme' ? { systeme_id: 1 } : { univers_id: 1 }), cle, nom: `N ${cle}`,
      cout: 700, puissance: 1, masse: 1, pv: 0, ca: 0, limite: 1, x_cout: 0, x_puissance: 0, x_masse: 0, version: 3, version_catalogue: 'v1', effet: 'blindage_renforce', valeur: 0, ...extra };
    db.prepare(`INSERT INTO swn_catalogue_modifications (${Object.keys(cols).join(', ')}) VALUES (${Object.keys(cols).map(() => '?').join(', ')})`).run(...Object.values(cols) as never[]);
  };
  ins('systeme', 'bl-sys');
  ins('univers', 'bl-uni');
  ins('univers', 'bl-uni-sans-cout', { puissance: 0, masse: 0 }); // already free: stays
  ins('systeme', 'armure-sys', { effet: 'armure', valeur: 2 });
  ins('univers', 'armure-uni', { effet: 'armure', valeur: 2 });
  ins('univers', 'sans-effet', { effet: null, valeur: null });
  ins('univers', 'surdim', { effet: 'surdimensionne', valeur: null, puissance: 2, masse: 1.5 });
  const lire = () => db.prepare('SELECT * FROM swn_catalogue_modifications ORDER BY rowid').all() as Array<Record<string, unknown>>;
  const avant = lire();
  const avantV = versionsSource(db, 1);
  const avantOutils = [db.prepare('SELECT * FROM outils_systeme').all(), db.prepare('SELECT * FROM outils_univers').all()];

  assert.deepEqual(migrate(db), [59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74]);
  assert.deepEqual(db.pragma('foreign_key_check'), []);

  const apres = lire();
  assert.equal(apres.length, avant.length);
  for (const [i, a] of avant.entries()) {
    const b = apres[i]!;
    if (a.effet === 'blindage_renforce') assert.deepEqual(b, { ...a, puissance: 0, masse: 0 }, `${a.cle} : 0 / 0, le reste de la ligne (version comprise) intact`);
    else assert.deepEqual(b, a, `${a.cle} inchangée`);
  }
  assert.deepEqual(apres.filter((r) => r.effet === 'blindage_renforce').map((r) => [r.proprietaire, r.puissance, r.masse]), [['systeme', 0, 0], ['univers', 0, 0], ['univers', 0, 0]]);
  assert.deepEqual(versionsSource(db, 1), avantV, 'la version du catalogue ne bouge pas');
  assert.equal(avantV.catalogue, '4.7');
  assert.deepEqual([db.prepare('SELECT * FROM outils_systeme').all(), db.prepare('SELECT * FROM outils_univers').all()], avantOutils);

  // the calculation: the effect's own cost is 1 Power and 1 Mass, once. The line at 0 / 0 (after) pays it once; the line at 1 / 1 (before) paid it twice.
  const ligneAvant = avant.find((r) => r.cle === 'bl-uni')!;
  const ligneApres = apres.find((r) => r.cle === 'bl-uni')!;
  const R = { porteeSaut: 5 };
  const seule = calculer(coque, [ligne(ligneApres as never)], R);
  assert.equal(coque.puissance - seule.puissanceLibre, 1, 'après : −1 Puissance'); assert.equal(coque.masse - seule.masseLibre, 1, 'après : −1 Masse');
  const double = calculer(coque, [ligne(ligneAvant as never)], R);
  assert.equal(coque.puissance - double.puissanceLibre, 2, 'avant : −2 Puissance (double paiement)'); assert.equal(coque.masse - double.masseLibre, 2, 'avant : −2 Masse (double paiement)');
});
