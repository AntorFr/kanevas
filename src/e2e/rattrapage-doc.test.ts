// ecrans: accueil
// Tests of the merged tree of kanevas-fiches-liees-rattrapage, from the task's exit criterion and notes:
// "no conflict marker in the tree"; "ADs in order, no duplicate number"; `main`'s AD-128 keeps its
// number and its text, the epic's are shifted by one (130 search, 131 "Fiches liées", 132 "gone",
// 133 Famille, 134 import); at the delivery merge of `main` `main`'s AD-129 ("Déplacer sous…") keeps its number and
// the epic's natures take the next free one, 136. The expected values are the literals of the renumbering decisions.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

// The decisions now live in the sheets subsystem pages (`docs/systemes/fiches/`, one bullet `- **AD-n — title.**` each, a
// second page may point to it with « See … ») and, for a decision with its own file, in `docs/adr/ad-<n>-….md`.
const PAGES = readdirSync('docs/systemes/fiches').filter((f) => f.endsWith('.md')).map((f) => readFileSync(`docs/systemes/fiches/${f}`, 'utf8'));
const lignesAd = PAGES.flatMap((p) => p.split('\n').filter((l) => /^- \*\*AD-\d+ — /.test(l) && !/\*\* See \[/.test(l)));
const ad = (n: number) => lignesAd.find((l) => l.startsWith(`- **AD-${n} — `)) ?? '';

describe('kanevas-fiches-liees-rattrapage, l’arbre fusionné', () => {
  // Failure aimed at: a conflict marker forgotten in a tracked file.
  test('aucune marque de conflit dans les fichiers suivis', { skip: existsSync('.git') ? false : 'pas de dépôt git ici' }, () => {
    let sortie = '';
    try {
      sortie = execFileSync('git', ['grep', '-nE', '^(<<<<<<< |>>>>>>> |=======$)', '--', '.', ':!package-lock.json', ':!*.test.ts'], { encoding: 'utf8' });
    } catch (e) {
      // git grep exits 1 when nothing matches
      if ((e as { status?: number }).status !== 1) throw e;
    }
    assert.equal(sortie, '');
  });

  // Failure aimed at: two ADs carry the same number after the merge.
  test('chaque numéro d’AD ne porte qu’une ligne dans ARCHITECTURE.md', () => {
    const numeros = lignesAd.map((l) => /^- \*\*(AD-\d+) — /.exec(l)![1]);
    const doublons = numeros.filter((n, i) => numeros.indexOf(n) !== i);
    assert.deepEqual(doublons, []);
    const fichiers = readdirSync('docs/adr').map((f) => /^ad-(\d+)-/.exec(f)?.[1]).filter((n): n is string => !!n);
    assert.deepEqual(fichiers.filter((n, i) => fichiers.indexOf(n) !== i), []);
  });

  // Failure aimed at: main's AD-128 is overwritten by the epic's, or the epic's ADs are not shifted.
  test('AD-128 reste « A sheet is created whole », les AD de l’epic sont 130 à 134 et 136', () => {
    assert.match(ad(128), /^- \*\*AD-128 — A sheet is created whole/);
    assert.match(ad(129), /^- \*\*AD-129 — « Déplacer sous… » walks the hierarchy/);
    assert.match(ad(136), /^- \*\*AD-136 — A relation has a nature/);
    assert.match(ad(130), /^- \*\*AD-130 — The search knows the links and the tree/);
    assert.match(ad(131), /^- \*\*AD-131 — « Fiches liées » is a block of the sheet/);
    assert.match(ad(132), /^- \*\*AD-132 — « Gone » is a charge of the sheet/);
    assert.match(ad(133), /^- \*\*AD-133 — « Famille » is a type of the list/);
    assert.match(ad(134), /^- \*\*AD-134 — The import carries natures/);
  });
});
