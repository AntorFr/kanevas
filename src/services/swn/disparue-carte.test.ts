import assert from 'node:assert/strict';
import { test } from 'node:test';

// carte-allure : la carte de la galaxie dessine l'étoile disparue de la carte de référence (anneau pointillé, lueur
// éteinte) ; la lecture des blocs le dit d'un système dont l'étoile principale porte `disparue: true` (B-122).
process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { migrate, openDb } = await import('../../db/db.js');
const { semerMondeOutilsSwn } = await import('../../outils/swn/monde-carte-spatiale.js');
const { lireBlocs } = await import('./lecture-carte.js');
const { viderCacheBlocs } = await import('./cache-blocs.js');

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  assert.equal(semerMondeOutilsSwn(db), true);
  viderCacheBlocs();
  const q = (sql: string, ...a: unknown[]) => db.prepare(sql).all(...a) as any[];
  const cid = (u: string) => q('SELECT id FROM comptes WHERE username=?', u)[0].id as number;
  const univers = q('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai")[0].id as number;
  const g = q('SELECT id FROM swn_galaxies WHERE univers_id = ?', univers)[0].id as number;
  const systemes = q('SELECT id, cle, q, r FROM swn_systemes WHERE galaxie_id = ? ORDER BY id', g) as { id: number; cle: string; q: number; r: number }[];
  const etoile = (systemeId: number, rang: number, aspect: object) => db.prepare(
    "INSERT INTO swn_astres (systeme_id, cle, genre, etoile_rang, type, orbite, heure, taille, aspect) VALUES (?, ?, 'etoile', ?, 'naine_rouge', 0, 0, 1, ?)",
  ).run(systemeId, `etoile-${rang}`, rang, JSON.stringify(aspect));
  return { db, univers, g, systemes, etoile, antor: { compteId: cid('antor'), modeJoueur: false } };
}
const R0 = { bx: -11, by: -11 }, R1 = { bx: 0, by: 0 };
const R2 = { bx: 0, by: 0 }, R3 = { bx: 11, by: 11 };
const lus = (w: ReturnType<typeof monde>) => [...lireBlocs(w.db, w.antor, w.univers, w.g, R0, R1).systemes, ...lireBlocs(w.db, w.antor, w.univers, w.g, R2, R3).systemes];

test('un système dont l’étoile principale est disparue est dit disparu, les autres ne portent pas la clé', () => {
  const w = monde();
  const [a, b] = w.systemes;
  assert.ok(a && b, 'deux systèmes dans le bouchon');
  w.etoile(a.id, 0, { disparue: true });
  w.etoile(b.id, 0, { disparue: false });
  const vus = lus(w);
  assert.equal(vus.find((s) => s.cle === a.cle)?.disparue, true);
  assert.equal('disparue' in (vus.find((s) => s.cle === b.cle) ?? {}), false);
});

test('une compagne disparue ne rend pas le système disparu : seule l’étoile principale compte', () => {
  const w = monde();
  const [a] = w.systemes;
  w.etoile(a!.id, 0, {});
  w.etoile(a!.id, 1, { disparue: true });
  assert.equal('disparue' in (lus(w).find((s) => s.cle === a!.cle) ?? {}), false);
});
