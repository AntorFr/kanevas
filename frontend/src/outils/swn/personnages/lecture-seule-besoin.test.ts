// The read-only sheet of E-24 (ecrans/historique.tsx) depends on neither the rolls nor the controls of play, through no chain
// of imports (fiche kanevas-personnages-jouer-ecran, reopened by the merge proof); two modules of the folder never differ by
// case only (`./Gestes` and `./gestes` are one file on a case-insensitive disk).
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const FRONT = join(ICI, '../../..');

/** Every module reached from `depart` by relative value imports and re-exports (`import type` is erased by the build). */
function atteints(depart: string): string[] {
  const vus = new Set<string>();
  const file = [join(FRONT, depart)];
  while (file.length > 0) {
    const f = file.pop()!;
    if (vus.has(f)) continue;
    vus.add(f);
    if (!/\.tsx?$/.test(f)) continue;
    for (const m of readFileSync(f, 'utf8').matchAll(/^\s*(?:import|export)\s+(?!type\s)(?:[^'";]*?\sfrom\s+)?['"](\.[^'"]+)['"]|\bimport\(\s*['"](\.[^'"]+)['"]/gm)) {
      const base = join(dirname(f), (m[1] ?? m[2])!.replace(/\.js$/, ''));
      const cible = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((s) => base + s).find((c) => /\.[a-z]+$/.test(c) && existsSync(c));
      assert.ok(cible, `${relative(FRONT, f)} : ${m[1] ?? m[2]} introuvable`);
      file.push(cible);
    }
  }
  return [...vus].map((f) => relative(FRONT, f));
}

const DE_JEU = ['jets.tsx', 'controles.tsx', 'jeu.tsx', 'FournisseurEnJeu.tsx'].map((f) => `outils/swn/personnages/${f}`);

describe('E-24, la fiche en lecture seule', () => {
  it('ne dépend par aucune chaîne d’imports des jets ni des commandes de jeu', () => {
    const l = atteints('ecrans/historique.tsx');
    assert.ok(l.includes('outils/swn/personnages/Contenus.tsx'), 'le parcours atteint la fiche');
    assert.deepEqual(l.filter((f) => DE_JEU.includes(f)), []);
  });

  it('le parcours d’imports voit les commandes de jeu depuis la page de E-45', () => {
    const l = atteints('outils/swn/personnages/Page.tsx');
    for (const f of DE_JEU) assert.ok(l.includes(f), f);
  });

  it('aucun module du dossier ne diffère d’un autre par la seule casse', () => {
    const noms = readdirSync(ICI).filter((f) => /\.tsx?$/.test(f)).map((f) => f.replace(/\.tsx?$/, ''));
    assert.deepEqual(noms.filter((n, i) => noms.findIndex((m) => m.toLowerCase() === n.toLowerCase()) !== i), []);
  });
});
