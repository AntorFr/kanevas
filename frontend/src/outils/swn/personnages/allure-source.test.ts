// kanevas-personnages-allure-ecran: no colour is written in a style of E-45 (docs/charte.md « tokens only »); the check is tried on a source that breaks it.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const NOMMEES = 'white|black|red|blue|green|gray|grey|orange|yellow|purple|pink|brown|cyan|magenta|navy|teal|gold|silver|tomato|crimson|salmon|coral|ivory|beige|maroon|olive|lime|aqua|indigo|violet';
const COULEUR = new RegExp(`#[0-9a-fA-F]{3,8}\\b|\\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color-mix)\\(|['":\\s](?:${NOMMEES})['";\\s,}]`, 'i');

/** The inline-style parts of a .tsx: `style={{ … }}` and every object cast `as CSSProperties`. */
function stylesEnLigne(src: string): string[] {
  const sansCommentaires = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const morceaux: string[] = [];
  for (const m of sansCommentaires.matchAll(/style=\{\{([\s\S]*?)\}\}/g)) morceaux.push(m[1]!);
  for (const m of sansCommentaires.matchAll(/=\s*\{([\s\S]*?)\}\s*as\s+(?:React\.)?CSSProperties/g)) morceaux.push(m[1]!);
  for (const m of sansCommentaires.matchAll(/style=\{\s*(['"`])([^'"`]*)\1\s*\}/g)) morceaux.push(m[2]!);
  return morceaux;
}
const fautives = (src: string) => stylesEnLigne(src).filter((s) => COULEUR.test(s));

test('E-45 : le détecteur voit une couleur hexadécimale, rgb, hsl ou nommée dans un style en ligne, et laisse var(--…)', () => {
  assert.equal(fautives('<i style={{ color: "#fff" }} />').length, 1);
  assert.equal(fautives('<i style={{ background: `rgb(1, 2, 3)` }} />').length, 1);
  assert.equal(fautives("<i style={{ borderColor: 'hsl(10 20% 30%)' }} />").length, 1);
  assert.equal(fautives("<i style={{ color: 'red' }} />").length, 1);
  assert.equal(fautives("const s = { '--c': 'blue' } as CSSProperties;").length, 1);
  assert.equal(fautives("<i style={{ color: 'var(--pj-encre)', width: 12 }} />").length, 0);
  assert.equal(fautives("const s = { '--c': `var(--pj-${f})` } as CSSProperties;").length, 0);
});

test('E-45 : aucun .tsx de outils/swn/personnages n’écrit une couleur dans un style en ligne', () => {
  const dossier = 'frontend/src/outils/swn/personnages';
  const fichiers = readdirSync(dossier).filter((f) => f.endsWith('.tsx'));
  assert.ok(fichiers.length >= 8, 'les sources de l’écran sont trouvées');
  assert.ok(fichiers.includes('bloc-famille.tsx'));
  let styles = 0;
  for (const f of fichiers) {
    const src = readFileSync(join(dossier, f), 'utf8');
    styles += stylesEnLigne(src).length;
    assert.deepEqual(fautives(src), [], f);
  }
  assert.ok(styles >= 1, 'le style en ligne de BlocFamille est bien examiné');
});
